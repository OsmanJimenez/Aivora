import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeTooltip } from '@osmanjimenez/atralume/tooltip';
import { AtralumeCopyButton } from '@osmanjimenez/atralume/copy-button';
import { AtralumeCheckbox } from '@osmanjimenez/atralume/checkbox';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import { AtralumeProgressBar } from '@osmanjimenez/atralume/progress';
import type { InstallationRecord, ResourceRecord } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';
import { getAgentIdentity } from '../../core/presentation/agent-registry';
import {
  getInstallationStatusPresentation,
  getResourceTypePresentation,
  getScopeLabel,
} from '../../core/presentation/labels';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { AgentTagComponent } from '../../shared/agent-tag.component';
import { BannerComponent } from '../../shared/banner.component';

interface InstallationGroup {
  key: string;
  label: string;
  subtitle?: string;
  resourceId?: string;
  latestVersion?: string;
  items: InstallationRecord[];
}

@Component({
  selector: 'aivora-installations',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeTooltip,
    AtralumeCopyButton,
    AtralumeCheckbox,
    AtralumeEmptyState,
    AtralumeProgressBar,
    PageHeaderComponent,
    AgentTagComponent,
    BannerComponent,
  ],
  template: `
    <div class="aiv-page aiv-page--wide">
      <aiv-page-header
        title="Centro de Instalaciones"
        subtitle="Administra, verifica y actualiza instalaciones por recurso, agente o proyecto con control de integridad SHA-256."
      >
        <button
          type="button"
          atrIconButton
          appearance="outlined"
          size="small"
          atrTooltip="Actualizar listado de instalaciones"
          tooltipId="tt-inst-refresh"
          aria-label="Actualizar listado"
          (click)="load()"
        >
          <atr-icon name="refresh" size="small" />
        </button>
      </aiv-page-header>

      @if (busy()) {
        <atr-progress-bar label="Ejecutando operación sobre instalaciones" />
      }

      @if (feedback()) {
        <aiv-banner tone="info" [dismissible]="true" (dismissed)="feedback.set('')">
          {{ feedback() }}
        </aiv-banner>
      }

      @if (bulkResults().length > 0) {
        <section class="aiv-card bulk-results">
          <div class="aiv-between" style="margin-bottom: 8px;">
            <strong>Resultado de operación masiva ({{ bulkSuccessCount() }} exitosas · {{ bulkErrorCount() }} con error)</strong>
            <button type="button" atrButton appearance="text" size="small" (click)="bulkResults.set([])">
              Cerrar resumen
            </button>
          </div>
          @for (r of bulkResults(); track r.installationId) {
            <div class="aiv-between bulk-res-row">
              <div class="aiv-row">
                <aiv-agent-tag [agentId]="r.agentId" [compact]="true" />
                <strong>{{ r.resourceDisplayName }}</strong>
                <atr-badge [tone]="r.status === 'success' ? 'success' : 'error'" appearance="soft" size="small">
                  {{ r.status === 'success' ? 'Correcto' : 'Error' }}
                </atr-badge>
                <span class="aiv-muted">{{ r.message }}</span>
              </div>
              @if (r.status === 'error' && lastBulkAction()) {
                <button type="button" atrButton appearance="outlined" size="small" (click)="retryOne(r.installationId)">
                  Reintentar
                </button>
              }
            </div>
          }
        </section>
      }

      @if (installations().length === 0) {
        <div class="aiv-card">
          <atr-empty-state
            title="Sin instalaciones registradas"
            description="Abre cualquier recurso desde el Marketplace y usa el Asistente de Instalación para desplegarlo en uno o varios agentes."
          >
            <a routerLink="/marketplace" atrButton appearance="filled" size="small" style="margin-top: 12px;">
              Ir al Marketplace
            </a>
          </atr-empty-state>
        </div>
      } @else {
        <!-- Barra de herramientas: búsqueda, filtros y agrupación -->
        <section class="toolbar-bar">
          <div class="toolbar-search">
            <atr-icon name="search" size="small" class="toolbar-search__icon" />
            <input
              type="search"
              class="aiv-input toolbar-search__input"
              placeholder="Buscar por recurso, agente, proyecto o ruta..."
              [ngModel]="search()"
              (ngModelChange)="search.set($event)"
            />
          </div>

          <div class="toolbar-filters">
            <select
              class="aiv-select toolbar-select"
              aria-label="Agrupar por"
              [ngModel]="groupBy()"
              (ngModelChange)="groupBy.set($event)"
            >
              <option value="resource">Agrupar: Por recurso</option>
              <option value="agent">Agrupar: Por agente</option>
              <option value="scope">Agrupar: Por alcance</option>
              <option value="none">Vista: Tabla plana</option>
            </select>

            <select
              class="aiv-select toolbar-select"
              aria-label="Filtrar por agente"
              [ngModel]="agentFilter()"
              (ngModelChange)="agentFilter.set($event)"
            >
              <option value="">Todos los agentes</option>
              @for (a of availableAgents(); track a) {
                <option [value]="a">{{ agentName(a) }}</option>
              }
            </select>

            <select
              class="aiv-select toolbar-select"
              aria-label="Filtrar por estado"
              [ngModel]="statusFilter()"
              (ngModelChange)="statusFilter.set($event)"
            >
              <option value="">Todos los estados</option>
              <option value="integrity-verified">Integridad verificada</option>
              <option value="diverged">Modificado externamente</option>
              <option value="damaged">Integridad dañada</option>
              <option value="outdated">Con actualización disponible</option>
            </select>
          </div>
        </section>

        <!-- Barra de acciones masivas contextual -->
        @if (selectedIds().size > 0) {
          <div class="bulk-bar" role="region" aria-label="Acciones masivas">
            <strong class="aiv-tabular">{{ selectedIds().size }} seleccionada(s)</strong>
            <div class="aiv-row">
              <button type="button" atrButton appearance="outlined" size="small" [disabled]="busy()" (click)="runBulk('verify')">
                <atr-icon name="shield" size="small" />
                <span>Verificar</span>
              </button>
              <button type="button" atrButton appearance="filled" size="small" [disabled]="busy()" (click)="runBulk('update-version')">
                <atr-icon name="upload-cloud" size="small" />
                <span>Actualizar a última</span>
              </button>
              <button type="button" atrButton appearance="outlined" size="small" [disabled]="busy()" (click)="runBulk('repair')">
                <span>Reparar</span>
              </button>
              <button type="button" atrButton appearance="text" size="small" [disabled]="busy()" (click)="runBulk('uninstall')">
                <span>Desinstalar</span>
              </button>
              <button type="button" atrButton appearance="text" size="small" (click)="clearSelection()">
                Cancelar
              </button>
            </div>
          </div>
        }

        <!-- Grupos / Tabla compacta -->
        <div class="groups-stack">
          @for (grp of groups(); track grp.key) {
            <details class="inst-group" open>
              <summary class="inst-group__head">
                <div class="aiv-row" style="gap: 8px;">
                  <input
                    type="checkbox"
                    atrCheckbox
                    [checked]="isGroupSelected(grp)"
                    (click)="$event.stopPropagation()"
                    (change)="toggleGroup(grp)"
                    [attr.aria-label]="'Seleccionar grupo ' + grp.label"
                  />
                  @if (grp.resourceId) {
                    <a
                      [routerLink]="['/resource', grp.resourceId]"
                      class="group-title-link"
                      (click)="$event.stopPropagation()"
                    >
                      {{ grp.label }}
                    </a>
                  } @else {
                    <strong class="group-title">{{ grp.label }}</strong>
                  }
                  <atr-badge tone="neutral" appearance="soft" size="small">
                    {{ grp.items.length }} instalación(es)
                  </atr-badge>
                  @if (grp.latestVersion) {
                    <span class="aiv-muted aiv-tabular" style="font-size: 0.78rem;">
                      Última disponible: v{{ grp.latestVersion }}
                    </span>
                  }
                </div>
                @if (grp.resourceId && hasOutdated(grp)) {
                  <button
                    type="button"
                    atrButton
                    appearance="outlined"
                    size="small"
                    (click)="$event.stopPropagation(); updateGroupToLatest(grp)"
                  >
                    <atr-icon name="upload-cloud" size="small" />
                    <span>Actualizar grupo a v{{ grp.latestVersion }}</span>
                  </button>
                }
              </summary>

              <div class="inst-table-wrap">
                <table class="inst-table">
                  <thead>
                    <tr>
                      <th style="width: 34px;"></th>
                      @if (groupBy() !== 'resource') {
                        <th>Recurso</th>
                      }
                      <th>Agente</th>
                      <th>Versión</th>
                      <th>Alcance / Destino</th>
                      <th>Integridad</th>
                      <th style="text-align: right;">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (inst of grp.items; track inst.id) {
                      <tr [class.is-selected]="selectedIds().has(inst.id)">
                        <td>
                          <input
                            type="checkbox"
                            atrCheckbox
                            [checked]="selectedIds().has(inst.id)"
                            (change)="toggleOne(inst.id)"
                            [attr.aria-label]="'Seleccionar ' + inst.resourceDisplayName + ' en ' + inst.agentId"
                          />
                        </td>
                        @if (groupBy() !== 'resource') {
                          <td>
                            <a [routerLink]="['/resource', inst.resourceId]" class="res-link">
                              {{ inst.resourceDisplayName }}
                            </a>
                            <span class="aiv-muted" style="font-size: 0.74rem; display: block;">
                              {{ typeLabel(inst.resourceType) }}
                            </span>
                          </td>
                        }
                        <td>
                          <aiv-agent-tag [agentId]="inst.agentId" />
                        </td>
                        <td class="aiv-tabular">
                          <div class="aiv-row" style="gap: 6px;">
                            <atr-badge tone="neutral" appearance="outlined" size="small">v{{ inst.version }}</atr-badge>
                            @if (latestVersionOf(inst.resourceId); as latest) {
                              @if (latest !== inst.version) {
                                <atr-badge tone="info" appearance="soft" size="small">
                                  v{{ latest }} disponible
                                </atr-badge>
                              }
                            }
                          </div>
                        </td>
                        <td>
                          <div class="scope-cell">
                            <span class="scope-pill">{{ scopeLabel(inst.scope) }}</span>
                            @if (inst.projectName) {
                              <span class="proj-name">{{ inst.projectName }}</span>
                            }
                            <span class="aiv-muted aiv-tabular">· {{ inst.managedFiles.length }} arch.</span>
                          </div>
                          <div class="path-cell aiv-mono aiv-muted" [title]="inst.targetPath">
                            {{ inst.targetPath }}
                          </div>
                        </td>
                        <td>
                          <atr-badge [tone]="statusMeta(inst.status).tone" appearance="soft" size="small">
                            {{ statusMeta(inst.status).label }}
                          </atr-badge>
                        </td>
                        <td style="text-align: right;">
                          <div class="row-actions">
                            @if (latestVersionOf(inst.resourceId); as latest) {
                              @if (latest !== inst.version) {
                                <button
                                  type="button"
                                  atrButton
                                  appearance="filled"
                                  size="small"
                                  (click)="switchVersion(inst.id, latest)"
                                >
                                  Actualizar
                                </button>
                              }
                            }
                            <button type="button" atrCopyButton [text]="inst.targetPath" size="small">
                              Ruta
                            </button>
                            <button
                              type="button"
                              atrIconButton
                              appearance="outlined"
                              size="small"
                              atrTooltip="Verificar integridad SHA-256"
                              [tooltipId]="'tt-v-' + inst.id"
                              aria-label="Verificar integridad SHA-256"
                              (click)="verify(inst.id)"
                            >
                              <atr-icon name="shield" size="small" />
                            </button>
                            @if (inst.status === 'damaged' || inst.status === 'diverged') {
                              <button
                                type="button"
                                atrIconButton
                                appearance="filled"
                                size="small"
                                atrTooltip="Reparar archivos administrados"
                                [tooltipId]="'tt-r-' + inst.id"
                                aria-label="Reparar instalación"
                                (click)="repair(inst.id)"
                              >
                                <atr-icon name="rotate-ccw" size="small" />
                              </button>
                            }
                            <button
                              type="button"
                              atrIconButton
                              appearance="standard"
                              size="small"
                              atrTooltip="Desinstalar de este agente"
                              [tooltipId]="'tt-d-' + inst.id"
                              aria-label="Desinstalar"
                              (click)="uninstall(inst.id)"
                            >
                              <atr-icon name="trash" size="small" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </details>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toolbar-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .toolbar-search {
        position: relative;
        flex: 1 1 280px;
        max-width: 420px;
      }
      .toolbar-search__icon {
        position: absolute;
        left: 10px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--aiv-text-subtle);
        pointer-events: none;
      }
      .toolbar-search__input {
        padding-left: 32px;
        height: 34px;
      }
      .toolbar-filters {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .toolbar-select {
        width: auto;
        min-width: 165px;
        height: 34px;
        padding: 0 10px;
        font-size: 0.82rem;
      }
      .bulk-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 10px 14px;
        border-radius: var(--aiv-radius);
        background: var(--aiv-primary-soft);
        border: 1px solid rgba(67, 56, 202, 0.25);
        font-size: 0.85rem;
      }
      .bulk-results {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 0.83rem;
      }
      .bulk-res-row {
        padding: 6px 0;
        border-top: 1px solid var(--aiv-border);
      }
      .groups-stack {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .inst-group {
        background: var(--aiv-surface);
        border: 1px solid var(--aiv-border);
        border-radius: var(--aiv-radius);
        overflow: hidden;
      }
      .inst-group__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 11px 14px;
        background: var(--aiv-surface-alt);
        cursor: pointer;
        list-style: none;
        border-bottom: 1px solid var(--aiv-border);
      }
      .group-title-link,
      .group-title {
        font-weight: 700;
        font-size: 0.92rem;
        color: var(--aiv-text);
        text-decoration: none;
      }
      .group-title-link:hover {
        color: var(--aiv-primary);
      }
      .inst-table-wrap {
        width: 100%;
        overflow-x: auto;
      }
      .inst-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.83rem;
      }
      .inst-table th {
        text-align: left;
        padding: 8px 12px;
        font-size: 0.74rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--aiv-text-subtle);
        border-bottom: 1px solid var(--aiv-border);
        background: var(--aiv-surface);
      }
      .inst-table td {
        padding: 9px 12px;
        border-bottom: 1px solid var(--aiv-border);
        vertical-align: middle;
      }
      .inst-table tr:last-child td {
        border-bottom: none;
      }
      .inst-table tbody tr:hover {
        background: var(--aiv-surface-alt);
      }
      .inst-table tbody tr.is-selected {
        background: var(--aiv-primary-soft);
      }
      .res-link {
        font-weight: 600;
        color: var(--aiv-text);
        text-decoration: none;
      }
      .res-link:hover {
        color: var(--aiv-primary);
      }
      .scope-cell {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.8rem;
      }
      .scope-pill {
        font-weight: 600;
        color: var(--aiv-text);
      }
      .proj-name {
        color: var(--aiv-text-muted);
      }
      .path-cell {
        font-size: 0.72rem;
        max-width: 340px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-top: 2px;
      }
      .row-actions {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
      }
    `,
  ],
})
export class InstallationsComponent implements OnInit {
  private readonly api = inject(AivoraApiService);

