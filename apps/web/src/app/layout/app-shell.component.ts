import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeTooltip } from '@osmanjimenez/atralume/tooltip';
import { AivoraApiService } from '../core/aivora-api.service';
import { getSyncPolicyPresentation } from '../core/presentation/labels';

interface NavGroup {
  label: string;
  items: { label: string; route: string; icon: string }[];
}

@Component({
  selector: 'aivora-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeIcon,
    AtralumeTooltip,
  ],
  template: `
    <div class="shell" [class.collapsed]="sidebarCollapsed()">
      <aside class="sidebar" aria-label="Navegación principal">
        <div class="brand-bar">
          <a routerLink="/health" class="brand-link">
            <img src="favicon.svg" alt="Aivora" class="brand-logo" />
            @if (!sidebarCollapsed()) {
              <span class="brand-name">Aivora</span>
            }
          </a>
          <button
            atrIconButton
            type="button"
            appearance="standard"
            size="small"
            [attr.aria-label]="sidebarCollapsed() ? 'Expandir panel lateral' : 'Colapsar panel lateral'"
            (click)="sidebarCollapsed.set(!sidebarCollapsed())"
          >
            <atr-icon name="sidebar" size="small" />
          </button>
        </div>

        @if (!sidebarCollapsed()) {
          <div class="org-switcher-wrap">
            <button
              type="button"
              class="org-trigger"
              [attr.aria-expanded]="orgMenuOpen()"
              aria-haspopup="listbox"
              (click)="orgMenuOpen.set(!orgMenuOpen())"
            >
              <span class="org-trigger__icon">
                <atr-icon name="building" size="small" />
              </span>
              <span class="org-trigger__text">
                <strong>{{ activeOrgLabel() }}</strong>
                <small>{{ activeOrgSub() }}</small>
              </span>
              <atr-icon name="chevron-down" size="small" class="org-trigger__chev" />
            </button>

            @if (orgMenuOpen()) {
              <div class="org-popover" role="listbox" aria-label="Seleccionar organización">
                @if (api.organizations().length > 3) {
                  <input
                    type="search"
                    class="aiv-input org-pop-search"
                    placeholder="Buscar organización..."
                    [ngModel]="orgSearch()"
                    (ngModelChange)="orgSearch.set($event)"
                  />
                }
                <button
                  type="button"
                  class="org-pop-item"
                  [class.is-active]="!api.activeOrgId()"
                  (click)="pickOrg(null)"
                >
                  <span>Todas las organizaciones</span>
                  @if (!api.activeOrgId()) {
                    <atr-icon name="check" size="small" />
                  }
                </button>
                @for (org of filteredOrgs(); track org.id) {
                  <button
                    type="button"
                    class="org-pop-item"
                    [class.is-active]="api.activeOrgId() === org.id"
                    (click)="pickOrg(org.id)"
                  >
                    <span class="org-pop-item__col">
                      <strong>{{ org.name }}</strong>
                      <small>{{ syncLabel(org.syncPolicy) }}</small>
                    </span>
                    @if (api.activeOrgId() === org.id) {
                      <atr-icon name="check" size="small" />
                    }
                  </button>
                }
                <div class="org-pop-sep"></div>
                <a
                  routerLink="/organizations"
                  class="org-pop-action"
                  (click)="orgMenuOpen.set(false)"
                >
                  <atr-icon name="settings" size="small" />
                  <span>Administrar organizaciones</span>
                </a>
              </div>
            }
          </div>
        }

        <nav class="nav-scroll" aria-label="Secciones de Aivora">
          @for (group of navGroups; track group.label) {
            <div class="nav-group">
              @if (!sidebarCollapsed()) {
                <div class="nav-group-label">{{ group.label }}</div>
              }
              @for (item of group.items; track item.route) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="active"
                  class="nav-item"
                  [title]="item.label"
                >
                  <atr-icon [name]="item.icon" size="small" />
                  @if (!sidebarCollapsed()) {
                    <span>{{ item.label }}</span>
                  }
                </a>
              }
            </div>
          }
        </nav>

        <div class="sidebar-footer">
          <a routerLink="/sync" routerLinkActive="active" class="nav-item" title="Sincronización">
            <atr-icon name="refresh" size="small" />
            @if (!sidebarCollapsed()) {
              <span>Sincronización</span>
              @if ((api.syncStatus()?.pendingOutboxCount ?? 0) > 0) {
                <span class="nav-badge">{{ api.syncStatus()?.pendingOutboxCount }}</span>
              }
            }
          </a>
          <a routerLink="/logs" routerLinkActive="active" class="nav-item" title="Centro de logs">
            <atr-icon name="activity" size="small" />
            @if (!sidebarCollapsed()) {
              <span>Centro de logs</span>
            }
          </a>
          <a routerLink="/docs" routerLinkActive="active" class="nav-item" title="Documentación y CDK">
            <atr-icon name="file-code" size="small" />
            @if (!sidebarCollapsed()) {
              <span>Documentación y CDK</span>
            }
          </a>
          <a routerLink="/settings" routerLinkActive="active" class="nav-item" title="Configuración">
            <atr-icon name="settings" size="small" />
            @if (!sidebarCollapsed()) {
              <span>Configuración</span>
            }
          </a>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <span class="mode-dot" [class.is-online]="api.localRuntimeOnline()">
              <span class="dot"></span>
              <span>{{ api.localRuntimeOnline() ? 'Local-First :4316' : 'Modo Web' }}</span>
            </span>

            <div class="search-wrap">
              <atr-icon name="search" size="small" class="search-icon" />
              <input
                type="search"
                class="topbar-search"
                placeholder="Buscar skills, arquetipos, reglas..."
                [ngModel]="api.globalSearch()"
                (ngModelChange)="onGlobalSearch($event)"
              />
            </div>
          </div>

          <div class="topbar-right">
            <a routerLink="/import" atrButton appearance="filled" size="small">
              <atr-icon name="plus" size="small" />
              <span>Importar</span>
            </a>

            <!-- Control visual de Sincronización estilo Trazena -->
            <button
              atrButton
              type="button"
              size="small"
              appearance="outlined"
              [loading]="api.syncRunning()"
              (click)="triggerQuickSync()"
              title="Subir y bajar cambios sincronizados"
            >
              <atr-icon name="refresh" size="small" />
              <span>
                Sincronizar@if ((api.syncStatus()?.pendingOutboxCount ?? 0) > 0) { ({{ api.syncStatus()?.pendingOutboxCount }}) }
              </span>
            </button>

            <button
              atrIconButton
              type="button"
              appearance="standard"
              size="small"
              [atrTooltip]="api.effectiveTheme() === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
              tooltipId="tt-shell-theme"
              aria-label="Cambiar tema"
              (click)="api.toggleTheme()"
            >
              <atr-icon [name]="api.effectiveTheme() === 'dark' ? 'sun' : 'moon'" size="small" />
            </button>

            @if (api.authSession().user; as u) {
              <span class="user-badge" [title]="u.email">
                {{ u.name }}
              </span>
              <button
                atrIconButton
                type="button"
                appearance="standard"
                size="small"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                (click)="logout()"
              >
                <atr-icon name="logout" size="small" />
              </button>
            } @else {
              <a routerLink="/login" atrButton appearance="text" size="small">
                <atr-icon name="user" size="small" />
                <span>Iniciar sesión</span>
              </a>
            }
          </div>
        </header>

        @if (syncToast()) {
          <div class="sync-toast" role="status">
            <span>{{ syncToast() }}</span>
            <button type="button" class="toast-close" (click)="syncToast.set(null)">×</button>
          </div>
        }

        @if (api.isLocalOrigin && !api.localRuntimeOnline()) {
          <div class="offline-strip">
            El backend local en <code>http://localhost:4316</code> no responde. Ejecuta
            <code>npm start</code> para habilitar importación ZIP, instalaciones y SQLite local.
          </div>
        }

        <main class="content-scroll">
          <div class="content-body">
            <router-outlet />
          </div>
          <footer class="app-footer">
            <span>
              © {{ currentYear }} Aivora · Desarrollado por
              <a href="https://osmanjimenez.dev" target="_blank" rel="noopener noreferrer">
                Osman Jimenez
              </a>
            </span>
          </footer>
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .shell {
        display: grid;
        grid-template-columns: var(--aiv-sidebar-w) 1fr;
        height: 100dvh;
        overflow: hidden;
        background: var(--aiv-bg);
        transition: grid-template-columns var(--aiv-motion-moderate) var(--aiv-ease-standard);
      }
      .shell.collapsed {
        grid-template-columns: 60px 1fr;
      }
      .sidebar {
        background: var(--aiv-bg-sidebar);
        border-right: 1px solid var(--aiv-border);
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .brand-bar {
        height: var(--aiv-topbar-h);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 10px 0 12px;
        border-bottom: 1px solid var(--aiv-border);
        flex-shrink: 0;
      }
      .brand-link {
        display: flex;
        align-items: center;
        gap: 8px;
        text-decoration: none;
        color: var(--aiv-text);
      }
      .brand-logo {
        width: 24px;
        height: 24px;
        border-radius: 6px;
      }
      .brand-name {
        font-weight: 700;
        font-size: 0.96rem;
        letter-spacing: -0.02em;
      }
      .org-switcher-wrap {
        position: relative;
        padding: 8px 10px;
        border-bottom: 1px solid var(--aiv-border);
      }
      .org-trigger {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 8px;
        border: 1px solid var(--aiv-border);
        background: var(--aiv-surface);
        color: var(--aiv-text);
        cursor: pointer;
        text-align: left;
        transition: border-color var(--aiv-motion-fast) var(--aiv-ease-standard),
          background var(--aiv-motion-fast) var(--aiv-ease-standard);
      }
      .org-trigger:hover {
        border-color: var(--aiv-border-strong);
        background: var(--aiv-hover);
      }
      .org-trigger__icon {
        width: 24px;
        height: 24px;
        border-radius: 6px;
        background: var(--aiv-primary-soft);
        color: var(--aiv-primary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .org-trigger__text {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.2;
      }
      .org-trigger__text strong {
        font-size: 0.82rem;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .org-trigger__text small {
        font-size: 0.7rem;
        color: var(--aiv-text-muted);
      }
      .org-trigger__chev {
        color: var(--aiv-text-subtle);
        flex-shrink: 0;
      }
      .org-popover {
        position: absolute;
        left: 10px;
        right: 10px;
        top: calc(100% - 2px);
        z-index: 1200;
        background: var(--aiv-surface);
        border: 1px solid var(--aiv-border-strong);
        border-radius: 10px;
        box-shadow: var(--aiv-shadow-md);
        padding: 6px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .org-pop-search {
        height: 30px;
        font-size: 0.78rem;
        margin-bottom: 4px;
      }
      .org-pop-item,
      .org-pop-action {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 8px;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: var(--aiv-text);
        font: inherit;
        font-size: 0.81rem;
        cursor: pointer;
        text-decoration: none;
        text-align: left;
      }
      .org-pop-action {
        justify-content: flex-start;
        color: var(--aiv-text-muted);
      }
      .org-pop-item:hover,
      .org-pop-action:hover {
        background: var(--aiv-hover);
        color: var(--aiv-text);
      }
      .org-pop-item.is-active {
        background: var(--aiv-primary-soft);
        color: var(--aiv-primary);
      }
      .org-pop-item__col {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .org-pop-item__col strong {
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .org-pop-item__col small {
        font-size: 0.7rem;
        color: var(--aiv-text-muted);
      }
      .org-pop-sep {
        height: 1px;
        background: var(--aiv-border);
        margin: 4px 0;
      }
      .nav-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 8px 8px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .nav-group {
        display: flex;
        flex-direction: column;
        gap: 1px;
      }
      .nav-group-label {
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--aiv-text-subtle);
        padding: 4px 8px 3px;
      }
      .nav-item {
        display: flex;
        align-items: center;
        gap: 9px;
        height: 32px;
        padding: 0 9px;
        border-radius: var(--aiv-radius-sm);
        color: var(--aiv-text-muted);
        text-decoration: none;
        font-size: 0.84rem;
        font-weight: 500;
        transition: background 0.12s ease, color 0.12s ease;
        white-space: nowrap;
        overflow: hidden;
      }
      .nav-item:hover {
        background: var(--aiv-hover);
        color: var(--aiv-text);
      }
      .nav-item.active {
        background: var(--aiv-primary-soft);
        color: var(--aiv-primary);
        font-weight: 600;
      }
      .nav-badge {
        margin-left: auto;
        background: var(--aiv-primary);
        color: #fff;
        font-size: 0.7rem;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 999px;
      }
      .sidebar-footer {
        padding: 6px 8px 8px;
        border-top: 1px solid var(--aiv-border);
        display: flex;
        flex-direction: column;
        gap: 1px;
      }
      .main-area {
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
      }
      .topbar {
        height: var(--aiv-topbar-h);
        background: var(--aiv-surface);
        border-bottom: 1px solid var(--aiv-border);
        padding: 0 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-shrink: 0;
      }
      .topbar-left {
        display: flex;
        align-items: center;
        gap: 14px;
        flex: 1;
        min-width: 0;
      }
      .mode-dot {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.76rem;
        font-weight: 600;
        color: var(--aiv-text-muted);
        white-space: nowrap;
      }
      .mode-dot .dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--aiv-warning);
      }
      .mode-dot.is-online .dot {
        background: var(--aiv-success);
      }
      .search-wrap {
        position: relative;
        flex: 1;
        max-width: 340px;
        display: flex;
        align-items: center;
      }
      .search-icon {
        position: absolute;
        left: 9px;
        color: var(--aiv-text-subtle);
        pointer-events: none;
      }
      .topbar-search {
        width: 100%;
        height: 32px;
        padding: 0 10px 0 30px;
        border-radius: var(--aiv-radius-sm);
        border: 1px solid var(--aiv-border);
        background: var(--aiv-surface-alt);
        color: var(--aiv-text);
        font-size: 0.83rem;
        outline: none;
      }
      .topbar-search:focus {
        border-color: var(--aiv-primary);
        background: var(--aiv-bg);
      }
      .topbar-right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .user-badge {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--aiv-text);
        padding: 4px 9px;
        border-radius: var(--aiv-radius-sm);
        background: var(--aiv-surface-alt);
        border: 1px solid var(--aiv-border);
        max-width: 140px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .sync-toast {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 7px 18px;
        background: var(--aiv-primary-soft);
        border-bottom: 1px solid var(--aiv-border);
        font-size: 0.82rem;
        color: var(--aiv-text);
      }
      .toast-close {
        background: transparent;
        border: none;
        color: inherit;
        font-size: 1rem;
        cursor: pointer;
      }
      .offline-strip {
        background: rgba(217, 119, 6, 0.12);
        color: var(--aiv-warning);
        padding: 7px 18px;
        font-size: 0.82rem;
        border-bottom: 1px solid rgba(217, 119, 6, 0.25);
      }
      .content-scroll {
        flex: 1;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
      }
      .content-body {
        flex: 1 0 auto;
      }
      .app-footer {
        flex-shrink: 0;
        border-top: 1px solid var(--aiv-border);
        padding: 12px 20px;
        text-align: center;
        font-size: 0.78rem;
        color: var(--aiv-text-subtle);
      }
      .app-footer a {
        color: var(--aiv-text-muted);
        font-weight: 600;
        text-decoration: none;
      }
      .app-footer a:hover {
        color: var(--aiv-primary);
        text-decoration: underline;
      }
    `,
  ],
})
export class AppShellComponent {
  readonly api = inject(AivoraApiService);
  private readonly router = inject(Router);
  readonly currentYear = new Date().getFullYear();
  readonly sidebarCollapsed = signal(false);
  readonly syncToast = signal<string | null>(null);
  readonly orgMenuOpen = signal(false);
  readonly orgSearch = signal('');

