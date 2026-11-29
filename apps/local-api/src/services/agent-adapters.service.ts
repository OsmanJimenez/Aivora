import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import type {
  AgentClientId,
  AgentClientInfo,
  InstallationPlan,
  InstallationRecord,
  InstallationScope,
  ResourceType,
} from '@aivora/contracts';
import type { LocalRuntimeConfig } from '../config.js';
import type { LocalDatabase } from '../db/database.js';
import { isPathInside, sha256Buffer } from '../security/security.js';
import type { ResourceEngineService } from './resource-engine.service.js';
import type { ProjectService } from './project.service.js';

interface AdapterDefinition {
  id: AgentClientId;
  name: string;
  cliNames: string[];
  configDirName: string;
  projectSkillsSubdir: string;
  mcpConfigRelative: string | null;
  supportedScopes: InstallationScope[];
  capabilities: string[];
  limitations: string[];
}

const ADAPTER_DEFINITIONS: AdapterDefinition[] = [
  {
    id: 'antigravity',
    name: 'Antigravity',
    cliNames: ['agy'],
    configDirName: '.gemini/config',
    projectSkillsSubdir: '.agents/skills',
    mcpConfigRelative: '.gemini/config/mcp_config.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'custom-agents', 'steering-rules'],
    limitations: ['Las skills globales en ~/.gemini/config/skills se autodescubren al iniciar una nueva conversación en Antigravity.'],
  },
  {
    id: 'vscode',
    name: 'VS Code (Copilot)',
    cliNames: ['code', 'code-insiders'],
    configDirName: '.copilot',
    projectSkillsSubdir: '.github/skills',
    mcpConfigRelative: '.copilot/mcp-config.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'context-files'],
    limitations: ['Requiere GitHub Copilot con soporte de Agent Skills habilitado en VS Code.'],
  },
  {
    id: 'kiro',
    name: 'Kiro',
    cliNames: ['kiro', 'kiro-cli'],
    configDirName: '.kiro',
    projectSkillsSubdir: '.kiro/skills',
    mcpConfigRelative: '.kiro/settings/mcp.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'steering-rules'],
    limitations: ['La confirmación de carga en IDE requiere reiniciar o refrescar Kiro si el watcher no recarga.'],
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    cliNames: ['codex'],
    configDirName: '.codex',
    projectSkillsSubdir: '.codex/skills',
    mcpConfigRelative: '.codex/config.toml',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'cli-execution'],
    limitations: ['Los arquetipos se consumen como referencia documental o vía prompt compilado.'],
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    cliNames: ['gemini'],
    configDirName: '.gemini',
    projectSkillsSubdir: '.gemini/skills',
    mcpConfigRelative: '.gemini/settings.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'context-files'],
    limitations: ['Verifica la versión instalada de Gemini CLI para soporte de skills por proyecto.'],
  },
  {
    id: 'claude',
    name: 'Claude Code',
    cliNames: ['claude'],
    configDirName: '.claude',
    projectSkillsSubdir: '.claude/skills',
    mcpConfigRelative: '.claude.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'custom-agents'],
    limitations: ['Algunas políticas corporativas restringen instalaciones en el perfil global del usuario.'],
  },
  {
    id: 'grok-build',
    name: 'Grok Build',
    cliNames: ['grok'],
    configDirName: '.grok',
    projectSkillsSubdir: '.grok/skills',
    mcpConfigRelative: '.grok/settings.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'cli-execution'],
    limitations: ['Requiere Grok Build CLI (grok) para carga automática de skills en .grok/skills/.'],
  },
  {
    id: 'cursor',
    name: 'Cursor',
    cliNames: ['cursor'],
    configDirName: '.cursor',
    projectSkillsSubdir: '.cursor/skills',
    mcpConfigRelative: '.cursor/mcp.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'steering-rules'],
    limitations: ['Las reglas de proyecto también pueden convivir con .cursor/rules/ según la versión de Cursor.'],
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    cliNames: ['windsurf'],
    configDirName: '.codeium/windsurf',
    projectSkillsSubdir: '.windsurf/skills',
    mcpConfigRelative: '.codeium/windsurf/mcp_config.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'steering-rules'],
    limitations: ['Cascade detecta automáticamente las skills al abrir el workspace o recargar la ventana.'],
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    cliNames: ['opencode'],
    configDirName: '.config/opencode',
    projectSkillsSubdir: '.opencode/skills',
    mcpConfigRelative: '.config/opencode/opencode.json',
    supportedScopes: ['project', 'global'],
    capabilities: ['agent-skills', 'mcp', 'cli-execution'],
    limitations: ['OpenCode también soporta skills compartidas desde .agents/skills/ en proyectos.'],
  },
];

