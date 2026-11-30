import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  AIVORA_APP_VERSION,
  type HealthIssue,
  type HealthOverview,
} from '@aivora/contracts';
import type { LocalRuntimeConfig } from '../config.js';
import type { LocalDatabase } from '../db/database.js';
import type { AgentAdaptersService } from './agent-adapters.service.js';
import type { ResourceEngineService } from './resource-engine.service.js';
import type { SyncClientService } from './sync-client.service.js';

function getDirBytes(dir: string): number {
  if (!existsSync(dir)) return 0;
  let total = 0;
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isFile()) {
        total += statSync(full).size;
      } else if (entry.isDirectory()) {
        total += getDirBytes(full);
      }
    }
  } catch {
    // ignore
  }
  return total;
}

export class HealthService {
  constructor(
    private readonly db: LocalDatabase,
    private readonly config: LocalRuntimeConfig,
    private readonly adapters: AgentAdaptersService,
    private readonly syncClient: SyncClientService,
    private readonly resourceEngine?: ResourceEngineService
  ) {}

  getOverview(): HealthOverview {
    const count = (sql: string): number =>
      (this.db.db.prepare(sql).get() as { c: number }).c;

    const agents = this.adapters.detectAgents();
    const agentsDetected = agents.filter((a) => a.status !== 'not-detected').length;
    const syncStatus = this.syncClient.getStatus();

    const localDbBytes = existsSync(this.config.dbPath) ? statSync(this.config.dbPath).size : 0;
    const localObjectsBytes = getDirBytes(this.config.objectsDir);

    const issues: HealthIssue[] = [];

    // 1. Damaged or diverged installations
    const badInsts = this.db.db
      .prepare(
        `SELECT i.id, i.status, i.agent_id, i.scope, i.resource_id, r.display_name
         FROM installations i
         JOIN resources r ON r.id = i.resource_id
         WHERE i.status IN ('damaged', 'diverged', 'error')`
      )
      .all() as {
      id: string;
      status: string;
      agent_id: string;
      scope: string;
      resource_id: string;
      display_name: string;
    }[];

    for (const inst of badInsts) {
      issues.push({
        id: `inst-${inst.id}`,
        severity: inst.status === 'damaged' ? 'error' : 'warning',
        category: 'installation',
        title: `Instalación ${inst.status === 'damaged' ? 'dañada' : 'modificada'}: ${inst.display_name}`,
        description: `Los archivos instalados para ${inst.agent_id} (${inst.scope}) no coinciden con los hashes SHA-256 esperados.`,
        resourceId: inst.resource_id,
        scope: inst.scope,
        cause: 'Modificación externa o archivo eliminado en el filesystem.',
        impact: 'El agente podría recibir instrucciones desactualizadas o incompletas.',
        actionLabel: 'Revisar y reparar',
        actionRoute: '/installations',
        evidence: `Estado verificado: ${inst.status}`,
      });
    }

    // 2. Dirty working copies
    const dirtyWcs = this.db.db
      .prepare(
        `SELECT w.id, w.resource_id, w.changed_files_count, r.display_name
         FROM working_copies w
         JOIN resources r ON r.id = w.resource_id
         WHERE w.status != 'clean'`
      )
      .all() as { id: string; resource_id: string; changed_files_count: number; display_name: string }[];

    for (const wc of dirtyWcs) {
      issues.push({
        id: `wc-${wc.id}`,
        severity: 'info',
        category: 'changes',
        title: `Cambios locales sin publicar en ${wc.display_name}`,
        description: `Se detectaron ${wc.changed_files_count} archivo(s) modificados respecto a la versión base.`,
        resourceId: wc.resource_id,
        cause: 'Edición en copia de desarrollo local.',
        impact: 'Los cambios aún no forman parte de una versión inmutable.',
        actionLabel: 'Revisar diff y publicar',
        actionRoute: '/changes',
        evidence: `${wc.changed_files_count} archivo(s) con cambios`,
      });
    }

    // 3. Unresolved required dependencies
    const missingDeps = this.db.db
      .prepare(
        `SELECT rel.id, rel.source_resource_id, rel.target_slug, rel.target_type, rel.version_range, r.display_name
         FROM resource_relations rel
         JOIN resources r ON r.id = rel.source_resource_id
         WHERE rel.target_resource_id IS NULL AND rel.relationship = 'required'`
      )
      .all() as {
      id: string;
      source_resource_id: string;
      target_slug: string;
      target_type: string;
      version_range: string;
      display_name: string;
    }[];

    for (const dep of missingDeps) {
      issues.push({
        id: `dep-${dep.id}`,
        severity: 'warning',
        category: 'dependency',
        title: `Dependencia obligatoria faltante para ${dep.display_name}`,
        description: `Requiere ${dep.target_type}/${dep.target_slug} (${dep.version_range}), no encontrado en la biblioteca.`,
        resourceId: dep.source_resource_id,
        cause: 'Recurso dependiente importado sin su dependencia requerida.',
        impact: 'Las instalaciones o composiciones pueden quedar incompletas.',
        actionLabel: 'Ir al Marketplace',
        actionRoute: '/marketplace',
        evidence: `Referencia no resuelta: ${dep.target_type}/${dep.target_slug}`,
      });
    }

    // 4. Unauthorized MCP servers
    const unauthMcp = count('SELECT COUNT(*) as c FROM mcp_servers WHERE authorized = 0');
    if (unauthMcp > 0) {
      issues.push({
        id: 'mcp-unauth',
        severity: 'info',
        category: 'mcp',
        title: `${unauthMcp} servidor(es) MCP pendientes de autorización`,
        description: 'Aivora no ejecuta ni habilita servidores MCP hasta que el propietario los revise y autorice.',
        cause: 'Definiciones MCP importadas o registradas recientemente.',
        impact: 'No estarán disponibles en integraciones hasta ser autorizados.',
        actionLabel: 'Revisar MCP Manager',
        actionRoute: '/mcp',
        evidence: `${unauthMcp} servidor(es) con authorized=0`,
      });
    }

    // 5. Remote metadata-only resources without ZIP (macOS defect detection)
    const missingZipCount = count(
      "SELECT COUNT(*) as c FROM remote_archive_state WHERE has_archive = 0 AND last_error_code = 'REMOTE_ARCHIVE_MISSING'"
    );
    if (missingZipCount > 0) {
      issues.push({
        id: 'sync-remote-archive-missing',
        severity: 'error',
        category: 'sync',
        title: `${missingZipCount} recurso(s) remotos sin paquete ZIP`,
        description:
          'Existen metadatos en Cloudflare pero falta el archivo ZIP comprimido. No se pueden recuperar en otros dispositivos.',
        cause: 'Sincronización previa basada solo en metadatos o respaldo incompleto.',
        impact: 'Un dispositivo nuevo no podrá materializar estos recursos.',
        actionLabel: 'Ir a Sincronización y Reconciliar',
        actionRoute: '/sync',
        evidence: `${missingZipCount} registro(s) con REMOTE_ARCHIVE_MISSING`,
      });
    }

    // 6. Local remote-authorized resources without confirmed remote ZIP (Windows scenario)
    const unbackedLocalCount = count(
      `SELECT COUNT(*) as c FROM resources r
       JOIN organizations o ON o.id = r.organization_id
       LEFT JOIN remote_archive_state ras ON ras.resource_id = r.id
       WHERE r.sync_policy = 'remote-authorized' AND o.sync_policy = 'remote-authorized'
         AND (ras.resource_id IS NULL OR ras.has_archive = 0)`
    );
    if (unbackedLocalCount > 0) {
      issues.push({
        id: 'sync-local-unbacked',
        severity: 'warning',
        category: 'sync',
        title: `${unbackedLocalCount} recurso(s) locales sin respaldo ZIP confirmado`,
        description:
          'Estos recursos están disponibles localmente y autorizados para nube, pero aún no tienen un ZIP confirmado en Cloudflare.',
        cause: 'Importación reciente o respaldo remoto aún no confirmado.',
        impact: 'No estarán disponibles en otros equipos hasta subir su paquete ZIP.',
        actionLabel: 'Subir respaldos en Sincronización',
        actionRoute: '/sync',
        evidence: `${unbackedLocalCount} recurso(s) remote-authorized sin has_archive=1`,
      });
    }

    // 7. Unresolved sync conflicts
    if (syncStatus.conflictsCount > 0) {
      issues.push({
        id: 'sync-conflicts',
        severity: 'error',
        category: 'sync',
        title: `${syncStatus.conflictsCount} conflicto(s) de sincronización pendientes`,
        description: 'Se detectaron conflictos de versión o revisión remota.',
        cause: 'Publicaciones concurrentes o misma versión con contenido distinto.',
        impact: 'Los recursos en conflicto no se sincronizarán hasta resolverse.',
        actionLabel: 'Revisar en Sincronización',
        actionRoute: '/sync',
        evidence: `${syncStatus.conflictsCount} conflicto(s) sin resolver`,
      });
    }

    // 8. Unregistered local directories (files without SQLite record)
    if (this.resourceEngine) {
      const orphans = this.resourceEngine.scanUnregisteredLocalDirs();
      if (orphans.length > 0) {
        issues.push({
          id: 'storage-orphan-files',
          severity: 'warning',
          category: 'storage',
          title: `${orphans.length} directorio(s) locales sin registro en SQLite`,
          description: 'Existen archivos en el directorio de versiones que no figuran en el catálogo SQLite.',
          cause: 'Interrupción durante importación o restauración parcial.',
          impact: 'Ocupan espacio sin ser visibles en el Marketplace.',
          actionLabel: 'Ejecutar Reconciliación',
          actionRoute: '/sync',
          evidence: orphans.map((o) => o.resourceId).slice(0, 5).join(', '),
        });
      }
    }

    // 9. Last sync error (auth / TLS / network)
    if (syncStatus.lastError) {
      issues.push({
        id: 'sync-last-error',
        severity: 'error',
        category: 'sync',
        title: `Último error de sincronización (${syncStatus.lastErrorCode || 'ERROR'})`,
        description: syncStatus.lastError,
        cause: 'Error reportado en la última operación de sincronización.',
        impact: 'La sincronización puede estar incompleta.',
        actionLabel: 'Ver Centro de Logs',
        actionRoute: '/logs',
        evidence: syncStatus.lastErrorCode || 'SYNC_ERROR',
      });
    }

    return {
      runtimeVersion: AIVORA_APP_VERSION,
      dataDir: this.config.dataDir,
      port: this.config.port,
      platform: process.platform,
      nodeVersion: process.version,
      authenticated: syncStatus.authenticated,
      cloudConfigured: Boolean(syncStatus.cloudUrl),
      counts: {
        organizations: count('SELECT COUNT(*) as c FROM organizations'),
        resources: count('SELECT COUNT(*) as c FROM resources'),
        skills: count("SELECT COUNT(*) as c FROM resources WHERE type = 'skill'"),
        archetypes: count("SELECT COUNT(*) as c FROM resources WHERE type = 'archetype'"),
        rules: count("SELECT COUNT(*) as c FROM resources WHERE type = 'rule'"),
        knowledge: count("SELECT COUNT(*) as c FROM resources WHERE type = 'knowledge'"),
        projects: count('SELECT COUNT(*) as c FROM projects'),
        agentsDetected,
        installations: count('SELECT COUNT(*) as c FROM installations'),
        workingCopiesDirty: dirtyWcs.length,
        mcpServers: count('SELECT COUNT(*) as c FROM mcp_servers'),
        outboxPending: syncStatus.pendingOutboxCount,
      },
      storage: {
        localDbBytes,
        localObjectsBytes,
        totalLocalBytes: localDbBytes + localObjectsBytes,
      },
      issues,
    };
  }
}
