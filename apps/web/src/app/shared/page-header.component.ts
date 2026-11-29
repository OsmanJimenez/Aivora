import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';

export interface BreadcrumbLink {
  label: string;
  route?: string | string[];
}

@Component({
  selector: 'aiv-page-header',
  standalone: true,
  imports: [RouterLink, AtralumeIcon],
  template: `
    <header class="aiv-ph">
      <div class="aiv-ph__main">
        @if (breadcrumbs().length > 0) {
          <nav class="aiv-ph__crumbs" aria-label="Ruta de navegación">
            @for (crumb of breadcrumbs(); track crumb.label; let last = $last) {
              @if (crumb.route && !last) {
                <a [routerLink]="crumb.route" class="aiv-ph__crumb-link">{{ crumb.label }}</a>
                <atr-icon name="chevron-right" size="small" class="aiv-ph__crumb-sep" />
              } @else {
                <span class="aiv-ph__crumb-current">{{ crumb.label }}</span>
              }
            }
          </nav>
        }
        <div class="aiv-ph__title-row">
          <h1 class="aiv-ph__title">{{ title() }}</h1>
          <ng-content select="[aivTitleMeta]" />
        </div>
        @if (subtitle()) {
          <p class="aiv-ph__subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="aiv-ph__actions">
        <ng-content />
      </div>
    </header>
  `,
  styles: [
    `
      .aiv-ph {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
        padding-bottom: 4px;
      }
      .aiv-ph__main {
        min-width: 0;
        flex: 1 1 320px;
      }
      .aiv-ph__crumbs {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-bottom: 6px;
        font-size: 0.78rem;
        color: var(--aiv-text-muted);
      }
      .aiv-ph__crumb-link {
        color: var(--aiv-text-muted);
        text-decoration: none;
        transition: color var(--aiv-motion-fast) var(--aiv-ease-standard);
      }
      .aiv-ph__crumb-link:hover {
        color: var(--aiv-primary);
      }
      .aiv-ph__crumb-sep {
        opacity: 0.55;
      }
      .aiv-ph__crumb-current {
        color: var(--aiv-text);
        font-weight: 500;
      }
      .aiv-ph__title-row {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .aiv-ph__title {
        margin: 0;
        font-size: 1.38rem;
        font-weight: 700;
        letter-spacing: -0.025em;
        line-height: 1.25;
        color: var(--aiv-text);
      }
      .aiv-ph__subtitle {
        margin: 4px 0 0;
        color: var(--aiv-text-muted);
        font-size: 0.88rem;
        line-height: 1.45;
        max-width: 72ch;
      }
      .aiv-ph__actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        flex-shrink: 0;
      }
    `,
  ],
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly breadcrumbs = input<BreadcrumbLink[]>([]);
}