function findExecutable(names: string[]): string | null {
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  for (const name of names) {
    try {
      const res = spawnSync(finder, [name], { encoding: 'utf8', timeout: 1500 });
      if (res.status === 0 && res.stdout.trim()) {
        return res.stdout.trim().split(/\r?\n/)[0].trim();
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export class AgentAdaptersService {
  constructor(
    private readonly db: LocalDatabase,
    private readonly config: LocalRuntimeConfig,
    private readonly resourceEngine: ResourceEngineService,
    private readonly projectService: ProjectService
  ) {}

  detectAgents(): AgentClientInfo[] {
    const home = homedir();
    const counts = this.db.db
      .prepare('SELECT agent_id, COUNT(*) as c FROM installations GROUP BY agent_id')
      .all() as { agent_id: string; c: number }[];
    const countMap = new Map(counts.map((r) => [r.agent_id, r.c]));

    return ADAPTER_DEFINITIONS.map((def) => {
      const globalDir = join(home, def.configDirName);
      const globalSkillsDir = join(globalDir, 'skills');
      const exe = findExecutable(def.cliNames);
      const dirExists = existsSync(globalDir);
      const detected = Boolean(exe || dirExists);

      return {
        id: def.id,
        name: def.name,
        status: detected ? 'detected' : 'not-detected',
        version: null,
        executablePath: exe,
        globalSkillsDir,
        projectSkillsSubdir: def.projectSkillsSubdir,
        mcpConfigPath: def.mcpConfigRelative ? join(home, def.mcpConfigRelative) : null,
        supportedScopes: def.supportedScopes,
        capabilities: def.capabilities,
        limitations: def.limitations,
        installationCount: countMap.get(def.id) ?? 0,
      };
    });
  }

  private getAdapter(agentId: string): AdapterDefinition {
    const found = ADAPTER_DEFINITIONS.find((a) => a.id === agentId);
    if (!found) {
      throw new Error(`Adaptador de agente no soportado: "${agentId}".`);
    }
    return found;
  }

  private resolveTargetPath(
    adapter: AdapterDefinition,
    scope: InstallationScope,
    resourceType: ResourceType,
    resourceSlug: string,
    projectRoot?: string
  ): string {
    const folderPrefix = resourceType === 'skill' ? '' : `${resourceType}s`;
    if (scope === 'global') {
      const base = join(homedir(), adapter.configDirName, 'skills');
      return folderPrefix ? join(base, folderPrefix, resourceSlug) : join(base, resourceSlug);
    }
    if (!projectRoot) {
      throw new Error('Se requiere un proyecto válido para instalaciones con alcance de proyecto.');
    }
    const base = join(projectRoot, adapter.projectSkillsSubdir);
    return folderPrefix ? join(base, folderPrefix, resourceSlug) : join(base, resourceSlug);
  }

  planInstallation(params: {
    resourceId: string;
    version?: string;
    scope: InstallationScope;
    projectId?: string | null;
    agentId: AgentClientId;
  }): InstallationPlan {
    const resource = this.resourceEngine.getResourceById(params.resourceId);
    if (!resource) throw new Error('Recurso no encontrado.');

    const adapter = this.getAdapter(params.agentId);
    const version = params.version || resource.latestVersion;
    const versionRec = this.resourceEngine.getVersion(resource.id, version);
    if (!versionRec) throw new Error(`Versión ${version} no encontrada para ${resource.slug}.`);

    const warnings: string[] = [];
    let allowed = true;
    let blockReason: string | null = null;

    // Security policy: block global installs for restricted or enterprise local-only resources
    if (params.scope === 'global') {
      const org = this.db.db
        .prepare('SELECT kind, sync_policy FROM organizations WHERE id = ?')
        .get(resource.organizationId) as { kind: string; sync_policy: string } | undefined;

      if (resource.classification === 'restricted' || org?.kind === 'enterprise') {
        allowed = false;
        blockReason =
          'Instalación global bloqueada por política de seguridad: el recurso pertenece a una organización empresarial o tiene clasificación restringida.';
      }
    }

    let projectRoot: string | undefined;
    let gitTrackedWarning = false;
    if (params.scope === 'project') {
      if (!params.projectId) {
        allowed = false;
        blockReason = 'Selecciona un proyecto destino para instalación por proyecto.';
      } else {
        const proj = this.projectService.getProjectById(params.projectId);
        if (!proj) {
          allowed = false;
          blockReason = 'Proyecto destino no encontrado.';
        } else {
          projectRoot = proj.rootPath;
          gitTrackedWarning = proj.isGitRepo;
        }
      }
    }

    const targetPath =
      allowed || projectRoot || params.scope === 'global'
        ? this.resolveTargetPath(adapter, params.scope, resource.type, resource.slug, projectRoot)
        : '';

    const versionFiles = this.resourceEngine.listVersionFiles(resource.id, version);
    const newFiles: string[] = [];
    const modifiedFiles: string[] = [];
    const existingUnmanagedFiles: string[] = [];

    if (targetPath) {
      const managedSet = new Set(
        (
          this.db.db
            .prepare(
              `SELECT f.relative_path FROM installation_files f
               JOIN installations i ON i.id = f.installation_id
               WHERE i.target_path = ?`
            )
            .all(targetPath) as { relative_path: string }[]
        ).map((r) => r.relative_path)
      );

      for (const f of versionFiles) {
        const destFile = join(targetPath, f.relativePath);
        if (!existsSync(destFile)) {
          newFiles.push(f.relativePath);
        } else if (managedSet.has(f.relativePath)) {
          modifiedFiles.push(f.relativePath);
        } else {
          existingUnmanagedFiles.push(f.relativePath);
        }
      }
    }

    if (existingUnmanagedFiles.length > 0) {
      warnings.push(
        `Existen ${existingUnmanagedFiles.length} archivo(s) no administrados por Aivora en el destino. Requiere confirmación explícita.`
      );
    }

    // Check dependencies
    const { outgoing } = this.resourceEngine.getRelations(resource.id);
    const dependenciesToInstall: InstallationPlan['dependenciesToInstall'] = [];
    const missingDependencies: InstallationPlan['missingDependencies'] = [];

    for (const rel of outgoing) {
      if (rel.resolved && rel.targetResourceId) {
        const depRes = this.resourceEngine.getResourceById(rel.targetResourceId);
        if (depRes) {
          dependenciesToInstall.push({
            resourceId: depRes.id,
            slug: depRes.slug,
            type: depRes.type,
            version: depRes.latestVersion,
            relationship: rel.relationship,
          });
        }
      } else {
        missingDependencies.push({
          slug: rel.targetSlug,
          type: rel.targetType,
          versionRange: rel.versionRange,
          relationship: rel.relationship,
        });
        if (rel.relationship === 'required') {
          warnings.push(
            `Dependencia obligatoria faltante en biblioteca: ${rel.targetType}/${rel.targetSlug} (${rel.versionRange}).`
          );
        }
      }
    }

    return {
      resourceId: resource.id,
      version,
      scope: params.scope,
      projectId: params.projectId ?? null,
      agentId: params.agentId,
      targetPath,
      allowed,
      blockReason,
      newFiles,
      modifiedFiles,
      existingUnmanagedFiles,
      dependenciesToInstall,
      missingDependencies,
      permissions: Array.isArray(resource.metadata.allowedTools) ? resource.metadata.allowedTools : [],
      warnings,
      gitTrackedWarning,
    };
  }

  installResource(params: {
    resourceId: string;
    version?: string;
    scope: InstallationScope;
    projectId?: string | null;
    agentId: AgentClientId;
    overwriteUnmanaged?: boolean;
    addToGitExclude?: boolean;
  }): InstallationRecord {
    const plan = this.planInstallation(params);
    if (!plan.allowed) {
      throw new Error(plan.blockReason ?? 'Instalación bloqueada por política.');
    }
    if (plan.existingUnmanagedFiles.length > 0 && !params.overwriteUnmanaged) {
      throw new Error(
        'Existen archivos no administrados en el destino. Activa la autorización explícita para reemplazarlos.'
      );
    }

    const resource = this.resourceEngine.getResourceById(params.resourceId)!;
    const versionFiles = this.resourceEngine.listVersionFiles(resource.id, plan.version);
    const now = new Date().toISOString();

    // Stage and write managed copies
    mkdirSync(plan.targetPath, { recursive: true });
    const writtenFiles: { relativePath: string; physicalPath: string; sha256: string }[] = [];

    for (const f of versionFiles) {
      const objPath = join(this.config.objectsDir, f.sha256);
      if (!existsSync(objPath)) {
        throw new Error(`Objeto faltante en almacenamiento local: ${f.relativePath}`);
      }
      const destPath = resolve(plan.targetPath, f.relativePath);
      if (!isPathInside(plan.targetPath, destPath)) {
        throw new Error(`Ruta destino fuera de los límites permitidos: ${f.relativePath}`);
      }
      mkdirSync(dirname(destPath), { recursive: true });
      const buf = readFileSync(objPath);
      writeFileSync(destPath, buf);

      const verifiedHash = sha256Buffer(readFileSync(destPath));
      if (verifiedHash !== f.sha256) {
        throw new Error(`Fallo de integridad SHA-256 al instalar ${f.relativePath}`);
      }
      writtenFiles.push({
        relativePath: f.relativePath,
        physicalPath: destPath,
        sha256: verifiedHash,
      });
    }

    // Optional .git/info/exclude for personal project installs
    let gitExcluded = false;
    if (params.scope === 'project' && params.projectId && params.addToGitExclude) {
      const proj = this.projectService.getProjectById(params.projectId);
      if (proj && proj.isGitRepo) {
        const excludeFile = join(proj.rootPath, '.git', 'info', 'exclude');
        const adapter = this.getAdapter(params.agentId);
        const ruleLine = `${adapter.projectSkillsSubdir}/${resource.slug}/`;
        try {
          const current = existsSync(excludeFile) ? readFileSync(excludeFile, 'utf8') : '';
          if (!current.includes(ruleLine)) {
            appendFileSync(excludeFile, `\n# Aivora personal installation\n${ruleLine}\n`, 'utf8');
          }
          gitExcluded = true;
        } catch {
          // non-fatal
        }
      }
    }

    // Upsert installation record
    const existing = this.db.db
      .prepare(
        `SELECT id FROM installations
         WHERE resource_id = ? AND agent_id = ? AND scope = ? AND COALESCE(project_id, '') = COALESCE(?, '')`
      )
      .get(resource.id, params.agentId, params.scope, params.projectId ?? null) as
      | { id: string }
      | undefined;

    const instId = existing?.id ?? randomUUID();

    if (existing) {
      this.db.db.prepare('DELETE FROM installation_files WHERE installation_id = ?').run(instId);
      this.db.db
        .prepare(
          `UPDATE installations SET
            version = ?, target_path = ?, status = 'integrity-verified', git_excluded = ?,
            approved_permissions_json = ?, verified_at = ?, updated_at = ?
          WHERE id = ?`
        )
        .run(
          plan.version,
          plan.targetPath,
          gitExcluded ? 1 : 0,
          JSON.stringify(plan.permissions),
          now,
          now,
          instId
        );
    } else {
      this.db.db
        .prepare(
          `INSERT INTO installations (
            id, resource_id, version, organization_id, project_id, agent_id, scope,
            target_path, status, update_policy, git_excluded, approved_permissions_json,
            verified_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'integrity-verified', 'manual', ?, ?, ?, ?, ?)`
        )
        .run(
          instId,
          resource.id,
          plan.version,
          resource.organizationId,
          params.projectId ?? null,
          params.agentId,
          params.scope,
          plan.targetPath,
          gitExcluded ? 1 : 0,
          JSON.stringify(plan.permissions),
          now,
          now,
          now
        );
    }

    const insertFile = this.db.db.prepare(
      `INSERT INTO installation_files (id, installation_id, relative_path, physical_path, sha256)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const wf of writtenFiles) {
      insertFile.run(randomUUID(), instId, wf.relativePath, wf.physicalPath, wf.sha256);
    }

    this.db.logOperation(
      'installation.install',
      'completed',
      `${resource.displayName} v${plan.version} instalado en ${params.agentId} (${params.scope})`,
      resource.id,
      { installationId: instId, targetPath: plan.targetPath, fileCount: writtenFiles.length }
    );

    return this.getInstallationById(instId)!;
  }

  planBatchInstallation(params: {
    resourceId: string;
    version?: string;
    scope: InstallationScope;
    projectIds?: string[];
    agentIds: AgentClientId[];
  }) {
    const uniqueAgents = [...new Set(params.agentIds.filter(Boolean))];
    const projectIds =
      params.scope === 'project'
        ? [...new Set((params.projectIds ?? []).filter(Boolean))]
        : [null];

    const targets: InstallationPlan[] = [];
    const pathOwners = new Map<string, string[]>();

    for (const projectId of projectIds) {
      for (const agentId of uniqueAgents) {
        const plan = this.planInstallation({
          resourceId: params.resourceId,
          version: params.version,
          scope: params.scope,
          projectId,
          agentId,
        });
        targets.push(plan);
        if (plan.targetPath) {
          const key = plan.targetPath.toLowerCase();
          const list = pathOwners.get(key) ?? [];
          list.push(agentId);
          pathOwners.set(key, list);
        }
      }
    }

    const sharedPathWarnings: string[] = [];
    for (const [p, owners] of pathOwners.entries()) {
      if (owners.length > 1) {
        sharedPathWarnings.push(
          `Los agentes ${owners.join(', ')} comparten la ruta física ${p}.`
        );
      }
    }

    return {
      resourceId: params.resourceId,
      version: targets[0]?.version ?? params.version ?? '1.0.0',
      scope: params.scope,
      targets,
      allowedCount: targets.filter((t) => t.allowed).length,
      blockedCount: targets.filter((t) => !t.allowed).length,
      sharedPathWarnings,
    };
  }

  installBatch(params: {
    resourceId: string;
    version?: string;
    scope: InstallationScope;
    projectIds?: string[];
    agentIds: AgentClientId[];
    overwriteUnmanaged?: boolean;
    addToGitExclude?: boolean;
  }) {
    const batchPlan = this.planBatchInstallation(params);
    const results: {
      agentId: AgentClientId;
      projectId: string | null;
      projectName: string | null;
      targetPath: string;
      status: 'success' | 'blocked' | 'error';
      installation?: InstallationRecord;
      error?: string;
    }[] = [];

    for (const target of batchPlan.targets) {
      const projName = target.projectId
        ? this.projectService.getProjectById(target.projectId)?.name ?? null
        : null;

      if (!target.allowed) {
        results.push({
          agentId: target.agentId,
          projectId: target.projectId,
          projectName: projName,
          targetPath: target.targetPath,
          status: 'blocked',
          error: target.blockReason ?? 'Bloqueado por política.',
        });
        continue;
      }

      try {
        const installation = this.installResource({
          resourceId: target.resourceId,
          version: target.version,
          scope: target.scope,
          projectId: target.projectId,
          agentId: target.agentId,
          overwriteUnmanaged: params.overwriteUnmanaged,
          addToGitExclude: params.addToGitExclude,
        });
        results.push({
          agentId: target.agentId,
          projectId: target.projectId,
          projectName: projName,
          targetPath: target.targetPath,
          status: 'success',
          installation,
        });
      } catch (err) {
        results.push({
          agentId: target.agentId,
          projectId: target.projectId,
          projectName: projName,
          targetPath: target.targetPath,
          status: 'error',
          error: (err as Error).message,
        });
      }
    }

    return {
      results,
      successCount: results.filter((r) => r.status === 'success').length,
      failedCount: results.filter((r) => r.status !== 'success').length,
    };
  }

  listInstallations(filters?: {
    resourceId?: string;
    projectId?: string;
    agentId?: string;
    organizationId?: string;
  }): InstallationRecord[] {
    const clauses: string[] = [];
    const args: string[] = [];

    if (filters?.resourceId) {
      clauses.push('i.resource_id = ?');
      args.push(filters.resourceId);
    }
    if (filters?.projectId) {
      clauses.push('i.project_id = ?');
      args.push(filters.projectId);
    }
    if (filters?.agentId) {
      clauses.push('i.agent_id = ?');
      args.push(filters.agentId);
    }
    if (filters?.organizationId) {
      clauses.push('i.organization_id = ?');
      args.push(filters.organizationId);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db.db
      .prepare(
        `SELECT i.*, r.slug AS resource_slug, r.display_name AS resource_display_name, r.type AS resource_type,
                p.name AS project_name
         FROM installations i
         JOIN resources r ON r.id = i.resource_id
         LEFT JOIN projects p ON p.id = i.project_id
         ${where}
         ORDER BY i.updated_at DESC`
      )
      .all(...args) as Record<string, unknown>[];

    return rows.map((row) => this.mapInstallationRow(row));
  }

  getInstallationById(id: string): InstallationRecord | null {
    const row = this.db.db
      .prepare(
        `SELECT i.*, r.slug AS resource_slug, r.display_name AS resource_display_name, r.type AS resource_type,
                p.name AS project_name
         FROM installations i
         JOIN resources r ON r.id = i.resource_id
         LEFT JOIN projects p ON p.id = i.project_id
         WHERE i.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapInstallationRow(row) : null;
  }

  verifyInstallation(installationId: string): {
    installation: InstallationRecord;
    missingFiles: string[];
    modifiedFiles: string[];
  } {
    const inst = this.getInstallationById(installationId);
    if (!inst) throw new Error('Instalación no encontrada.');

    const files = this.db.db
      .prepare('SELECT relative_path, physical_path, sha256 FROM installation_files WHERE installation_id = ?')
      .all(installationId) as { relative_path: string; physical_path: string; sha256: string }[];

    const missingFiles: string[] = [];
    const modifiedFiles: string[] = [];

    for (const f of files) {
      if (!existsSync(f.physical_path)) {
        missingFiles.push(f.relative_path);
      } else {
        const currentHash = sha256Buffer(readFileSync(f.physical_path));
        if (currentHash !== f.sha256) {
          modifiedFiles.push(f.relative_path);
        }
      }
    }

    const nextStatus =
      missingFiles.length > 0
        ? 'damaged'
        : modifiedFiles.length > 0
          ? 'diverged'
          : 'integrity-verified';

    const now = new Date().toISOString();
    this.db.db
      .prepare('UPDATE installations SET status = ?, verified_at = ?, updated_at = ? WHERE id = ?')
      .run(nextStatus, now, now, installationId);

    return {
      installation: this.getInstallationById(installationId)!,
      missingFiles,
      modifiedFiles,
    };
  }

  repairInstallation(installationId: string): InstallationRecord {
    const inst = this.getInstallationById(installationId);
    if (!inst) throw new Error('Instalación no encontrada.');
    return this.installResource({
      resourceId: inst.resourceId,
      version: inst.version,
      scope: inst.scope,
      projectId: inst.projectId,
      agentId: inst.agentId,
      overwriteUnmanaged: true,
    });
  }

  switchInstallationVersion(
    installationId: string,
    targetVersion: string,
    overwriteUnmanaged = false
  ): InstallationRecord {
    const inst = this.getInstallationById(installationId);
    if (!inst) throw new Error('Instalación no encontrada.');

    const verRec = this.resourceEngine.getVersion(inst.resourceId, targetVersion);
    if (!verRec) {
      throw new Error(`La versión ${targetVersion} no existe para este recurso.`);
    }

    // Remove obsolete managed files from previous version safely (preserving externally modified ones)
    const oldFiles = this.db.db
      .prepare('SELECT relative_path, physical_path, sha256 FROM installation_files WHERE installation_id = ?')
      .all(installationId) as { relative_path: string; physical_path: string; sha256: string }[];
    const nextFiles = this.resourceEngine.listVersionFiles(inst.resourceId, targetVersion);
    const nextPathSet = new Set(nextFiles.map((f) => f.relativePath));

    for (const oldFile of oldFiles) {
      if (nextPathSet.has(oldFile.relative_path)) continue;
      if (!existsSync(oldFile.physical_path)) continue;
      if (!isPathInside(inst.targetPath, oldFile.physical_path)) continue;
      const currHash = sha256Buffer(readFileSync(oldFile.physical_path));
      if (currHash === oldFile.sha256) {
        rmSync(oldFile.physical_path, { force: true });
      }
    }

    const updated = this.installResource({
      resourceId: inst.resourceId,
      version: targetVersion,
      scope: inst.scope,
      projectId: inst.projectId,
      agentId: inst.agentId as AgentClientId,
      overwriteUnmanaged,
      addToGitExclude: inst.gitExcluded,
    });

    this.db.logOperation(
      'installation.switch-version',
      'completed',
      `${inst.resourceDisplayName} en ${inst.agentId}: v${inst.version} → v${targetVersion}`,
      inst.resourceId,
      { installationId, fromVersion: inst.version, toVersion: targetVersion }
    );

    return updated;
  }

  bulkAction(params: {
    installationIds: string[];
    action: 'verify' | 'update-version' | 'repair' | 'reinstall' | 'uninstall';
    version?: string;
  }): {
    results: {
      installationId: string;
      agentId: string;
      resourceDisplayName: string;
      status: 'success' | 'error';
      message: string;
      installation?: InstallationRecord;
    }[];
    successCount: number;
    failedCount: number;
  } {
    const results: {
      installationId: string;
      agentId: string;
      resourceDisplayName: string;
      status: 'success' | 'error';
      message: string;
      installation?: InstallationRecord;
    }[] = [];

    for (const id of params.installationIds) {
      const inst = this.getInstallationById(id);
      if (!inst) {
        results.push({
          installationId: id,
          agentId: 'unknown',
          resourceDisplayName: id,
          status: 'error',
          message: 'Instalación no encontrada.',
        });
        continue;
      }

      try {
        if (params.action === 'verify') {
          const v = this.verifyInstallation(id);
          results.push({
            installationId: id,
            agentId: inst.agentId,
            resourceDisplayName: inst.resourceDisplayName,
            status: 'success',
            message: `Verificado (${v.installation.status}): ${v.missingFiles.length} faltante(s), ${v.modifiedFiles.length} modificado(s).`,
            installation: v.installation,
          });
        } else if (params.action === 'repair') {
          const r = this.repairInstallation(id);
          results.push({
            installationId: id,
            agentId: inst.agentId,
            resourceDisplayName: inst.resourceDisplayName,
            status: 'success',
            message: `Reparado en v${r.version}.`,
            installation: r,
          });
        } else if (params.action === 'reinstall') {
          const r = this.switchInstallationVersion(id, inst.version, true);
          results.push({
            installationId: id,
            agentId: inst.agentId,
            resourceDisplayName: inst.resourceDisplayName,
            status: 'success',
            message: `Reinstalado v${r.version}.`,
            installation: r,
          });
        } else if (params.action === 'update-version') {
          const resource = this.resourceEngine.getResourceById(inst.resourceId);
          const targetVer = params.version || resource?.latestVersion || inst.version;
          const r = this.switchInstallationVersion(id, targetVer, false);
          results.push({
            installationId: id,
            agentId: inst.agentId,
            resourceDisplayName: inst.resourceDisplayName,
            status: 'success',
            message: `Actualizado de v${inst.version} a v${r.version}.`,
            installation: r,
          });
        } else if (params.action === 'uninstall') {
          const u = this.uninstallResource(id);
          results.push({
            installationId: id,
            agentId: inst.agentId,
            resourceDisplayName: inst.resourceDisplayName,
            status: 'success',
            message: `Desinstalado (${u.removedFiles} archivo(s) eliminados).`,
          });
        }
      } catch (err) {
        results.push({
          installationId: id,
          agentId: inst.agentId,
          resourceDisplayName: inst.resourceDisplayName,
          status: 'error',
          message: (err as Error).message,
        });
      }
    }

    return {
      results,
      successCount: results.filter((r) => r.status === 'success').length,
      failedCount: results.filter((r) => r.status === 'error').length,
    };
  }

  uninstallResource(installationId: string): { removedFiles: number; preservedModifiedFiles: string[] } {
    const inst = this.getInstallationById(installationId);
    if (!inst) throw new Error('Instalación no encontrada.');

    const files = this.db.db
      .prepare('SELECT relative_path, physical_path, sha256 FROM installation_files WHERE installation_id = ?')
      .all(installationId) as { relative_path: string; physical_path: string; sha256: string }[];

    let removedFiles = 0;
    const preservedModifiedFiles: string[] = [];

    for (const f of files) {
      if (!existsSync(f.physical_path)) continue;
      if (!isPathInside(inst.targetPath, f.physical_path)) continue;

      const currentHash = sha256Buffer(readFileSync(f.physical_path));
      if (currentHash !== f.sha256) {
        // Preserve externally modified file instead of silently deleting user work
        preservedModifiedFiles.push(f.relative_path);
        continue;
      }
      rmSync(f.physical_path, { force: true });
      removedFiles++;
    }

    // Clean empty target dir if no files remain
    try {
      if (existsSync(inst.targetPath) && readdirSync(inst.targetPath).length === 0) {
        rmSync(inst.targetPath, { recursive: true, force: true });
      }
    } catch {
      // ignore
    }

    this.db.db.prepare('DELETE FROM installations WHERE id = ?').run(installationId);
    this.db.logOperation(
      'installation.uninstall',
      'completed',
      `${inst.resourceDisplayName} desinstalado de ${inst.agentId}`,
      inst.resourceId,
      { removedFiles, preservedModifiedFiles }
    );

    return { removedFiles, preservedModifiedFiles };
  }

  private mapInstallationRow(row: Record<string, unknown>): InstallationRecord {
    const id = String(row.id);
    const managedFiles = (
      this.db.db
        .prepare('SELECT relative_path, sha256 FROM installation_files WHERE installation_id = ?')
        .all(id) as { relative_path: string; sha256: string }[]
    ).map((f) => ({ relativePath: f.relative_path, sha256: f.sha256 }));

    return {
      id,
      resourceId: String(row.resource_id),
      resourceSlug: String(row.resource_slug),
      resourceDisplayName: String(row.resource_display_name),
      resourceType: row.resource_type as ResourceType,
      version: String(row.version),
      organizationId: String(row.organization_id),
      projectId: row.project_id ? String(row.project_id) : null,
      projectName: row.project_name ? String(row.project_name) : null,
      agentId: String(row.agent_id),
      scope: row.scope as InstallationScope,
      targetPath: String(row.target_path),
      status: row.status as InstallationRecord['status'],
      updatePolicy: row.update_policy as 'manual' | 'pin',
      gitExcluded: Boolean(row.git_excluded),
      managedFiles,
      approvedPermissions: JSON.parse(String(row.approved_permissions_json || '[]')),
      verifiedAt: row.verified_at ? String(row.verified_at) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}
