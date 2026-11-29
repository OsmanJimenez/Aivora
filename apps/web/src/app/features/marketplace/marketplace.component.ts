import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeTooltip } from '@osmanjimenez/atralume/tooltip';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import type { ResourceRecord, ResourceType } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-marketplace',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeTooltip,
    AtralumeEmptyState,
  ],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>{{ pageTitle() }}</h1>
          <p>
            Administra Skills, Arquetipos, Reglas y Conocimiento identificados por namespace estable ({{ filteredResources().length }} resultado/s).
          </p>
        </div>
        <div class="aiv-header-actions">
          @if (resources().length === 0 && api.organizations().length > 0) {
            <button type="button" atrButton appearance="outlined" size="small" [disabled]="loading()" (click)="loadExamples()">
              Cargar ejemplos sintéticos
            </button>
          }
          <a routerLink="/import" atrButton appearance="filled" size="small">
            <atr-icon name="plus" size="small" />
            <span>Importar / Crear</span>
          </a>
        </div>
      </div>

      <!-- Barra de herramientas unificada -->
      <div class="aiv-card toolbar-bar">
        <div class="aiv-row" style="gap: 6px;">
          @for (tab of typeTabs; track tab.value) {
            <button
              type="button"
              atrButton
              [appearance]="selectedType() === tab.value ? 'filled' : 'outlined'"
              size="small"
              (click)="setType(tab.value)"
            >
              {{ tab.label }}
            </button>
          }
        </div>

        <div class="aiv-row" style="gap: 8px;">
          <select class="aiv-select compact-select" [(ngModel)]="installFilter" (ngModelChange)="page.set(1)">
            <option value="all">Todos los estados</option>
            <option value="installed">Instalados</option>
            <option value="not-installed">En biblioteca</option>
            <option value="dirty">Con cambios locales</option>
          </select>

          <select class="aiv-select compact-select" [(ngModel)]="sortBy" (ngModelChange)="page.set(1)">
            <option value="updated">Más recientes</option>
            <option value="name">Nombre A–Z</option>
            <option value="type">Por tipo</option>
            <option value="installs">Más instalados</option>
          </select>

          <div class="view-toggle" role="group" aria-label="Modo de vista">
            <button
              type="button"
              atrIconButton
              size="small"
              [appearance]="viewMode() === 'list' ? 'filled' : 'standard'"
              atrTooltip="Vista de lista compacta (escalable)"
              tooltipId="tt-market-list"
              aria-label="Vista de lista compacta"
              (click)="setViewMode('list')"
            >
              <atr-icon name="list" size="small" />
            </button>
            <button
              type="button"
              atrIconButton
              size="small"
              [appearance]="viewMode() === 'cards' ? 'filled' : 'standard'"
              atrTooltip="Vista de tarjetas"
              tooltipId="tt-market-cards"
              aria-label="Vista de tarjetas"
              (click)="setViewMode('cards')"
            >
              <atr-icon name="grid" size="small" />
            </button>
          </div>
        </div>
      </div>

      @if (filteredResources().length === 0) {
        <div class="aiv-card">
          <atr-empty-state
            title="No hay recursos en esta vista"
            description="Importa un archivo ZIP, una carpeta local, crea un recurso en Markdown o carga los 7 ejemplos sintéticos."
          >
            <div class="aiv-row" style="justify-content: center; margin-top: 12px;">
              <a routerLink="/import" atrButton appearance="filled" size="small">Importar recurso</a>
              @if (api.organizations().length > 0) {
                <button type="button" atrButton appearance="outlined" size="small" (click)="loadExamples()">
                  Cargar 7 ejemplos sintéticos
                </button>
              } @else {
                <a routerLink="/organizations" atrButton appearance="outlined" size="small">Crear organización</a>
              }
            </div>
          </atr-empty-state>
        </div>
      } @else {
        @if (viewMode() === 'list') {
          <div class="aiv-card list-table">
            @for (res of pagedResources(); track res.id) {
              <a [routerLink]="['/resource', res.id]" class="list-row">
                <div class="list-main">
                  <div class="aiv-row" style="gap: 7px;">
                    <atr-badge [tone]="typeTone(res.type)" appearance="soft" size="small">
                      {{ typeLabel(res.type) }}
                    </atr-badge>
                    <strong class="list-title">{{ res.displayName }}</strong>
                    <span class="aiv-mono aiv-muted ns-pill">{{ res.namespace }}/{{ res.slug }}</span>
                    <atr-badge tone="neutral" appearance="outlined" size="small">v{{ res.latestVersion }}</atr-badge>
                  </div>
                  <p class="list-desc">{{ res.description || 'Sin descripción declarada.' }}</p>
                </div>

                <div class="list-meta">
                  @if (res.hasLocalChanges) {
                    <atr-badge tone="warning" appearance="soft" size="small">Cambios</atr-badge>
                  }
                  <atr-badge [tone]="res.installationCount > 0 ? 'success' : 'neutral'" appearance="soft" size="small">
                    {{ res.installationCount > 0 ? res.installationCount + ' inst.' : 'Biblioteca' }}
                  </atr-badge>
                  <span class="aiv-muted" style="font-size: 0.76rem;">
                    {{ res.syncPolicy === 'local-only' ? 'Local' : 'Sync' }}
                  </span>
                </div>
              </a>
            }
          </div>
        } @else {
          <div class="aiv-grid-3">
            @for (res of pagedResources(); track res.id) {
              <article class="aiv-card resource-card">
                <div class="aiv-between">
                  <div class="aiv-row" style="gap: 6px;">
                    <atr-badge [tone]="typeTone(res.type)" appearance="soft" size="small">
                      {{ typeLabel(res.type) }}
                    </atr-badge>
                    <atr-badge tone="neutral" appearance="outlined" size="small">v{{ res.latestVersion }}</atr-badge>
                  </div>
                  <atr-badge
                    [tone]="res.installationCount > 0 ? 'success' : 'neutral'"
                    appearance="soft"
                    size="small"
                  >
                    {{ res.installationCount > 0 ? res.installationCount + ' inst.' : 'Biblioteca' }}
                  </atr-badge>
                </div>

                <div class="res-body">
                  <h3 class="res-title">{{ res.displayName }}</h3>
                  <div class="aiv-mono aiv-muted" style="font-size: 0.76rem;">{{ res.namespace }}/{{ res.slug }}</div>
                  <p class="res-desc">{{ res.description || 'Sin descripción declarada.' }}</p>
                </div>

                <div class="aiv-between res-footer">
                  <span class="aiv-muted" style="font-size: 0.76rem;">
                    {{ res.syncPolicy === 'local-only' ? 'Local-only' : 'Sync autorizado' }} · {{ res.license }}
                  </span>
                  <a [routerLink]="['/resource', res.id]" atrButton appearance="filled" size="small">
                    {{ res.installationCount > 0 ? 'Administrar' : 'Consultar' }}
                  </a>
                </div>
              </article>
            }
          </div>
        }

        <!-- Paginación escalable -->
        @if (totalPages() > 1) {
          <div class="aiv-between pagination-bar">
            <span class="aiv-muted" style="font-size: 0.82rem;">
              Mostrando {{ (page() - 1) * pageSize + 1 }}–{{ Math.min(page() * pageSize, filteredResources().length) }} de {{ filteredResources().length }}
            </span>
            <div class="aiv-row">
              <button type="button" atrButton appearance="outlined" size="small" [disabled]="page() <= 1" (click)="page.set(page() - 1)">
                Anterior
              </button>
              <span class="aiv-muted" style="font-size: 0.82rem;">Página {{ page() }} / {{ totalPages() }}</span>
              <button type="button" atrButton appearance="outlined" size="small" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)">
                Siguiente
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .toolbar-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 12px 16px;
      }
      .compact-select {
        width: auto;
        height: 32px;
        padding: 0 10px;
        font-size: 0.82rem;
      }
      .view-toggle {
        display: inline-flex;
        gap: 3px;
        padding-left: 6px;
        border-left: 1px solid var(--aiv-border);
      }
      .list-table {
        padding: 4px 0;
        display: flex;
        flex-direction: column;
      }
      .list-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 11px 16px;
        text-decoration: none;
        color: inherit;
        border-bottom: 1px solid var(--aiv-border);
        transition: background var(--aiv-motion-fast) var(--aiv-ease-standard);
      }
      .list-row:last-child {
        border-bottom: none;
      }
      .list-row:hover {
        background: var(--aiv-hover);
      }
      .list-main {
        flex: 1;
        min-width: 0;
      }
      .list-title {
        font-size: 0.92rem;
      }
      .ns-pill {
        font-size: 0.74rem;
      }
      .list-desc {
        margin: 3px 0 0;
        font-size: 0.82rem;
        color: var(--aiv-text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .list-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .resource-card {
        display: flex;
        flex-direction: column;
        gap: 10px;
        transition: border-color var(--aiv-motion-fast) var(--aiv-ease-standard),
          transform var(--aiv-motion-fast) var(--aiv-ease-standard);
      }
      .resource-card:hover {
        border-color: var(--aiv-primary);
      }
      .res-body {
        flex: 1;
      }
      .res-title {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
      }
      .res-desc {
        margin: 6px 0 0;
        font-size: 0.85rem;
        color: var(--aiv-text-muted);
        line-height: 1.45;
      }
      .res-footer {
        padding-top: 10px;
        border-top: 1px solid var(--aiv-border);
      }
      .pagination-bar {
        padding-top: 4px;
      }
    `,
  ],
})
export class MarketplaceComponent {
  readonly Math = Math;
  readonly api = inject(AivoraApiService);
  private readonly route = inject(ActivatedRoute);

  readonly resources = signal<ResourceRecord[]>([]);
  readonly loading = signal(false);
  readonly selectedType = signal<ResourceType | 'all'>('all');
  readonly viewMode = signal<'list' | 'cards'>(
    (localStorage.getItem('aivora_market_view') as 'list' | 'cards' | null) ?? 'list'
  );
  readonly page = signal(1);
  readonly pageSize = 24;

  installFilter = 'all';
  sortBy: 'updated' | 'name' | 'type' | 'installs' = 'updated';

  readonly typeTabs: { value: ResourceType | 'all'; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'skill', label: 'Skills' },
    { value: 'archetype', label: 'Arquetipos' },
    { value: 'rule', label: 'Reglas' },
    { value: 'knowledge', label: 'Conocimiento' },
  ];

  readonly pageTitle = computed(() => {
    const map: Record<string, string> = {
      all: 'Marketplace Privado',
      skill: 'Skills (Agent Skills)',
      archetype: 'Arquetipos Profesionales',
      rule: 'Reglas y Políticas',
      knowledge: 'Biblioteca de Conocimiento',
    };
    return map[this.selectedType()] ?? 'Marketplace Privado';
  });

  readonly filteredResources = computed(() => {
    const q = this.api.globalSearch().trim().toLowerCase();
    const list = this.resources().filter((r) => {
      if (this.selectedType() !== 'all' && r.type !== this.selectedType()) return false;
      if (this.installFilter === 'installed' && r.installationCount === 0) return false;
      if (this.installFilter === 'not-installed' && r.installationCount > 0) return false;
      if (this.installFilter === 'dirty' && !r.hasLocalChanges) return false;
      if (q) {
        const hay = `${r.displayName} ${r.namespace} ${r.slug} ${r.description} ${r.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (this.sortBy === 'name') return a.displayName.localeCompare(b.displayName);
      if (this.sortBy === 'type') return a.type.localeCompare(b.type);
      if (this.sortBy === 'installs') return b.installationCount - a.installationCount;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredResources().length / this.pageSize))
  );

  readonly pagedResources = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredResources().slice(start, start + this.pageSize);
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const t = params.get('type') as ResourceType | null;
      this.selectedType.set(t ?? 'all');
      this.page.set(1);
    });

    effect(() => {
      const orgId = this.api.activeOrgId();
      void this.load(orgId ?? undefined);
    });
  }

  setType(t: ResourceType | 'all'): void {
    this.selectedType.set(t);
    this.page.set(1);
  }

  setViewMode(m: 'list' | 'cards'): void {
    this.viewMode.set(m);
    localStorage.setItem('aivora_market_view', m);
  }

  async load(organizationId?: string): Promise<void> {
    this.loading.set(true);
    try {
      this.resources.set(await this.api.listResources({ organizationId }));
    } finally {
      this.loading.set(false);
    }
  }

  async loadExamples(): Promise<void> {
    const orgId = this.api.activeOrgId() ?? this.api.organizations()[0]?.id;
    if (!orgId) return;
    this.loading.set(true);
    try {
      await this.api.loadSyntheticExamples(orgId);
      await this.load(orgId);
    } finally {
      this.loading.set(false);
    }
  }

  typeLabel(type: ResourceType): string {
    return { skill: 'Skill', archetype: 'Arquetipo', rule: 'Regla', knowledge: 'Conocimiento' }[type];
  }

  typeTone(type: ResourceType): 'primary' | 'info' | 'warning' | 'success' {
    return { skill: 'primary', archetype: 'info', rule: 'warning', knowledge: 'success' }[type] as
      | 'primary'
      | 'info'
      | 'warning'
      | 'success';
  }
}
