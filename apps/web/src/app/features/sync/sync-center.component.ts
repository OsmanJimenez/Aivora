import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeCard } from '@osmanjimenez/atralume/card';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import {
  AivoraApiService,
  type SyncSessionRecord,
  type SyncStatusWithDevice,
} from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-sync-center',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    AtralumeButton,
    AtralumeCard,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeEmptyState,
  ],
  template: `
    <div class="aiv-page" style="max-width: 960px;">
      <div class="aiv-page-header">
        <div>
          <h1>Centro de sincronización</h1>
          <p>
            Sube y baja cambios incrementales entre tu SQLite local y Cloudflare D1 (solo recursos autorizados; <code>local-only</code> jamás sale del dispositivo).
          </p>
        </div>
        <div class="aiv-header-actions">
          <button
            atrButton
            type="button"
            size="small"
            appearance="outlined"
            [disabled]="api.syncRunning() || !status()?.authenticated"
            (click)="run('push')"
          >
            <atr-icon name="arrow-up" size="small" />
            <span>Subir cambios</span>
          </button>
          <button
            atrButton
            type="button"
            size="small"
            appearance="outlined"
            [disabled]="api.syncRunning() || !status()?.authenticated"
            (click)="run('pull')"
          >
            <atr-icon name="arrow-down" size="small" />
            <span>Bajar cambios</span>
          </button>
          <button
            atrButton
            type="button"
            size="small"
            appearance="filled"
            [loading]="api.syncRunning()"
            [disabled]="!status()?.authenticated"
            (click)="run('both')"
          >
            <atr-icon name="refresh" size="small" />
            <span>Sincronizar ahora</span>
          </button>
        </div>
      </div>

      @if (status(); as s) {
        <!-- 4 KPI Cards estilo Trazena -->
        <div class="aiv-grid-4">
          <atr-card appearance="outlined">
            <div class="stat-inner">
              <span class="stat-label">Sesión</span>
              <strong>{{ s.authenticated ? 'Propietario remoto' : 'Solo local' }}</strong>
            </div>
          </atr-card>
          <atr-card appearance="outlined">
            <div class="stat-inner">
              <span class="stat-label">Pendientes por subir</span>
              <strong>{{ s.pendingOutboxCount }}</strong>
            </div>
          </atr-card>
          <atr-card appearance="outlined">
            <div class="stat-inner">
              <span class="stat-label">Conflictos activos</span>
              <strong>{{ s.conflictsCount }}</strong>
            </div>
          </atr-card>
          <atr-card appearance="outlined">
            <div class="stat-inner">
              <span class="stat-label">Última sincronización</span>
              <strong class="small-val">{{ formatDate(s.lastSyncedAt) }}</strong>
            </div>
          </atr-card>
        </div>

        @if (api.syncPhase(); as phase) {
          <div class="aiv-banner-info" role="status">{{ phase }}</div>
        }
        @if (message()) {
          <div class="aiv-banner-info" role="status">{{ message() }}</div>
        }
        @if (errorMsg() || s.lastError) {
          <div class="aiv-banner-error" role="alert">{{ errorMsg() || s.lastError }}</div>
        }

        <!-- Dispositivo actual + Sesión -->
        <div class="aiv-grid-2">
          <atr-card appearance="outlined">
            <div class="card-inner">
              <div class="aiv-between">
                <h2>Dispositivo actual</h2>
                <atr-badge tone="neutral" appearance="soft" size="small">Cursor #{{ s.lastSequence }}</atr-badge>
              </div>
              <div class="aiv-row">
                <input
                  type="text"
                  class="aiv-input"
                  style="flex: 1;"
                  [(ngModel)]="deviceNameDraft"
                  placeholder="Ej. PC principal, MacBook"
                  aria-label="Nombre del dispositivo"
                />
                <button atrButton type="button" size="small" appearance="outlined" (click)="saveDeviceName()">
                  Guardar nombre
                </button>
              </div>
              <p class="aiv-mono aiv-muted" style="margin: 0; font-size: 0.76rem;">
                ID: {{ s.deviceId }}
              </p>
            </div>
          </atr-card>

          <atr-card appearance="outlined">
            <div class="card-inner">
              <div class="aiv-between">
                <h2>Cuenta y Worker remoto</h2>
                <atr-badge [tone]="s.authenticated ? 'success' : 'neutral'" appearance="soft" size="small">
                  {{ s.authenticated ? s.ownerEmail : 'Sin sesión remota' }}
                </atr-badge>
              </div>
              <p class="aiv-muted" style="margin: 0; font-size: 0.83rem;">
                API remota: <code class="aiv-mono">{{ s.cloudUrl || 'No configurada (modo 100 % local)' }}</code>
              </p>
              <div class="aiv-row">
                <a routerLink="/login" atrButton appearance="filled" size="small">
                  <atr-icon name="user" size="small" />
                  <span>{{ s.authenticated ? 'Cambiar cuenta' : 'Iniciar sesión' }}</span>
                </a>
                @if (s.authenticated) {
                  <button atrButton type="button" appearance="outlined" size="small" (click)="logout()">
                    <atr-icon name="logout" size="small" />
                    <span>Cerrar sesión</span>
                  </button>
                }
              </div>
            </div>
          </atr-card>
        </div>

        <!-- Historial de sincronizaciones estilo Trazena -->
        <atr-card appearance="outlined">
          <div class="card-inner">
            <h2>Historial de sincronizaciones ({{ sessions().length }})</h2>
            @if (sessions().length > 0) {
              <div class="sessions-list">
                @for (sess of sessions(); track sess.id) {
                  <div class="session-item">
                    <div class="aiv-between">
                      <div class="aiv-row">
                        <strong>
                          {{
                            sess.status === 'completed'
                              ? 'Sincronización completada'
                              : sess.status === 'partial_conflict'
                                ? 'Completada con conflictos'
                                : 'Error de sincronización'
                          }}
                        </strong>
                        <atr-badge tone="neutral" appearance="outlined" size="small">
                          {{
                            sess.direction === 'push'
                              ? 'Subida (Push)'
                              : sess.direction === 'pull'
                                ? 'Bajada (Pull)'
                                : 'Bidireccional'
                          }}
                        </atr-badge>
                      </div>
                      <span class="aiv-muted" style="font-size: 0.76rem;">{{ formatDate(sess.finishedAt) }}</span>
                    </div>

                    @if (sess.uploaded.length > 0) {
                      <div class="session-group">
                        <span class="group-title">↑ Subidos ({{ sess.uploaded.length }}):</span>
                        @for (u of sess.uploaded; track u.entityId + u.action) {
                          <div class="entry">{{ u.label }} — {{ u.action }}</div>
                        }
                      </div>
                    }
                    @if (sess.downloaded.length > 0) {
                      <div class="session-group">
                        <span class="group-title">↓ Descargados ({{ sess.downloaded.length }}):</span>
                        @for (d of sess.downloaded; track d.entityId + d.action) {
                          <div class="entry">{{ d.label }} — {{ d.action }}</div>
                        }
                      </div>
                    }
                    @if (sess.errorMessage) {
                      <div style="color: var(--aiv-danger); font-size: 0.8rem;">{{ sess.errorMessage }}</div>
                    }
                  </div>
                }
              </div>
            } @else {
              <atr-empty-state
                appearance="compact"
                title="Sin sesiones registradas"
                description="Cuando inicies sesión como propietario y pulses 'Subir cambios', 'Bajar cambios' o 'Sincronizar ahora', aquí aparecerá el detalle de cada sesión."
              />
            }
          </div>
        </atr-card>
      }
    </div>
  `,
  styles: [
    `
      .stat-inner {
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .stat-label {
        font-size: 0.7rem;
        color: var(--aiv-text-subtle);
        text-transform: uppercase;
        font-weight: 700;
        letter-spacing: 0.04em;
      }
      .stat-inner strong {
        font-size: 1.25rem;
      }
      .stat-inner .small-val {
        font-size: 0.86rem;
        font-weight: 600;
      }
      .card-inner {
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .card-inner h2 {
        margin: 0;
        font-size: 0.96rem;
        font-weight: 700;
      }
      .sessions-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .session-item {
        padding: 10px 12px;
        border: 1px solid var(--aiv-border);
        border-radius: 8px;
        background: var(--aiv-surface-alt);
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 0.84rem;
      }
      .session-group {
        padding-left: 8px;
      }
      .group-title {
        font-size: 0.76rem;
        font-weight: 600;
        color: var(--aiv-text-muted);
      }
      .entry {
        font-size: 0.8rem;
        color: var(--aiv-text-muted);
        padding-left: 8px;
      }
    `,
  ],
})
export class SyncCenterComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  readonly status = signal<SyncStatusWithDevice | null>(null);
  readonly sessions = signal<SyncSessionRecord[]>([]);
  readonly message = signal('');
  readonly errorMsg = signal('');

  deviceNameDraft = '';

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const [st, sessions] = await Promise.all([
      this.api.getSyncStatus(),
      this.api.listSyncSessions(),
    ]);
    this.status.set(st);
    this.sessions.set(sessions);
    this.deviceNameDraft = st.deviceName ?? '';
  }

  async saveDeviceName(): Promise<void> {
    if (!this.deviceNameDraft.trim()) return;
    await this.api.setDeviceName(this.deviceNameDraft.trim());
    this.message.set('Nombre de dispositivo guardado.');
    await this.load();
  }

  async run(direction: 'push' | 'pull' | 'both'): Promise<void> {
    this.errorMsg.set('');
    this.message.set('');
    try {
      const res = await this.api.runSync(direction);
      this.message.set(
        `Sincronización (${direction}) completada: ↑ ${res.pushed} subidos · ↓ ${res.pulledResources} descargados · ${res.conflicts} conflictos.`
      );
      await this.load();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
      await this.load();
    }
  }

  async logout(): Promise<void> {
    await this.api.logoutCloud();
    this.message.set('Sesión remota cerrada.');
    await this.load();
  }

  formatDate(iso: string | null): string {
    if (!iso) return 'Nunca';
    try {
      return new Date(iso).toLocaleString('es-CO', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  }
}
