import { randomUUID } from 'node:crypto';
import type { McpServerConfig } from '@aivora/contracts';
import type { LocalDatabase } from '../db/database.js';

export class McpService {
  constructor(private readonly db: LocalDatabase) {}

  listServers(organizationId?: string): McpServerConfig[] {
    const rows = (
      organizationId
        ? this.db.db
            .prepare('SELECT * FROM mcp_servers WHERE organization_id = ? ORDER BY updated_at DESC')
            .all(organizationId)
        : this.db.db.prepare('SELECT * FROM mcp_servers ORDER BY updated_at DESC').all()
    ) as Record<string, unknown>[];

    return rows.map((r) => this.mapRow(r));
  }

  registerServer(params: {
    name: string;
    organizationId: string;
    resourceId?: string | null;
    transport: 'stdio' | 'http' | 'sse';
    command?: string | null;
    args?: string[];
    url?: string | null;
    envKeys?: string[];
    targetAgents?: string[];
    projectId?: string | null;
  }): McpServerConfig {
    if (params.transport === 'stdio' && !params.command?.trim()) {
      throw new Error('Los servidores MCP de tipo stdio requieren un comando ejecutable.');
    }
    if ((params.transport === 'http' || params.transport === 'sse') && !params.url?.trim()) {
      throw new Error('Los servidores MCP de tipo http/sse requieren una URL.');
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    this.db.db
      .prepare(
        `INSERT INTO mcp_servers (
          id, name, organization_id, resource_id, transport, command, args_json, url,
          env_keys_json, authorized, status, target_agents_json, project_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'defined', ?, ?, ?, ?)`
      )
      .run(
        id,
        params.name.trim(),
        params.organizationId,
        params.resourceId ?? null,
        params.transport,
        params.command?.trim() ?? null,
        JSON.stringify(params.args ?? []),
        params.url?.trim() ?? null,
        JSON.stringify(params.envKeys ?? []),
        JSON.stringify(params.targetAgents ?? []),
        params.projectId ?? null,
        now,
        now
      );

    this.db.logOperation('mcp.register', 'completed', `Servidor MCP "${params.name}" registrado (pendiente de autorización)`);
    return this.getServerById(id)!;
  }

  authorizeServer(id: string, authorized: boolean): McpServerConfig {
    const existing = this.getServerById(id);
    if (!existing) throw new Error('Servidor MCP no encontrado.');

    // Validate configuration without executing untrusted binaries
    let status: McpServerConfig['status'] = authorized ? 'validated' : 'defined';
    let lastError: string | null = null;

    if (existing.transport === 'stdio' && (!existing.command || /[;&|`$]/.test(existing.command))) {
      status = 'error';
      lastError = 'Comando stdio contiene caracteres potencialmente inseguros.';
    }

    this.db.db
      .prepare('UPDATE mcp_servers SET authorized = ?, status = ?, last_error = ?, updated_at = ? WHERE id = ?')
      .run(authorized ? 1 : 0, status, lastError, new Date().toISOString(), id);

    this.db.logOperation(
      'mcp.authorize',
      status === 'error' ? 'failed' : 'completed',
      `Servidor MCP "${existing.name}" ${authorized ? 'autorizado' : 'revocado'}`
    );

    return this.getServerById(id)!;
  }

  deleteServer(id: string): void {
    this.db.db.prepare('DELETE FROM mcp_servers WHERE id = ?').run(id);
  }

  getServerById(id: string): McpServerConfig | null {
    const row = this.db.db.prepare('SELECT * FROM mcp_servers WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapRow(row) : null;
  }

  private mapRow(row: Record<string, unknown>): McpServerConfig {
    return {
      id: String(row.id),
      name: String(row.name),
      organizationId: String(row.organization_id),
      resourceId: row.resource_id ? String(row.resource_id) : null,
      transport: row.transport as McpServerConfig['transport'],
      command: row.command ? String(row.command) : null,
      args: JSON.parse(String(row.args_json || '[]')),
      url: row.url ? String(row.url) : null,
      envKeys: JSON.parse(String(row.env_keys_json || '[]')),
      authorized: Boolean(row.authorized),
      status: row.status as McpServerConfig['status'],
      targetAgents: JSON.parse(String(row.target_agents_json || '[]')),
      projectId: row.project_id ? String(row.project_id) : null,
      lastError: row.last_error ? String(row.last_error) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }
}
