import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeCard } from '@osmanjimenez/atralume/card';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import type {
  ObservabilityLogLevel,
  StructuredLogEntry,
  StructuredLogQueryResult,
} from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';
import { formatBytes, getLogLevelPresentation } from '../../core/presentation/labels';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { BannerComponent } from '../../shared/banner.component';

@Component({
  selector: 'aivora-logs-center',
  standalone: true,
  imports: [
    FormsModule,
    AtralumeButton,
    AtralumeCard,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeEmptyState,
    PageHeaderComponent,
    BannerComponent,
  ],
  template: `
    <div class="aiv-page" style="max-width: 1120px;">
      <aiv-page-header
        title="Centro de logs y diagnóstico"
        subtitle="Logs estructurados locales con correlación de operaciones, filtros y exportación sanitizada (cero tokens expuestos; los logs detallados permanecen en local)."
      >
        <a
          href="/local-api/logs/export"
          download="aivora-diagnostics-sanitized.json"
          atrButton
          appearance="outlined"
          size="small"
        >
          <atr-icon name="download" size="small" />
          <span>Exportar JSON</span>
        </a>
        <button atrButton type="button" appearance="outlined" size="small" (click)="copySanitized()">
          <atr-icon name="copy" size="small" />
          <span>Copiar diagnóstico</span>
        </button>
        <button atrButton type="button" appearance="outlined" size="small" (click)="clearLogs()">
          <atr-icon name="trash" size="small" />
          <span>Limpiar logs</span>
        </button>
        <button atrButton type="button" appearance="filled" size="small" (click)="load()">
          <atr-icon name="refresh" size="small" />
          <span>Actualizar</span>
        </button>
      </aiv-page-header>

      @if (notice()) {
        <aiv-banner tone="info">{{ notice() }}</aiv-banner>
      }

      <!-- Filtros y nivel de detalle -->
      <atr-card appearance="outlined">
        <div class="filters-grid">
          <input
            type="search"
            class="aiv-input"
            placeholder="Buscar mensaje, evento, código o ID de recurso..."
            [(ngModel)]="search"
            (ngModelChange)="resetAndLoad()"
            aria-label="Buscar en logs"
          />
          <select class="aiv-input" [(ngModel)]="level" (ngModelChange)="resetAndLoad()" aria-label="Filtrar por nivel">
            <option value="">Todos los niveles</option>
            <option value="FATAL">Fatal</option>
            <option value="ERROR">Error</option>
            <option value="WARN">Advertencia</option>
            <option value="INFO">Información</option>
            <option value="DEBUG">Depuración</option>
            <option value="TRACE">Traza</option>
          </select>
          <select class="aiv-input" [(ngModel)]="category" (ngModelChange)="resetAndLoad()" aria-label="Filtrar por categoría">
            <option value="">Todas las categorías</option>
            <option value="sync">Sincronización</option>
            <option value="diagnostics">Diagnóstico</option>
            <option value="auth">Autenticación</option>
          </select>
          <select class="aiv-input" [(ngModel)]="errorCode" (ngModelChange)="resetAndLoad()" aria-label="Filtrar por código de error">
            <option value="">Cualquier código</option>
            <option value="REMOTE_ARCHIVE_MISSING">Falta ZIP remoto</option>
            <option value="ARCHIVE_TOO_LARGE">ZIP supera límite</option>
            <option value="STORAGE_QUOTA_EXCEEDED">Cuota remota alcanzada</option>
            <option value="ARCHIVE_HASH_MISMATCH">Hash ZIP inválido</option>
            <option value="LOCAL_FILES_MISSING">Archivos locales faltantes</option>
            <option value="REVISION_CONFLICT">Conflicto de revisión</option>
            <option value="VERSION_CONFLICT">Conflicto de versión</option>
            <option value="AUTHENTICATION_EXPIRED">Sesión expirada</option>
            <option value="TLS_CERTIFICATE_UNTRUSTED">Error TLS</option>
          </select>
          <select
            class="aiv-input"
            [ngModel]="configuredLevel()"
            (ngModelChange)="changeLogLevel($event)"
            aria-label="Nivel mínimo de registro local"
          >
            <option value="INFO">Nivel activo: Info</option>
            <option value="DEBUG">Nivel activo: Depuración</option>
            <option value="TRACE">Nivel activo: Traza</option>
            <option value="WARN">Nivel activo: Advertencia</option>
          </select>
        </div>
      </atr-card>

      <!-- Tabla paginada de eventos -->
      <atr-card appearance="outlined">
        <div class="card-inner">
          <div class="aiv-between">
            <h2>Eventos registrados ({{ result()?.total ?? 0 }})</h2>
            <div class="aiv-row">
              <button
                atrButton
                type="button"
                size="small"
                appearance="outlined"
                [disabled]="page() <= 1"
                (click)="goPage(page() - 1)"
              >
                Anterior
              </button>
              <span class="aiv-muted" style="font-size: 0.8rem;">Página {{ page() }}</span>
              <button
                atrButton
                type="button"
                size="small"
                appearance="outlined"
                [disabled]="!result()?.hasMore"
                (click)="goPage(page() + 1)"
              >
                Siguiente
              </button>
            </div>
          </div>

          @if (items().length > 0) {
            <div class="logs-list">
              @for (item of items(); track item.id) {
                <div class="log-row">
                  <div class="aiv-between">
                    <div class="aiv-row">
                      <atr-badge [tone]="levelPres(item.level).tone" appearance="soft" size="small">
                        {{ levelPres(item.level).label }}
                      </atr-badge>
                      <strong class="aiv-mono" style="font-size: 0.8rem;">{{ item.event }}</strong>
                      <atr-badge tone="neutral" appearance="outlined" size="small">{{ item.component }}</atr-badge>
                      @if (item.errorCode) {
                        <atr-badge tone="error" appearance="outlined" size="small">{{ item.errorCode }}</atr-badge>
                      }
                    </div>
                    <span class="aiv-muted aiv-mono" style="font-size: 0.74rem;">
                      {{ formatTime(item.timestamp) }}
                      @if (item.durationMs != null) { · {{ item.durationMs }} ms }
                      @if (item.bytesProcessed != null) { · {{ formatSize(item.bytesProcessed) }} }
                    </span>
                  </div>

                  <p class="log-msg">{{ item.message }}</p>

                  @if (item.recommendedAction) {
                    <p class="log-action">Acción recomendada: {{ item.recommendedAction }}</p>
                  }

                  <div class="log-meta aiv-mono">
                    @if (item.correlationId) { <span>Corr: {{ item.correlationId.slice(0, 8) }}</span> }
                    @if (item.resourceId) { <span>Recurso: {{ item.resourceId.slice(0, 8) }}</span> }
                    @if (item.version) { <span>v{{ item.version }}</span> }
                    @if (item.revision != null) { <span>rev {{ item.revision }}</span> }
                  </div>
                </div>
              }
            </div>
          } @else {
            <atr-empty-state
              appearance="compact"
              title="Sin eventos para los filtros actuales"
              description="Ejecuta una sincronización, verificación o reconciliación para inspeccionar su traza estructurada aquí."
            />
          }
        </div>
      </atr-card>
    </div>
  `,
  styles: [
    `
      .filters-grid {
        padding: 12px 14px;
        display: grid;
        grid-template-columns: 1.8fr repeat(4, 1fr);
        gap: 8px;
      }
      @media (max-width: 900px) {
        .filters-grid {
          grid-template-columns: 1fr 1fr;
        }
      }
      .card-inner {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .card-inner h2 {
        margin: 0;
        font-size: 0.96rem;
      }
      .logs-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .log-row {
        border: 1px solid var(--aiv-border);
        border-radius: var(--aiv-radius-sm);
        background: var(--aiv-surface-alt);
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .log-msg {
        margin: 0;
        font-size: 0.84rem;
      }
      .log-action {
        margin: 0;
        font-size: 0.79rem;
        color: var(--aiv-primary);
      }
      .log-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        font-size: 0.72rem;
        color: var(--aiv-text-subtle);
      }
    `,
  ],
})
export class LogsCenterComponent implements OnInit {
  private readonly api = inject(AivoraApiService);
  private readonly route = inject(ActivatedRoute);

