import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import type { LocalProject } from '@aivora/contracts';
import type { LocalDatabase } from '../db/database.js';

function detectGitInfo(rootPath: string): { isGitRepo: boolean; branch: string | null } {
  const headPath = join(rootPath, '.git', 'HEAD');
  if (!existsSync(headPath)) {
    return { isGitRepo: false, branch: null };
  }
  try {
    const raw = readFileSync(headPath, 'utf8').trim();
    const match = raw.match(/^ref:\s+refs\/heads\/(.+)$/);
    return { isGitRepo: true, branch: match ? match[1] : raw.slice(0, 8) };
  } catch {
    return { isGitRepo: true, branch: null };
  }
}

function detectTechnologies(rootPath: string): { technologies: string[]; architecture: string } {
  const techs = new Set<string>();
  let architecture = 'standard';

  const pkgPath = join(rootPath, 'package.json');
  if (existsSync(pkgPath)) {
    techs.add('Node.js');
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
        workspaces?: unknown;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      if (pkg.workspaces) architecture = 'monorepo';
      const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
      if (allDeps['@angular/core']) techs.add('Angular');
      if (allDeps['react']) techs.add('React');
      if (allDeps['vue']) techs.add('Vue');
      if (allDeps['@ionic/angular'] || allDeps['@ionic/core']) techs.add('Ionic');
      if (allDeps['cordova'] || existsSync(join(rootPath, 'config.xml'))) techs.add('Cordova');
      if (allDeps['hono']) techs.add('Hono');
      if (allDeps['typescript']) techs.add('TypeScript');
    } catch {
      // ignore
    }
  }

  if (existsSync(join(rootPath, 'angular.json'))) techs.add('Angular');
  if (existsSync(join(rootPath, 'nx.json'))) architecture = 'nx-monorepo';
  if (existsSync(join(rootPath, 'pom.xml')) || existsSync(join(rootPath, 'build.gradle'))) {
    techs.add('Java');
  }
  if (existsSync(join(rootPath, 'pyproject.toml')) || existsSync(join(rootPath, 'requirements.txt'))) {
    techs.add('Python');
  }
  if (existsSync(join(rootPath, 'Cargo.toml'))) techs.add('Rust');
  if (existsSync(join(rootPath, 'go.mod'))) techs.add('Go');

  try {
    const rootFiles = readdirSync(rootPath);
    if (rootFiles.some((f) => f.endsWith('.csproj') || f.endsWith('.sln'))) {
      techs.add('.NET');
    }
  } catch {
    // ignore
  }

  return { technologies: [...techs], architecture };
}

export class ProjectService {
  constructor(private readonly db: LocalDatabase) {}

  listProjects(organizationId?: string): LocalProject[] {
    const rows = (
      organizationId
        ? this.db.db
            .prepare(
              `SELECT p.*, (SELECT COUNT(*) FROM installations i WHERE i.project_id = p.id) AS inst_count
               FROM projects p WHERE p.organization_id = ? ORDER BY p.updated_at DESC`
            )
            .all(organizationId)
        : this.db.db
            .prepare(
              `SELECT p.*, (SELECT COUNT(*) FROM installations i WHERE i.project_id = p.id) AS inst_count
               FROM projects p ORDER BY p.updated_at DESC`
            )
            .all()
    ) as Record<string, unknown>[];

    return rows.map((r) => this.mapRow(r));
  }

