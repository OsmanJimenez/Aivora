import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeCard } from '@osmanjimenez/atralume/card';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import { AtralumeProgressBar } from '@osmanjimenez/atralume/progress';
import type { StorageOverview, SyncTimelineStep } from '@aivora/contracts';
import {
  AivoraApiService,
  type SyncSessionRecord,
  type SyncStatusWithDevice,
} from '../../core/aivora-api.service';
import {
  formatBytes,
  getSyncSessionStatusPresentation,
} from '../../core/presentation/labels';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { BannerComponent } from '../../shared/banner.component';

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
    AtralumeProgressBar,
    PageHeaderComponent,
    BannerComponent,
  ],
  template: `
    <div class="aiv-page" style="max-width: 1080px;">
      <aiv-page-header
        title="Centro de sincronización ZIP"
        subtitle="Transferencia binaria local-first: Cloudflare D1 conserva únicamente el ZIP vigente por recurso autorizado; todo análisis y materialización ocurre localmente."
      >
        <button
          atrButton
          type="button"
          size="small"
          appearance="outlined"
          [disabled]="api.syncRunning()"
          (click)="reconcile()"
        >
          <atr-icon name="shield" size="small" />
          <span>Reconciliar</span>
        </button>
        <button
          atrButton
          type="button"
          size="small"
          appearance="outlined"
          [disabled]="api.syncRunning() || !status()?.authenticated"
          (click)="run('push')"
        >
          <atr-icon name="arrow-up" size="small" />
          <span>Subir ZIPs</span>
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
          <span>Bajar ZIPs</span>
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
      </aiv-page-header>

      @if (status(); as s) {
        <div class="aiv-grid-4">
          <atr-card appearance="outlined">
            <div class="stat-inner">
              <span class="stat-label">Sesión y protocolo</span>
              <strong>{{ s.authenticated ? 'Remoto v' + s.protocolVersion : 'Solo local' }}</strong>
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
              <span class="stat-label">Última confirmación</span>
              <strong class="small-val">{{ formatDate(s.lastSyncedAt) }}</strong>
            </div>
          </atr-card>
        </div>

        @if (api.syncPhase(); as phase) {
          <aiv-banner tone="info">{{ phase }}</aiv-banner>
        }
        @if (message()) {
          <aiv-banner tone="info">{{ message() }}</aiv-banner>
        }
        @if (errorMsg() || s.lastError) {
          <aiv-banner tone="error">{{ errorMsg() || s.lastError }}</aiv-banner>
        }

        <!-- Almacenamiento Remoto vs Local -->
        @if (storage(); as st) {
          <div class="aiv-grid-2">
            <atr-card appearance="outlined">
              <div class="card-inner">
                <div class="aiv-between">
                  <h2>Almacenamiento remoto (ZIP vigentes en D1)</h2>
                  @if (st.remote; as rem) {
                    <atr-badge
                      [tone]="rem.alertLevel === 'ok' ? 'success' : rem.alertLevel === 'warning' ? 'warning' : 'error'"
                      appearance="soft"
                      size="small"
                    >
                      {{ (rem.usageRatio * 100).toFixed(1) }} % usado
                    </atr-badge>
                  } @else {
                    <atr-badge tone="neutral" appearance="soft" size="small">Sin datos remotos</atr-badge>
                  }
                </div>

                @if (st.remote; as rem) {
                  <atr-progress-bar
                    label="Uso de presupuesto remoto ZIP"
                    [value]="Math.min(100, Math.round(rem.usageRatio * 100))"
                  />
                  <div class="metrics-row">
                    <span>Usado: <strong>{{ fmtBytes(rem.usedArchiveBytes) }}</strong></span>
                    <span>Presupuesto: <strong>{{ fmtBytes(rem.budgetBytes) }}</strong></span>
                    <span>Paquetes ZIP: <strong>{{ rem.activePackagesCount }}</strong></span>
                    <span>Promedio: <strong>{{ fmtBytes(rem.averagePackageBytes) }}</strong></span>
                  </div>
                  @if (rem.metadataOnlyCount > 0) {
                    <aiv-banner tone="warning">
                      {{ rem.metadataOnlyCount }} recurso(s) en Cloudflare tienen metadatos pero carecen de paquete ZIP. Ejecuta Subir ZIPs desde el dispositivo origen.
                    </aiv-banner>
                  }
                } @else {
                  <p class="aiv-muted" style="margin: 0; font-size: 0.82rem;">
                    {{ st.remoteError || 'Inicia sesión para consultar la cuota remota de Cloudflare D1.' }}
                  </p>
                }
              </div>
            </atr-card>

            <atr-card appearance="outlined">
              <div class="card-inner">
                <div class="aiv-between">
                  <h2>Almacenamiento local (SQLite + versiones + logs)</h2>
                  <atr-badge tone="neutral" appearance="soft" size="small">{{ fmtBytes(st.local.totalBytes) }}</atr-badge>
                </div>
                <div class="metrics-row">
                  <span>SQLite: <strong>{{ fmtBytes(st.local.dbBytes) }}</strong></span>
                  <span>Objetos CAS: <strong>{{ fmtBytes(st.local.objectsBytes) }}</strong></span>
                  <span>Versiones ({{ st.local.versionsCount }}): <strong>{{ fmtBytes(st.local.versionsBytes) }}</strong></span>
                  <span>Logs locales: <strong>{{ fmtBytes(st.local.logsBytes) }}</strong> / {{ fmtBytes(st.local.logBudgetBytes) }}</span>
                </div>
                <p class="aiv-muted" style="margin: 0; font-size: 0.78rem;">
                  Retención de logs: {{ st.local.logRetentionDays }} días · Versiones locales sin referencias: {{ st.local.unreferencedVersionsCount }}.
                </p>
              </div>
            </atr-card>
          </div>
        }

        <!-- Dispositivo y Cuenta -->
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
              <p class="aiv-mono aiv-muted" style="margin: 0; font-size: 0.75rem;">ID: {{ s.deviceId }}</p>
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
              <p class="aiv-muted" style="margin: 0; font-size: 0.82rem;">
                Worker: <code class="aiv-mono">{{ s.cloudUrl || 'No configurado (solo local)' }}</code>
              </p>
              <div class="aiv-row">
                <a routerLink="/login" atrButton appearance="filled" size="small">
                  <atr-icon name="user" size="small" />
                  <span>{{ s.authenticated ? 'Cambiar cuenta' : 'Iniciar sesión' }}</span>
                </a>
                <a routerLink="/logs" atrButton appearance="outlined" size="small">
                  <atr-icon name="activity" size="small" />
                  <span>Ver Centro de logs</span>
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

        <!-- Historial de sesiones con resumen separado y Timeline expandible -->
        <atr-card appearance="outlined">
          <div class="card-inner">
            <h2>Historial de sincronizaciones y timeline ({{ sessions().length }})</h2>
            @if (sessions().length > 0) {
              <div class="sessions-list">
                @for (sess of sessions(); track sess.id) {
                  <div class="session-item">
                    <div class="aiv-between">
                      <div class="aiv-row">
                        <atr-badge [tone]="sessionPres(sess.status).tone" appearance="soft" size="small">
                          {{ sessionPres(sess.status).label }}
                        </atr-badge>
                        <atr-badge tone="neutral" appearance="outlined" size="small">
                          {{ directionLabel(sess.direction) }}
                        </atr-badge>
                        <span class="aiv-mono aiv-muted" style="font-size: 0.74rem;">
                          Cursor {{ sess.counters.consistency.initialCursor }} → {{ sess.counters.consistency.finalCursor }}
                        </span>
                      </div>
                      <div class="aiv-row">
                        <span class="aiv-muted" style="font-size: 0.76rem;">{{ formatDate(sess.finishedAt) }}</span>
                        <button
                          atrButton
                          type="button"
                          size="small"
                          appearance="text"
                          (click)="toggleTimeline(sess.id)"
                        >
                          {{ expandedSessionId() === sess.id ? 'Ocultar timeline' : 'Ver timeline' }}
                        </button>
                      </div>
                    </div>

                    <!-- Contadores separados: Subida / Descarga / Consistencia -->
                    <div class="counters-grid">
                      <div class="counter-box">
                        <span class="counter-title">Subida (Push)</span>
                        <small>
                          Pendientes: {{ sess.counters.push.pending }} · Confirmados: {{ sess.counters.push.confirmed }} ·
                          {{ fmtBytes(sess.counters.push.bytesTransferred) }} · Errores: {{ sess.counters.push.errors }}
                        </small>
                      </div>
                      <div class="counter-box">
                        <span class="counter-title">Descarga (Pull)</span>
                        <small>
                          Detectados: {{ sess.counters.pull.detected }} · Descargados: {{ sess.counters.pull.downloaded }} ·
                          Materializados: {{ sess.counters.pull.materialized }} · Archivos: {{ sess.counters.pull.filesRecovered }} ·
                          Sin ZIP: {{ sess.counters.pull.missingRemoteArchive }}
                        </small>
                      </div>
                    </div>

                    @if (sess.summaryText) {
                      <p class="aiv-muted" style="margin: 0; font-size: 0.8rem;">{{ sess.summaryText }}</p>
                    }
                    @if (sess.errorMessage) {
                      <div style="color: var(--aiv-danger); font-size: 0.8rem;">
                        {{ sess.errorCode ? '[' + sess.errorCode + '] ' : '' }}{{ sess.errorMessage }}
                      </div>
                    }

                    @if (expandedSessionId() === sess.id) {
                      <div class="timeline-box">
                        @if (timelineSteps().length > 0) {
                          @for (step of timelineSteps(); track step.id) {
                            <div class="timeline-step">
                              <atr-badge
                                [tone]="step.status === 'ok' ? 'success' : step.status === 'failed' ? 'error' : 'warning'"
                                appearance="soft"
                                size="small"
                              >
                                {{ step.stage }}
                              </atr-badge>
                              <span class="aiv-mono" style="font-size: 0.74rem;">{{ step.event }}</span>
                              <span style="font-size: 0.8rem; flex: 1;">{{ step.message }}</span>
                              @if (step.durationMs != null) {
                                <span class="aiv-muted aiv-mono" style="font-size: 0.72rem;">{{ step.durationMs }} ms</span>
                              }
                            </div>
                          }
                        } @else {
                          <span class="aiv-muted" style="font-size: 0.78rem;">Sin etapas detalladas registradas para esta sesión.</span>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            } @else {
              <atr-empty-state
                appearance="compact"
                title="Sin sesiones registradas"
                description="Pulsa 'Sincronizar ahora' o 'Reconciliar' para auditar y respaldar tus recursos autorizados mediante paquetes ZIP."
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
        font-size: 1.2rem;
      }
      .stat-inner .small-val {
        font-size: 0.88rem;
      }
      .card-inner {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .card-inner h2 {
        margin: 0;
        font-size: 0.94rem;
      }
      .metrics-row {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        font-size: 0.8rem;
        color: var(--aiv-text-muted);
      }
      .sessions-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .session-item {
        padding: 12px;
        border: 1px solid var(--aiv-border);
        border-radius: var(--aiv-radius-sm);
        background: var(--aiv-surface-alt);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .counters-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      @media (max-width: 760px) {
        .counters-grid {
          grid-template-columns: 1fr;
        }
      }
      .counter-box {
        padding: 8px 10px;
        border-radius: 6px;
        background: var(--aiv-surface);
        border: 1px solid var(--aiv-border);
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .counter-title {
        font-size: 0.74rem;
        font-weight: 700;
      }
      .counter-box small {
        font-size: 0.74rem;
        color: var(--aiv-text-muted);
      }
      .timeline-box {
        border-top: 1px solid var(--aiv-border);
        padding-top: 8px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .timeline-step {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
    `,
  ],
})
export class SyncCenterComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  readonly Math = Math;

  readonly status = signal<SyncStatusWithDevice | null>(null);
  readonly sessions = signal<SyncSessionRecord[]>([]);
  readonly storage = signal<StorageOverview | null>(null);
  readonly expandedSessionId = signal<string | null>(null);
  readonly timelineSteps = signal<SyncTimelineStep[]>([]);
  readonly message = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  deviceNameDraft = '';

  async ngOnInit(): Promise<void> {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const [st, sess, stor] = await Promise.all([
      this.api.getSyncStatus(),
      this.api.listSyncSessions(),
      this.api.getStorageOverview().catch(() => null),
    ]);
    this.status.set(st);
    this.sessions.set(sess);
    this.storage.set(stor);
    this.deviceNameDraft = st.deviceName ?? '';
  }

  async saveDeviceName(): Promise<void> {
    if (!this.deviceNameDraft.trim()) return;
    await this.api.setDeviceName(this.deviceNameDraft.trim());
    this.message.set('Nombre de dispositivo guardado.');
    await this.refresh();
  }

  async run(direction: 'push' | 'pull' | 'both'): Promise<void> {
    this.message.set(null);
    this.errorMsg.set(null);
    try {
      const res = await this.api.runSync(direction);
      this.message.set(res.session.summaryText);
      await this.refresh();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
      await this.refresh();
    }
  }

  async reconcile(): Promise<void> {
    this.message.set(null);
    this.errorMsg.set(null);
    try {
      const res = await this.api.reconcileSync();
      this.message.set(
        `Reconciliación: ${res.rebuiltFromLocalFiles} reconstruido(s) localmente, ${res.queuedForPush} subido(s), ${res.recoveredFromRemote} materializado(s), ${res.metadataOnlyDetected} sin ZIP remoto.`
      );
      await this.refresh();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
      await this.refresh();
    }
  }

  async toggleTimeline(sessionId: string): Promise<void> {
    if (this.expandedSessionId() === sessionId) {
      this.expandedSessionId.set(null);
      this.timelineSteps.set([]);
      return;
    }
    this.expandedSessionId.set(sessionId);
    const steps = await this.api.getSessionTimeline(sessionId).catch(() => []);
    this.timelineSteps.set(steps);
  }

  async logout(): Promise<void> {
    await this.api.logoutCloud();
    this.message.set('Sesión cerrada. Aivora continúa en modo local.');
    await this.refresh();
  }

  sessionPres(status: string) {
    return getSyncSessionStatusPresentation(status);
  }

  directionLabel(dir: string): string {
    if (dir === 'push') return 'Subida (Push)';
    if (dir === 'pull') return 'Bajada (Pull)';
    if (dir === 'reconcile') return 'Reconciliación';
    return 'Bidireccional';
  }

  fmtBytes(b: number): string {
    return formatBytes(b);
  }

  formatDate(iso: string | null): string {
    if (!iso) return 'Nunca';
    return new Date(iso).toLocaleString();
  }
}
