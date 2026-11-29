import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeTooltip } from '@osmanjimenez/atralume/tooltip';
import type { HealthOverview } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';
import { getSeverityPresentation } from '../../core/presentation/labels';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'aivora-health-center',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeTooltip,
    PageHeaderComponent,
  ],
  template: `
    <div class="aiv-page">
      <aiv-page-header
        title="Health Center"
        subtitle="Estado operativo real de tu biblioteca local, instalaciones, agentes y cambios pendientes."
      >
        <button
          type="button"
          atrIconButton
          appearance="outlined"
          size="small"
          atrTooltip="Actualizar diagnóstico del entorno"
          tooltipId="tt-health-refresh"
          aria-label="Actualizar diagnóstico"
          (click)="refresh()"
        >
          <atr-icon name="refresh" size="small" />
        </button>
      </aiv-page-header>

      @if (errorMsg()) {
        <div class="aiv-banner-error">{{ errorMsg() }}</div>
      }

      @if (overview(); as h) {
        <!-- Onboarding guiado cuando el entorno es nuevo -->
        @if (h.counts.organizations === 0 || h.counts.resources === 0) {
          <section class="aiv-card onboarding-card">
            <div class="aiv-between">
              <div>
                <atr-badge tone="primary" appearance="soft" size="small">Primeros pasos</atr-badge>
                <h2 style="margin: 8px 0 4px;">Bienvenido a Aivora</h2>
                <p class="aiv-muted" style="margin: 0;">
                  Aivora comienza limpio, sin conocimiento propietario ni datos ficticios. Configura tu primera organización e importa tus recursos.
                </p>
              </div>
            </div>

            <div class="onboarding-steps">
              <div class="step-box">
                <div class="step-num">1</div>
                <div class="step-body">
                  <strong>Crear organización</strong>
                  @if (h.counts.organizations === 0) {
                    <p class="aiv-muted">Separa tus recursos personales de los empresariales (local-only por defecto).</p>
                    <div class="aiv-row" style="margin-top: 8px;">
                      <input
                        class="aiv-input"
                        style="max-width: 240px;"
                        placeholder="Ej. Personal"
                        [(ngModel)]="quickOrgName"
                      />
                      <button
                        type="button"
                        atrButton
                        appearance="filled"
                        size="small"
                        [disabled]="busy() || !quickOrgName.trim()"
                        (click)="createQuickOrg()"
                      >
                        Crear organización
                      </button>
                    </div>
                  } @else {
                    <p class="aiv-muted">{{ h.counts.organizations }} organización(es) creada(s).</p>
                    <atr-badge tone="success" appearance="soft" size="small">Completado</atr-badge>
                  }
                </div>
              </div>

              <div class="step-box">
                <div class="step-num">2</div>
                <div class="step-body">
                  <strong>Incorporar recursos (Skills, Arquetipos, Reglas, Conocimiento)</strong>
                  <p class="aiv-muted">Importa un ZIP / directorio real o carga voluntariamente los 7 ejemplos sintéticos del Content Development Kit.</p>
                  <div class="aiv-row" style="margin-top: 8px;">
                    <a routerLink="/import" atrButton appearance="filled" size="small">
                      Importar ZIP o crear recurso
                    </a>
                    <button
                      type="button"
                      atrButton
                      appearance="outlined"
                      size="small"
                      [disabled]="busy() || h.counts.organizations === 0"
                      (click)="loadExamples()"
                    >
                      Cargar 7 ejemplos sintéticos
                    </button>
                  </div>
                </div>
              </div>

              <div class="step-box">
                <div class="step-num">3</div>
                <div class="step-body">
                  <strong>Registrar proyecto e instalar en agentes</strong>
                  <p class="aiv-muted">Vincula un repositorio local y despliega tus skills en Kiro, Codex, Gemini CLI o Claude Code.</p>
                  <div class="aiv-row" style="margin-top: 8px;">
                    <a routerLink="/projects" atrButton appearance="outlined" size="small">Registrar proyecto</a>
                    <a routerLink="/agents" atrButton appearance="outlined" size="small">Ver agentes ({{ h.counts.agentsDetected }} detectados)</a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        }

        <!-- Resumen de inventario real -->
        <div class="aiv-grid-4">
          <a routerLink="/marketplace" class="aiv-card stat-card">
            <span class="aiv-muted">Recursos en biblioteca</span>
            <strong>{{ h.counts.resources }}</strong>
            <span class="stat-sub">
              {{ h.counts.skills }} Skills · {{ h.counts.archetypes }} Arquetipos · {{ h.counts.rules }} Reglas · {{ h.counts.knowledge }} Conocimiento
            </span>
          </a>

          <a routerLink="/installations" class="aiv-card stat-card">
            <span class="aiv-muted">Instalaciones activas</span>
            <strong>{{ h.counts.installations }}</strong>
            <span class="stat-sub">{{ h.counts.projects }} proyecto(s) · {{ h.counts.agentsDetected }} agente(s) detectados</span>
          </a>

          <a routerLink="/changes" class="aiv-card stat-card">
            <span class="aiv-muted">Cambios sin publicar</span>
            <strong>{{ h.counts.workingCopiesDirty }}</strong>
            <span class="stat-sub">Copias de desarrollo locales con modificaciones</span>
          </a>

          <a routerLink="/sync" class="aiv-card stat-card">
            <span class="aiv-muted">Almacenamiento y Sync</span>
            <strong>{{ formatBytes(h.storage.totalLocalBytes) }}</strong>
            <span class="stat-sub">
              {{ h.authenticated ? 'Sincronización autorizada' : 'Modo 100 % local' }} · {{ h.counts.outboxPending }} pendiente(s)
            </span>
          </a>
        </div>

        <!-- Qué requiere tu atención -->
        <section class="aiv-card">
          <div class="aiv-between" style="margin-bottom: 14px;">
            <h2 style="margin: 0; font-size: 1.1rem;">¿Qué requiere tu atención?</h2>
            <atr-badge [tone]="h.issues.length === 0 ? 'success' : 'warning'" appearance="soft">
              {{ h.issues.length === 0 ? 'Sin alertas pendientes' : h.issues.length + ' alerta(s)' }}
            </atr-badge>
          </div>

          @if (h.issues.length === 0) {
            <p class="aiv-muted" style="margin: 0;">
              No se detectaron instalaciones dañadas, dependencias obligatorias faltantes ni cambios pendientes de revisión en este dispositivo.
            </p>
          } @else {
            <div class="issues-list">
              @for (issue of h.issues; track issue.id) {
                <div class="issue-row">
                  <div class="issue-main">
                    <div class="aiv-row">
                      <atr-badge
                        [tone]="severityMeta(issue.severity).tone"
                        appearance="soft"
                        size="small"
                      >
                        {{ severityMeta(issue.severity).label }}
                      </atr-badge>
                      <strong>{{ issue.title }}</strong>
                    </div>
                    <p class="aiv-muted" style="margin: 4px 0;">{{ issue.description }}</p>
                    <div class="aiv-mono aiv-muted" style="font-size: 0.78rem;">
                      Causa: {{ issue.cause }} · Evidencia: {{ issue.evidence }}
                    </div>
                  </div>
                  <a [routerLink]="issue.actionRoute" atrButton appearance="outlined" size="small">
                    {{ issue.actionLabel }}
                  </a>
                </div>
              }
            </div>
          }
        </section>

        <!-- Runtime Info -->
        <section class="aiv-card">
          <h3 style="margin: 0 0 10px; font-size: 0.98rem;">Runtime Local</h3>
          <div class="aiv-row aiv-mono aiv-muted" style="gap: 18px;">
            <span>Versión: {{ h.runtimeVersion }}</span>
            <span>Node: {{ h.nodeVersion }}</span>
            <span>OS: {{ h.platform }}</span>
            <span>Puerto: 127.0.0.1:{{ h.port }}</span>
            <span>AivoraData: {{ h.dataDir }}</span>
          </div>
        </section>
      }
    </div>
  `,
  styles: [
    `
      .onboarding-card {
        border-color: rgba(79, 70, 229, 0.35);
      }
      .onboarding-steps {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: 16px;
        margin-top: 16px;
      }
      .step-box {
        display: flex;
        gap: 12px;
        padding: 14px;
        border-radius: 10px;
        background: var(--aiv-surface-alt);
      }
      .step-num {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: var(--aiv-primary);
        color: #fff;
        font-weight: 700;
        font-size: 0.84rem;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .step-body p {
        margin: 4px 0 0;
        font-size: 0.85rem;
      }
      .stat-card {
        text-decoration: none;
        color: inherit;
        display: flex;
        flex-direction: column;
        gap: 6px;
        transition: border-color 0.15s ease;
      }
      .stat-card:hover {
        border-color: var(--aiv-primary);
      }
      .stat-card strong {
        font-size: 1.75rem;
        line-height: 1.1;
      }
      .stat-sub {
        font-size: 0.78rem;
        color: var(--aiv-text-muted);
      }
      .issues-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .issue-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 14px;
        border-radius: 10px;
        background: var(--aiv-surface-alt);
        flex-wrap: wrap;
      }
      .issue-main {
        flex: 1;
        min-width: 240px;
      }
    `,
  ],
})
export class HealthCenterComponent implements OnInit {
  private readonly api = inject(AivoraApiService);
  private readonly router = inject(Router);

