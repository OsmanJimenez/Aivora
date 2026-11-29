import { Component, inject, OnInit, signal } from '@angular/core';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import type { OperationLogEntry } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-settings',
  standalone: true,
  imports: [AtralumeBadge, AtralumeButton],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>Configuración y Logs Operativos</h1>
          <p>Apariencia, diagnósticos locales y registro estructurado de operaciones (solo en este dispositivo).</p>
        </div>
        <button type="button" atrButton appearance="outlined" size="small" (click)="loadLogs()">
          Actualizar logs
        </button>
      </div>

      <section class="aiv-card">
        <h3 style="margin-top: 0;">Tema visual (Atralume)</h3>
        <div class="aiv-row">
          <button type="button" atrButton [appearance]="api.theme() === 'light' ? 'filled' : 'outlined'" size="small" (click)="api.setTheme('light')">
            Claro
          </button>
          <button type="button" atrButton [appearance]="api.theme() === 'dark' ? 'filled' : 'outlined'" size="small" (click)="api.setTheme('dark')">
            Oscuro
          </button>
          <button type="button" atrButton [appearance]="api.theme() === 'system' ? 'filled' : 'outlined'" size="small" (click)="api.setTheme('system')">
            Sistema
          </button>
        </div>
      </section>

      <section class="aiv-card">
        <h3 style="margin-top: 0;">Logs locales recientes ({{ logs().length }})</h3>
        @for (l of logs(); track l.id) {
          <div class="aiv-between" style="padding: 8px 0; border-bottom: 1px solid var(--aiv-border); font-size: 0.85rem;">
            <div class="aiv-row">
              <atr-badge
                [tone]="l.status === 'failed' ? 'error' : l.status === 'warning' ? 'warning' : 'success'"
                appearance="soft"
                size="small"
              >
                {{ l.operation }}
              </atr-badge>
              <span>{{ l.summary }}</span>
            </div>
            <span class="aiv-mono aiv-muted" style="font-size: 0.75rem;">{{ l.createdAt }}</span>
          </div>
        }
      </section>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  readonly logs = signal<OperationLogEntry[]>([]);

  ngOnInit(): void {
    void this.loadLogs();
  }

  async loadLogs(): Promise<void> {
    this.logs.set(await this.api.getLogs());
  }
}
