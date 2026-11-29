import { Component, input, output } from '@angular/core';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';

export type BannerTone = 'info' | 'success' | 'warning' | 'error';

@Component({
  selector: 'aiv-banner',
  standalone: true,
  imports: [AtralumeIcon, AtralumeIconButton],
  template: `
    <div class="aiv-bnr" [class]="'aiv-bnr--' + tone()" [attr.role]="tone() === 'error' ? 'alert' : 'status'">
      <atr-icon
        [name]="tone() === 'success' ? 'check-circle' : tone() === 'info' ? 'info' : 'alert-triangle'"
        size="small"
        class="aiv-bnr__icon"
      />
      <div class="aiv-bnr__body">
        @if (title()) {
          <strong class="aiv-bnr__title">{{ title() }}</strong>
        }
        <div class="aiv-bnr__content"><ng-content /></div>
      </div>
      @if (dismissible()) {
        <button
          type="button"
          atrIconButton
          appearance="standard"
          size="small"
          aria-label="Cerrar mensaje"
          (click)="dismissed.emit()"
        >
          <atr-icon name="x" size="small" />
        </button>
      }
    </div>
  `,
  styles: [
    `
      .aiv-bnr {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 10px 14px;
        border-radius: var(--aiv-radius);
        border: 1px solid var(--aiv-border);
        font-size: 0.85rem;
        line-height: 1.45;
      }
      .aiv-bnr__icon {
        margin-top: 2px;
        flex-shrink: 0;
      }
      .aiv-bnr__body {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .aiv-bnr__title {
        font-weight: 600;
      }
      .aiv-bnr--info {
        background: var(--aiv-primary-soft);
        border-color: rgba(67, 56, 202, 0.22);
        color: var(--aiv-text);
      }
      .aiv-bnr--info .aiv-bnr__icon {
        color: var(--aiv-primary);
      }
      .aiv-bnr--success {
        background: rgba(5, 150, 105, 0.09);
        border-color: rgba(5, 150, 105, 0.28);
        color: var(--aiv-text);
      }
      .aiv-bnr--success .aiv-bnr__icon {
        color: var(--aiv-success);
      }
      .aiv-bnr--warning {
        background: rgba(217, 119, 6, 0.1);
        border-color: rgba(217, 119, 6, 0.3);
        color: var(--aiv-text);
      }
      .aiv-bnr--warning .aiv-bnr__icon {
        color: var(--aiv-warning);
      }
      .aiv-bnr--error {
        background: rgba(220, 38, 38, 0.09);
        border-color: rgba(220, 38, 38, 0.3);
        color: var(--aiv-text);
      }
      .aiv-bnr--error .aiv-bnr__icon {
        color: var(--aiv-danger);
      }
    `,
  ],
})
export class BannerComponent {
  readonly tone = input<BannerTone>('info');
  readonly title = input<string>('');
  readonly dismissible = input<boolean>(false);
  readonly dismissed = output<void>();
}