  readonly installations = signal<InstallationRecord[]>([]);
  readonly resourcesMap = signal<Map<string, ResourceRecord>>(new Map());
  readonly busy = signal(false);
  readonly feedback = signal('');

  readonly search = signal('');
  readonly groupBy = signal<'resource' | 'agent' | 'scope' | 'none'>('resource');
  readonly agentFilter = signal('');
  readonly statusFilter = signal('');
  readonly selectedIds = signal<Set<string>>(new Set());
  readonly lastBulkAction = signal<'verify' | 'update-version' | 'repair' | 'reinstall' | 'uninstall' | null>(null);
  readonly bulkResults = signal<
    { installationId: string; agentId: string; resourceDisplayName: string; status: 'success' | 'error'; message: string }[]
  >([]);

  readonly availableAgents = computed(() =>
    [...new Set(this.installations().map((i) => i.agentId))].sort()
  );

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const agent = this.agentFilter();
    const st = this.statusFilter();
    const resMap = this.resourcesMap();

    return this.installations().filter((inst) => {
      if (agent && inst.agentId !== agent) return false;
      if (st === 'outdated') {
        const latest = resMap.get(inst.resourceId)?.latestVersion;
        if (!latest || latest === inst.version) return false;
      } else if (st && inst.status !== st) {
        return false;
      }
      if (!q) return true;
      const hay = `${inst.resourceDisplayName} ${inst.agentId} ${this.agentName(inst.agentId)} ${inst.projectName ?? ''} ${inst.targetPath} ${inst.version}`.toLowerCase();
      return hay.includes(q);
    });
  });

  readonly groups = computed<InstallationGroup[]>(() => {
    const items = this.filtered();
    const mode = this.groupBy();
    const resMap = this.resourcesMap();

    if (mode === 'none') {
      return [{ key: 'all', label: 'Todas las instalaciones', items }];
    }

    const map = new Map<string, InstallationGroup>();
    for (const inst of items) {
      let key = '';
      let label = '';
      let resourceId: string | undefined;
      let latestVersion: string | undefined;

      if (mode === 'resource') {
        key = inst.resourceId;
        label = inst.resourceDisplayName;
        resourceId = inst.resourceId;
        latestVersion = resMap.get(inst.resourceId)?.latestVersion;
      } else if (mode === 'agent') {
        key = inst.agentId;
        label = this.agentName(inst.agentId);
      } else {
        key = inst.projectId ? `project:${inst.projectId}` : 'global';
        label = inst.projectName ? `Proyecto: ${inst.projectName}` : 'Alcance Global';
      }

      const existing = map.get(key);
      if (existing) {
        existing.items.push(inst);
      } else {
        map.set(key, { key, label, resourceId, latestVersion, items: [inst] });
      }
    }
    return [...map.values()];
  });

  readonly bulkSuccessCount = computed(
    () => this.bulkResults().filter((r) => r.status === 'success').length
  );
  readonly bulkErrorCount = computed(
    () => this.bulkResults().filter((r) => r.status === 'error').length
  );

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const [insts, resources] = await Promise.all([
      this.api.listInstallations(),
      this.api.listResources(),
    ]);
    this.installations.set(insts);
    this.resourcesMap.set(new Map(resources.map((r) => [r.id, r])));
  }

  latestVersionOf(resourceId: string): string | null {
    return this.resourcesMap().get(resourceId)?.latestVersion ?? null;
  }

  hasOutdated(grp: InstallationGroup): boolean {
    if (!grp.latestVersion) return false;
    return grp.items.some((i) => i.version !== grp.latestVersion);
  }

  isGroupSelected(grp: InstallationGroup): boolean {
    const sel = this.selectedIds();
    return grp.items.length > 0 && grp.items.every((i) => sel.has(i.id));
  }

  toggleGroup(grp: InstallationGroup): void {
    const next = new Set(this.selectedIds());
    const allSel = this.isGroupSelected(grp);
    for (const i of grp.items) {
      if (allSel) next.delete(i.id);
      else next.add(i.id);
    }
    this.selectedIds.set(next);
  }

  toggleOne(id: string): void {
    const next = new Set(this.selectedIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedIds.set(next);
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  async runBulk(action: 'verify' | 'update-version' | 'repair' | 'reinstall' | 'uninstall'): Promise<void> {
    const ids = [...this.selectedIds()];
    if (ids.length === 0) return;
    if (action === 'uninstall' && !confirm(`¿Desinstalar ${ids.length} instalación(es) seleccionada(s)?`)) {
      return;
    }
    this.busy.set(true);
    this.lastBulkAction.set(action);
    try {
      const res = await this.api.bulkInstallationAction({ installationIds: ids, action });
      this.bulkResults.set(res.results);
      this.clearSelection();
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }

  async retryOne(installationId: string): Promise<void> {
    const action = this.lastBulkAction();
    if (!action) return;
    this.busy.set(true);
    try {
      const res = await this.api.bulkInstallationAction({ installationIds: [installationId], action });
      this.bulkResults.set([
        ...this.bulkResults().filter((r) => r.installationId !== installationId),
        ...res.results,
      ]);
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }

  async updateGroupToLatest(grp: InstallationGroup): Promise<void> {
    if (!grp.latestVersion) return;
    const outdatedIds = grp.items.filter((i) => i.version !== grp.latestVersion).map((i) => i.id);
    if (outdatedIds.length === 0) return;
    this.busy.set(true);
    this.lastBulkAction.set('update-version');
    try {
      const res = await this.api.bulkInstallationAction({
        installationIds: outdatedIds,
        action: 'update-version',
        version: grp.latestVersion,
      });
      this.bulkResults.set(res.results);
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }

  async switchVersion(id: string, targetVersion: string): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.switchInstallationVersion(id, targetVersion);
      this.feedback.set(`Instalación actualizada a v${targetVersion} y verificada con SHA-256.`);
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }

  async verify(id: string): Promise<void> {
    const res = await this.api.verifyInstallation(id);
    const meta = this.statusMeta(res.installation.status);
    this.feedback.set(
      `Verificación completada (${meta.label}): ${res.missingFiles.length} faltante(s), ${res.modifiedFiles.length} modificado(s).`
    );
    await this.load();
  }

  async repair(id: string): Promise<void> {
    await this.api.repairInstallation(id);
    this.feedback.set('Instalación reparada y verificada con SHA-256.');
    await this.load();
  }

  async uninstall(id: string): Promise<void> {
    const res = await this.api.uninstallInstallation(id);
    this.feedback.set(
      `Desinstalado: ${res.removedFiles} archivo(s) eliminados, ${res.preservedModifiedFiles.length} archivo(s) modificados externamente preservados.`
    );
    await this.load();
  }

  agentName(id: string): string {
    return getAgentIdentity(id).name;
  }

  scopeLabel(scope: string): string {
    return getScopeLabel(scope);
  }

  typeLabel(type: string): string {
    return getResourceTypePresentation(type).label;
  }

  statusMeta(status: string) {
    return getInstallationStatusPresentation(status);
  }
}