  readonly activeOrg = computed(() =>
    this.api.organizations().find((o) => o.id === this.api.activeOrgId()) ?? null
  );
  readonly activeOrgLabel = computed(() => this.activeOrg()?.name ?? 'Todas las orgs');
  readonly activeOrgSub = computed(() => {
    const o = this.activeOrg();
    return o ? getSyncPolicyPresentation(o.syncPolicy).label : 'Vista global local';
  });
  readonly filteredOrgs = computed(() => {
    const q = this.orgSearch().trim().toLowerCase();
    return this.api.organizations().filter((o) => !q || o.name.toLowerCase().includes(q));
  });

  pickOrg(id: string | null): void {
    this.api.selectOrganization(id);
    this.orgMenuOpen.set(false);
    this.orgSearch.set('');
  }

  syncLabel(policy: string): string {
    return getSyncPolicyPresentation(policy).label;
  }

  readonly navGroups: NavGroup[] = [
    {
      label: 'General',
      items: [
        { label: 'Health Center', route: '/health', icon: 'activity' },
        { label: 'Marketplace', route: '/marketplace', icon: 'store' },
      ],
    },
    {
      label: 'Mis recursos',
      items: [
        { label: 'Skills', route: '/resources/skill', icon: 'zap' },
        { label: 'Arquetipos', route: '/resources/archetype', icon: 'users' },
        { label: 'Reglas', route: '/resources/rule', icon: 'shield' },
        { label: 'Conocimiento', route: '/resources/knowledge', icon: 'book' },
      ],
    },
    {
      label: 'Entornos',
      items: [
        { label: 'Organizaciones', route: '/organizations', icon: 'building' },
        { label: 'Proyectos', route: '/projects', icon: 'folder' },
        { label: 'Agentes', route: '/agents', icon: 'bot' },
        { label: 'MCP Manager', route: '/mcp', icon: 'plug' },
        { label: 'Instalaciones', route: '/installations', icon: 'download' },
      ],
    },
    {
      label: 'Desarrollo',
      items: [{ label: 'Cambios locales', route: '/changes', icon: 'git-compare' }],
    },
    {
      label: 'Productividad',
      items: [
        { label: 'Composer', route: '/composer', icon: 'sparkles' },
        { label: 'Plantillas e Historial', route: '/history', icon: 'history' },
      ],
    },
  ];

  onGlobalSearch(value: string): void {
    this.api.globalSearch.set(value);
    if (
      value.trim() &&
      !this.router.url.startsWith('/marketplace') &&
      !this.router.url.startsWith('/resources/')
    ) {
      void this.router.navigate(['/marketplace']);
    }
  }

  async triggerQuickSync(): Promise<void> {
    if (!this.api.syncStatus()?.authenticated) {
      await this.router.navigate(['/sync']);
      return;
    }
    try {
      const res = await this.api.runSync('both');
      this.syncToast.set(
        `Sincronización completada: ↑ ${res.pushed} subidos · ↓ ${res.pulledResources} descargados.`
      );
    } catch (err) {
      this.syncToast.set((err as Error).message);
    }
  }

  async logout(): Promise<void> {
    await this.api.logoutCloud();
    this.syncToast.set('Sesión cerrada. Aivora continúa en modo local.');
  }
}
