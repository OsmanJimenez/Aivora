import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createTwoFilesPatch } from 'diff';
import semver from 'semver';
import type { DiffReport, FileDiffItem, WorkingCopyRecord } from '@aivora/contracts';
import type { LocalRuntimeConfig } from '../config.js';
import type { LocalDatabase } from '../db/database.js';
import { isProbablyBinary, scanForSecrets, sha256Buffer } from '../security/security.js';
import type { ResourceEngineService } from './resource-engine.service.js';
import { collectDirectoryFiles } from './zip.service.js';

export class WorkingCopyService {
  constructor(
    private readonly db: LocalDatabase,
    private readonly config: LocalRuntimeConfig,
    private readonly resourceEngine: ResourceEngineService
  ) {}

  openForDevelopment(resourceId: string, baseVersion?: string): WorkingCopyRecord {
    const resource = this.resourceEngine.getResourceById(resourceId);
    if (!resource) throw new Error('Recurso no encontrado.');

    const targetVer = baseVersion || resource.latestVersion;
    const files = this.resourceEngine.listVersionFiles(resourceId, targetVer);
    if (files.length === 0) throw new Error(`La versión ${targetVer} no tiene archivos registrados.`);

    const existing = this.db.db
      .prepare('SELECT id FROM working_copies WHERE resource_id = ? AND base_version = ?')
      .get(resourceId, targetVer) as { id: string } | undefined;

    if (existing) {
      return this.scanWorkingCopy(existing.id).workingCopy;
    }

    const id = randomUUID();
    const localPath = join(this.config.workspacesDir, `${resource.slug}-v${targetVer}-${id.slice(0, 6)}`);
    mkdirSync(localPath, { recursive: true });

    for (const f of files) {
      const objPath = join(this.config.objectsDir, f.sha256);
      const dest = join(localPath, f.relativePath);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, readFileSync(objPath));
    }

    const now = new Date().toISOString();
    this.db.db
      .prepare(
        `INSERT INTO working_copies (
          id, resource_id, base_version, local_path, status, changed_files_count, last_scanned_at, created_at
        ) VALUES (?, ?, ?, ?, 'clean', 0, ?, ?)`
      )
      .run(id, resourceId, targetVer, localPath, now, now);

    this.db.logOperation(
      'working-copy.open',
      'completed',
      `Copia de desarrollo abierta para ${resource.displayName} v${targetVer}`,
      resourceId,
      { localPath }
    );