  getProjectById(id: string): LocalProject | null {
    const row = this.db.db
      .prepare(
        `SELECT p.*, (SELECT COUNT(*) FROM installations i WHERE i.project_id = p.id) AS inst_count
         FROM projects p WHERE p.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRow(row) : null;
  }

  registerProject(params: {
    name?: string;
    rootPath: string;
    organizationId: string;
  }): LocalProject {
    const resolvedPath = resolve(params.rootPath.trim());
    if (!existsSync(resolvedPath) || !statSync(resolvedPath).isDirectory()) {
      throw new Error(`La ruta no existe o no es un directorio válido: ${resolvedPath}`);
    }

    const existing = this.db.db
      .prepare('SELECT id FROM projects WHERE root_path = ?')
      .get(resolvedPath);
    if (existing) {
      throw new Error(`El proyecto en "${resolvedPath}" ya está registrado.`);
    }

    const git = detectGitInfo(resolvedPath);
    const { technologies, architecture } = detectTechnologies(resolvedPath);
    const name = params.name?.trim() || basename(resolvedPath);
    const id = randomUUID();
    const now = new Date().toISOString();

    this.db.db
      .prepare(
        `INSERT INTO projects (
          id, name, root_path, organization_id, is_git_repo, git_branch,
          technologies_json, architecture, compatible_agents_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        name,
        resolvedPath,
        params.organizationId,
        git.isGitRepo ? 1 : 0,
        git.branch,
        JSON.stringify(technologies),
        architecture,
        JSON.stringify(['kiro', 'codex', 'gemini', 'claude', 'grok-build']),
        now,
        now
      );

    this.db.logOperation('project.register', 'completed', `Proyecto "${name}" registrado`, null, {
      technologies,
    });

    return this.getProjectById(id)!;
  }

  discoverRepositories(parentDir: string, maxDepth = 2): { name: string; rootPath: string; technologies: string[] }[] {
    const resolvedParent = resolve(parentDir.trim());
    if (!existsSync(resolvedParent) || !statSync(resolvedParent).isDirectory()) {
      throw new Error(`Directorio inválido: ${resolvedParent}`);
    }

    const found: { name: string; rootPath: string; technologies: string[] }[] = [];
    const ignore = new Set(['node_modules', '.git', 'dist', 'build', '.angular', '.next']);

    const scan = (dir: string, depth: number) => {
      if (depth > maxDepth || found.length >= 40) return;
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }

      const hasGit = entries.some((e) => e.name === '.git' && e.isDirectory());
      if (hasGit && dir !== resolvedParent) {
        const { technologies } = detectTechnologies(dir);
        found.push({ name: basename(dir), rootPath: dir, technologies });
        return;
      }

      for (const entry of entries) {
        if (!entry.isDirectory() || entry.isSymbolicLink() || ignore.has(entry.name) || entry.name.startsWith('.')) {
          continue;
        }
        scan(join(dir, entry.name), depth + 1);
      }
    };

    scan(resolvedParent, 0);
    return found;
  }

  updateProject(
    projectId: string,
    params: { name?: string; rootPath?: string; organizationId?: string }
  ): LocalProject {
    const existing = this.getProjectById(projectId);
    if (!existing) throw new Error('Proyecto no encontrado.');

    const nextRoot = params.rootPath?.trim() ? resolve(params.rootPath.trim()) : existing.rootPath;
    if (!existsSync(nextRoot) || !statSync(nextRoot).isDirectory()) {
      throw new Error(`La ruta no existe o no es un directorio válido: ${nextRoot}`);
    }

    const git = detectGitInfo(nextRoot);
    const { technologies, architecture } = detectTechnologies(nextRoot);
    const nextName = params.name?.trim() || existing.name;
    const nextOrgId = params.organizationId || existing.organizationId;
    const now = new Date().toISOString();

    this.db.db
      .prepare(
        `UPDATE projects SET
          name = ?, root_path = ?, organization_id = ?, is_git_repo = ?, git_branch = ?,
          technologies_json = ?, architecture = ?, updated_at = ?
        WHERE id = ?`
      )
      .run(
        nextName,
        nextRoot,
        nextOrgId,
        git.isGitRepo ? 1 : 0,
        git.branch,
        JSON.stringify(technologies),
        architecture,
        now,
        projectId
      );

    this.db.logOperation('project.update', 'completed', `Proyecto "${nextName}" actualizado`);
    return this.getProjectById(projectId)!;
  }

  unlinkProject(projectId: string): void {
    const proj = this.getProjectById(projectId);
    if (!proj) throw new Error('Proyecto no encontrado.');
    // Unlinking never deletes user source code!
    this.db.db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    this.db.logOperation('project.unlink', 'completed', `Proyecto "${proj.name}" desvinculado`);
  }

  private mapRow(row: Record<string, unknown>): LocalProject {
    return {
      id: String(row.id),
      name: String(row.name),
      rootPath: String(row.root_path),
      organizationId: String(row.organization_id),
      isGitRepo: Boolean(row.is_git_repo),
      gitBranch: row.git_branch ? String(row.git_branch) : null,
      technologies: JSON.parse(String(row.technologies_json || '[]')),
      architecture: String(row.architecture || 'standard'),
      compatibleAgents: JSON.parse(String(row.compatible_agents_json || '[]')),
      installationCount: Number(row.inst_count ?? 0),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}
