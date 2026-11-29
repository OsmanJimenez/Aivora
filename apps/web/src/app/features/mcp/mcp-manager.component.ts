import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import type { McpServerConfig } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-mcp-manager',
  standalone: true,
  imports: [FormsModule, AtralumeButton, AtralumeBadge],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>MCP Manager</h1>
          <p>
            Administra definiciones de servidores MCP. Ningún servidor local se ejecuta sin autorización explícita y los secretos nunca se sincronizan.
          </p>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="aiv-banner-error">{{ errorMsg() }}</div>
      }

      <section class="aiv-card">
        <h3 style="margin-top: 0;">Registrar servidor MCP</h3>
        <div class="aiv-grid-4">
          <div class="aiv-field">
            <label class="aiv-label">Nombre</label>
            <input class="aiv-input" [(ngModel)]="name" placeholder="Ej. aivora-local" />
          </div>
          <div class="aiv-field">
            <label class="aiv-label">Transporte</label>
            <select class="aiv-select" [(ngModel)]="transport">
              <option value="stdio">stdio (proceso local)</option>
              <option value="http">HTTP</option>
              <option value="sse">SSE</option>
            </select>
          </div>
          @if (transport === 'stdio') {
            <div class="aiv-field">
              <label class="aiv-label">Comando</label>
              <input class="aiv-input aiv-mono" [(ngModel)]="command" placeholder="node" />
            </div>
            <div class="aiv-field">
              <label class="aiv-label">Argumentos (separados por espacio)</label>
              <input class="aiv-input aiv-mono" [(ngModel)]="argsText" placeholder="server.js --readonly" />
            </div>
          } @else {
            <div class="aiv-field">
              <label class="aiv-label">URL del servidor</label>
              <input class="aiv-input aiv-mono" [(ngModel)]="url" placeholder="http://127.0.0.1:8080/mcp" />
            </div>
          }
        </div>
        <div style="margin-top: 12px;">
          <button type="button" atrButton appearance="filled" size="small" [disabled]="!name.trim()" (click)="register()">
            Registrar definición MCP
          </button>
        </div>
      </section>

      <div class="aiv-grid-2">
        @for (s of servers(); track s.id) {
          <article class="aiv-card" style="display: flex; flex-direction: column; gap: 10px;">
            <div class="aiv-between">
              <strong>{{ s.name }}</strong>
              <div class="aiv-row" style="gap: 6px;">
                <atr-badge tone="neutral" appearance="outlined" size="small">{{ s.transport }}</atr-badge>
                <atr-badge
                  [tone]="s.status === 'error' ? 'error' : s.authorized ? 'success' : 'warning'"
                  appearance="soft"
                  size="small"
                >
                  {{ s.authorized ? 'Autorizado (' + s.status + ')' : 'Pendiente de autorización' }}
                </atr-badge>
              </div>
            </div>
            <div class="aiv-mono aiv-muted" style="font-size: 0.8rem;">
              @if (s.transport === 'stdio') {
                {{ s.command }} {{ s.args.join(' ') }}
              } @else {
                {{ s.url }}
              }
            </div>
            @if (s.lastError) {
              <div class="aiv-banner-error">{{ s.lastError }}</div>
            }
            <div class="aiv-between" style="margin-top: auto; padding-top: 8px; border-top: 1px solid var(--aiv-border);">
              <button
                type="button"
                atrButton
                [appearance]="s.authorized ? 'outlined' : 'filled'"
                size="small"
                (click)="toggleAuth(s)"
              >
                {{ s.authorized ? 'Revocar autorización' : 'Revisar y autorizar' }}
              </button>
              <button type="button" atrButton appearance="text" size="small" (click)="remove(s.id)">
                Eliminar
              </button>
            </div>
          </article>
        }
      </div>
    </div>
  `,
})
export class McpManagerComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  readonly servers = signal<McpServerConfig[]>([]);
  readonly errorMsg = signal('');

  name = '';
  transport: 'stdio' | 'http' | 'sse' = 'stdio';
  command = 'node';
  argsText = '';
  url = '';

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.servers.set(await this.api.listMcpServers());
  }

  async register(): Promise<void> {
    const orgId = this.api.activeOrgId() ?? this.api.organizations()[0]?.id;
    if (!orgId) {
      this.errorMsg.set('Crea primero una organización.');
      return;
    }
    this.errorMsg.set('');
    try {
      await this.api.registerMcpServer({
        name: this.name,
        organizationId: orgId,
        transport: this.transport,
        command: this.transport === 'stdio' ? this.command : null,
        args: this.transport === 'stdio' ? this.argsText.split(/\s+/).filter(Boolean) : [],
        url: this.transport !== 'stdio' ? this.url : null,
      });
      this.name = '';
      this.argsText = '';
      this.url = '';
      await this.load();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async toggleAuth(s: McpServerConfig): Promise<void> {
    await this.api.authorizeMcpServer(s.id, !s.authorized);
    await this.load();
  }

  async remove(id: string): Promise<void> {
    await this.api.deleteMcpServer(id);
    await this.load();
  }
}