  readonly overview = signal<HealthOverview | null>(null);
  readonly busy = signal(false);
  readonly errorMsg = signal('');
  quickOrgName = 'Personal';

  ngOnInit(): void {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.errorMsg.set('');
    if (!this.api.localRuntimeOnline()) {
      this.errorMsg.set(
        'Modo web activo: el panel de salud local requiere ejecutar el runtime en http://localhost:4316.'
      );
      return;
    }
    try {
      const data = await this.api.getHealth();
      this.overview.set(data);
      this.api.health.set(data);
    } catch (err) {
      this.errorMsg.set((err as Error).message || 'No se pudo consultar el estado local.');
    }
  }

  async createQuickOrg(): Promise<void> {
    if (!this.quickOrgName.trim()) return;
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      await this.api.createOrganization({
        name: this.quickOrgName.trim(),
        description: 'Biblioteca personal local-first',
        kind: 'personal',
        syncPolicy: 'remote-authorized',
      });
      await this.refresh();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async loadExamples(): Promise<void> {
    const orgId = this.api.activeOrgId() ?? this.api.organizations()[0]?.id;
    if (!orgId) return;
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      await this.api.loadSyntheticExamples(orgId);
      await this.refresh();
      await this.router.navigate(['/marketplace']);
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  severityMeta(severity: string) {
    return getSeverityPresentation(severity);
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }
}