    return this.getWorkingCopyById(id)!;
  }

  listWorkingCopies(): WorkingCopyRecord[] {
    const rows = this.db.db
      .prepare(
        `SELECT w.*, r.slug AS resource_slug, r.display_name AS resource_display_name, r.type AS resource_type
         FROM working_copies w
         JOIN resources r ON r.id = w.resource_id
         ORDER BY w.created_at DESC`
      )
      .all() as Record<string, unknown>[];
    return rows.map((r) => this.mapRow(r));
  }

  getWorkingCopyById(id: string): WorkingCopyRecord | null {
    const row = this.db.db
      .prepare(
        `SELECT w.*, r.slug AS resource_slug, r.display_name AS resource_display_name, r.type AS resource_type
         FROM working_copies w
         JOIN resources r ON r.id = w.resource_id
         WHERE w.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRow(row) : null;
  }

  scanWorkingCopy(workingCopyId: string): { workingCopy: WorkingCopyRecord; diff: DiffReport } {
    const wc = this.getWorkingCopyById(workingCopyId);
    if (!wc) throw new Error('Copia de trabajo no encontrada.');

    const baseFiles = this.resourceEngine.listVersionFiles(wc.resourceId, wc.baseVersion);
    const baseMap = new Map(baseFiles.map((f) => [f.relativePath, f]));

    const currentFiles = existsSync(wc.localPath) ? collectDirectoryFiles(wc.localPath) : [];
    const currentMap = new Map(currentFiles.map((f) => [f.relativePath, f]));

    const allPaths = new Set([...baseMap.keys(), ...currentMap.keys()]);
    const diffItems: FileDiffItem[] = [];
    const secretWarnings: string[] = [];

    let added = 0;
    let modified = 0;
    let deleted = 0;
    let totalAdditions = 0;
    let totalDeletions = 0;

    for (const relPath of [...allPaths].sort()) {
      const base = baseMap.get(relPath);
      const curr = currentMap.get(relPath);

      if (!base && curr) {
        const hash = sha256Buffer(curr.content);
        const bin = isProbablyBinary(curr.content);
        const text = bin ? '' : curr.content.toString('utf8');
        if (!bin) secretWarnings.push(...scanForSecrets(text, relPath));
        const patch = bin ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, '', text);
        const addCount = bin ? 0 : text.split(/\r?\n/).length;
        added++;
        totalAdditions += addCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'added',
          isBinary: bin,
          oldHash: null,
          newHash: hash,
          additions: addCount,
          deletions: 0,
          hunks: patch,
        });
      } else if (base && !curr) {
        deleted++;
        const oldBuf = readFileSync(join(this.config.objectsDir, base.sha256));
        const oldText = base.isBinary ? '' : oldBuf.toString('utf8');
        const delCount = base.isBinary ? 0 : oldText.split(/\r?\n/).length;
        totalDeletions += delCount;
        const patch = base.isBinary
          ? ''
          : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, oldText, '');
        diffItems.push({
          relativePath: relPath,
          changeType: 'deleted',
          isBinary: base.isBinary,
          oldHash: base.sha256,
          newHash: null,
          additions: 0,
          deletions: delCount,
          hunks: patch,
        });
      } else if (base && curr) {
        const newHash = sha256Buffer(curr.content);
        if (newHash === base.sha256) continue;
        modified++;
        const bin = base.isBinary || isProbablyBinary(curr.content);
        const oldText = bin ? '' : readFileSync(join(this.config.objectsDir, base.sha256), 'utf8');
        const newText = bin ? '' : curr.content.toString('utf8');
        if (!bin) secretWarnings.push(...scanForSecrets(newText, relPath));
        const patch = bin ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, oldText, newText);
        let addCount = 0;
        let delCount = 0;
        for (const line of patch.split(/\r?\n/)) {
          if (line.startsWith('+') && !line.startsWith('+++')) addCount++;
          if (line.startsWith('-') && !line.startsWith('---')) delCount++;
        }
        totalAdditions += addCount;
        totalDeletions += delCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'modified',
          isBinary: bin,
          oldHash: base.sha256,
          newHash,
          additions: addCount,
          deletions: delCount,
          hunks: patch,
        });
      }
    }

    const changedCount = added + modified + deleted;
    const status = changedCount > 0 ? 'modified' : 'clean';
    const now = new Date().toISOString();

    this.db.db
      .prepare('UPDATE working_copies SET status = ?, changed_files_count = ?, last_scanned_at = ? WHERE id = ?')
      .run(status, changedCount, now, workingCopyId);

    const suggestedBump: DiffReport['suggestedBump'] =
      deleted > 0 ? 'major' : added > 0 ? 'minor' : 'patch';

    return {
      workingCopy: this.getWorkingCopyById(workingCopyId)!,
      diff: {
        baseLabel: `v${wc.baseVersion}`,
        targetLabel: 'Copia de desarrollo',
        files: diffItems,
        summary: { added, modified, deleted, totalAdditions, totalDeletions },
        suggestedBump,
        secretWarnings,
      },
    };
  }

  publishFromWorkingCopy(params: {
    workingCopyId: string;
    newVersion?: string;
    changelog: string;
  }) {
    const { workingCopy, diff } = this.scanWorkingCopy(params.workingCopyId);
    if (diff.files.length === 0) {
      throw new Error('No hay cambios detectados en la copia de trabajo para publicar.');
    }

    const resource = this.resourceEngine.getResourceById(workingCopy.resourceId)!;
    const nextVersion =
      params.newVersion?.trim() ||
      semver.inc(resource.latestVersion, diff.suggestedBump) ||
      '1.0.1';

    if (!semver.valid(nextVersion)) {
      throw new Error(`Versión SemVer inválida: "${nextVersion}".`);
    }

    const files = collectDirectoryFiles(workingCopy.localPath);
    const result = this.resourceEngine.importResource({
      organizationId: resource.organizationId,
      files,
      provenance: 'local-working-copy',
      displayName: resource.displayName,
      slug: resource.slug,
      type: resource.type,
      version: nextVersion,
      syncPolicy: resource.syncPolicy,
      classification: resource.classification,
      changelog: params.changelog || `Publicación v${nextVersion}`,
    });

    // Update working copy baseVersion to the newly published version
    const now = new Date().toISOString();
    this.db.db
      .prepare(
        `UPDATE working_copies SET base_version = ?, status = 'clean', changed_files_count = 0, last_scanned_at = ? WHERE id = ?`
      )
      .run(nextVersion, now, workingCopy.id);

    return result;
  }

  diffVersions(resourceId: string, baseVersion: string, targetVersion: string): DiffReport {
    const baseFiles = this.resourceEngine.listVersionFiles(resourceId, baseVersion);
    const targetFiles = this.resourceEngine.listVersionFiles(resourceId, targetVersion);
    const baseMap = new Map(baseFiles.map((f) => [f.relativePath, f]));
    const targetMap = new Map(targetFiles.map((f) => [f.relativePath, f]));

    const allPaths = new Set([...baseMap.keys(), ...targetMap.keys()]);
    const diffItems: FileDiffItem[] = [];
    let added = 0;
    let modified = 0;
    let deleted = 0;
    let totalAdditions = 0;
    let totalDeletions = 0;

    for (const relPath of [...allPaths].sort()) {
      const a = baseMap.get(relPath);
      const b = targetMap.get(relPath);
      if (!a && b) {
        added++;
        const text = b.isBinary ? '' : readFileSync(join(this.config.objectsDir, b.sha256), 'utf8');
        const addCount = b.isBinary ? 0 : text.split(/\r?\n/).length;
        totalAdditions += addCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'added',
          isBinary: b.isBinary,
          oldHash: null,
          newHash: b.sha256,
          additions: addCount,
          deletions: 0,
          hunks: b.isBinary ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, '', text),
        });
      } else if (a && !b) {
        deleted++;
        const text = a.isBinary ? '' : readFileSync(join(this.config.objectsDir, a.sha256), 'utf8');
        const delCount = a.isBinary ? 0 : text.split(/\r?\n/).length;
        totalDeletions += delCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'deleted',
          isBinary: a.isBinary,
          oldHash: a.sha256,
          newHash: null,
          additions: 0,
          deletions: delCount,
          hunks: a.isBinary ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, text, ''),
        });
      } else if (a && b && a.sha256 !== b.sha256) {
        modified++;
        const bin = a.isBinary || b.isBinary;
        const oldText = bin ? '' : readFileSync(join(this.config.objectsDir, a.sha256), 'utf8');
        const newText = bin ? '' : readFileSync(join(this.config.objectsDir, b.sha256), 'utf8');
        const patch = bin ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, oldText, newText);
        let addCount = 0;
        let delCount = 0;
        for (const line of patch.split(/\r?\n/)) {
          if (line.startsWith('+') && !line.startsWith('+++')) addCount++;
          if (line.startsWith('-') && !line.startsWith('---')) delCount++;
        }
        totalAdditions += addCount;
        totalDeletions += delCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'modified',
          isBinary: bin,
          oldHash: a.sha256,
          newHash: b.sha256,
          additions: addCount,
          deletions: delCount,
          hunks: patch,
        });
      }
    }

    return {
      baseLabel: `v${baseVersion}`,
      targetLabel: `v${targetVersion}`,
      files: diffItems,
      summary: { added, modified, deleted, totalAdditions, totalDeletions },
      suggestedBump: deleted > 0 ? 'major' : added > 0 ? 'minor' : 'patch',
      secretWarnings: [],
    };
  }

  diffExtractedFilesAgainstVersion(
    resourceId: string,
    baseVersion: string,
    candidateFiles: { relativePath: string; content: Buffer }[],
    targetLabel = 'Nueva versión candidata'
  ): DiffReport {
    const baseFiles = this.resourceEngine.listVersionFiles(resourceId, baseVersion);
    const baseMap = new Map(baseFiles.map((f) => [f.relativePath, f]));
    const currMap = new Map(candidateFiles.map((f) => [f.relativePath, f]));

    const allPaths = new Set([...baseMap.keys(), ...currMap.keys()]);
    const diffItems: FileDiffItem[] = [];
    const secretWarnings: string[] = [];

    let added = 0;
    let modified = 0;
    let deleted = 0;
    let totalAdditions = 0;
    let totalDeletions = 0;

    for (const relPath of [...allPaths].sort()) {
      const base = baseMap.get(relPath);
      const curr = currMap.get(relPath);

      if (!base && curr) {
        const hash = sha256Buffer(curr.content);
        const bin = isProbablyBinary(curr.content);
        const text = bin ? '' : curr.content.toString('utf8');
        if (!bin) secretWarnings.push(...scanForSecrets(text, relPath));
        const patch = bin ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, '', text);
        const addCount = bin ? 0 : text.split(/\r?\n/).length;
        added++;
        totalAdditions += addCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'added',
          isBinary: bin,
          oldHash: null,
          newHash: hash,
          additions: addCount,
          deletions: 0,
          hunks: patch,
        });
      } else if (base && !curr) {
        deleted++;
        const oldBuf = readFileSync(join(this.config.objectsDir, base.sha256));
        const oldText = base.isBinary ? '' : oldBuf.toString('utf8');
        const delCount = base.isBinary ? 0 : oldText.split(/\r?\n/).length;
        totalDeletions += delCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'deleted',
          isBinary: base.isBinary,
          oldHash: base.sha256,
          newHash: null,
          additions: 0,
          deletions: delCount,
          hunks: base.isBinary ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, oldText, ''),
        });
      } else if (base && curr) {
        const newHash = sha256Buffer(curr.content);
        if (newHash === base.sha256) continue;
        modified++;
        const bin = base.isBinary || isProbablyBinary(curr.content);
        const oldText = bin ? '' : readFileSync(join(this.config.objectsDir, base.sha256), 'utf8');
        const newText = bin ? '' : curr.content.toString('utf8');
        if (!bin) secretWarnings.push(...scanForSecrets(newText, relPath));
        const patch = bin ? '' : createTwoFilesPatch(`a/${relPath}`, `b/${relPath}`, oldText, newText);
        let addCount = 0;
        let delCount = 0;
        for (const line of patch.split(/\r?\n/)) {
          if (line.startsWith('+') && !line.startsWith('+++')) addCount++;
          if (line.startsWith('-') && !line.startsWith('---')) delCount++;
        }
        totalAdditions += addCount;
        totalDeletions += delCount;
        diffItems.push({
          relativePath: relPath,
          changeType: 'modified',
          isBinary: bin,
          oldHash: base.sha256,
          newHash,
          additions: addCount,
          deletions: delCount,
          hunks: patch,
        });
      }
    }

    return {
      baseLabel: `v${baseVersion}`,
      targetLabel,
      files: diffItems,
      summary: { added, modified, deleted, totalAdditions, totalDeletions },
      suggestedBump: deleted > 0 ? 'major' : added > 0 ? 'minor' : 'patch',
      secretWarnings,
    };
  }

  closeWorkingCopy(workingCopyId: string, deleteDiskFolder = false): void {
    const wc = this.getWorkingCopyById(workingCopyId);
    if (!wc) return;
    if (deleteDiskFolder && existsSync(wc.localPath)) {
      rmSync(wc.localPath, { recursive: true, force: true });
    }
    this.db.db.prepare('DELETE FROM working_copies WHERE id = ?').run(workingCopyId);
  }

  private mapRow(row: Record<string, unknown>): WorkingCopyRecord {
    return {
      id: String(row.id),
      resourceId: String(row.resource_id),
      resourceSlug: String(row.resource_slug),
      resourceDisplayName: String(row.resource_display_name),
      resourceType: row.resource_type as WorkingCopyRecord['resourceType'],
      baseVersion: String(row.base_version),
      localPath: String(row.local_path),
      status: row.status as WorkingCopyRecord['status'],
      changedFilesCount: Number(row.changed_files_count ?? 0),
      lastScannedAt: String(row.last_scanned_at),
      createdAt: String(row.created_at),
    };
  }
}