  readonly result = signal<StructuredLogQueryResult | null>(null);
  readonly items = signal<StructuredLogEntry[]>([]);
  readonly page = signal(1);
  readonly configuredLevel = signal<ObservabilityLogLevel>('INFO');
  readonly notice = signal<string | null>(null);

  search = '';
  level = '';
  category = '';
  errorCode = '';
  resourceId = '';

  async ngOnInit(): Promise<void> {
    this.resourceId = this.route.snapshot.queryParamMap.get('resourceId') ?? '';
    const cfg = await this.api.getLogsConfig().catch(() => null);
    if (cfg) this.configuredLevel.set(cfg.level);
    await this.load();
  }

  resetAndLoad(): void {
    this.page.set(1);
    void this.load();
  }

  goPage(next: number): void {
    this.page.set(Math.max(1, next));
    void this.load();
  }

  async load(): Promise<void> {
    const res = await this.api.queryStructuredLogs({
      search: this.search.trim() || undefined,
      level: this.level || undefined,
      category: this.category || undefined,
      errorCode: this.errorCode || undefined,
      resourceId: this.resourceId || undefined,
      page: this.page(),
      pageSize: 40,
    });
    this.result.set(res);
    this.items.set(Array.isArray(res?.items) ? res.items : []);
  }

  async changeLogLevel(lvl: ObservabilityLogLevel): Promise<void> {
    const cfg = await this.api.updateLogsConfig({ level: lvl });
    this.configuredLevel.set(cfg.level);
    this.notice.set(`Nivel de registro local actualizado a ${cfg.level}.`);
  }

  async clearLogs(): Promise<void> {
    const res = await this.api.clearStructuredLogs();
    this.notice.set(`Se eliminaron ${res.deletedRows} evento(s) antiguos (sesiones activas protegidas).`);
    await this.load();
  }

  async copySanitized(): Promise<void> {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), items: this.items() }, null, 2);
    await navigator.clipboard.writeText(payload).catch(() => undefined);
    this.notice.set('Diagnóstico sanitizado copiado al portapapeles.');
  }

  levelPres(level: string) {
    return getLogLevelPresentation(level);
  }

  formatSize(b: number): string {
    return formatBytes(b);
  }

  formatTime(iso: string): string {
    return new Date(iso).toLocaleString();
  }
}
