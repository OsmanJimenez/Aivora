import { Component, inject, OnInit, signal } from '@angular/core';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeCopyButton } from '@osmanjimenez/atralume/copy-button';
import type { CompositionHistoryEntry, CompositionTemplate } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-history',
  standalone: true,
  imports: [AtralumeBadge, AtralumeCopyButton],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>Plantillas e Historial de Composiciones</h1>
          <p>Reutiliza plantillas estructuradas y audita los prompts compilados.</p>
        </div>
      </div>

      <section class="aiv-card">
        <h3 style="margin-top: 0;">Plantillas guardadas ({{ templates().length }})</h3>
        @if (templates().length === 0) {
          <p class="aiv-muted">Aún no has guardado plantillas desde el Composer.</p>
        } @else {
          <div class="aiv-grid-3">
            @for (t of templates(); track t.id) {
              <div class="aiv-card" style="background: var(--aiv-surface-alt);">
                <strong>{{ t.name }}</strong>
                <p class="aiv-muted" style="font-size: 0.85rem;">{{ t.description }}</p>
              </div>
            }
          </div>
        }
      </section>

      <section class="aiv-card">
        <h3 style="margin-top: 0;">Historial reciente ({{ history().length }})</h3>
        @for (h of history(); track h.id) {
          <div style="padding: 12px 0; border-bottom: 1px solid var(--aiv-border);">
            <div class="aiv-between">
              <div class="aiv-row">
                <strong>{{ h.title }}</strong>
                <atr-badge tone="info" appearance="soft" size="small">{{ h.agentId }}</atr-badge>
                <atr-badge tone="neutral" appearance="outlined" size="small">{{ h.mode }}</atr-badge>
                <span class="aiv-muted" style="font-size: 0.8rem;">~{{ h.estimatedTokens }} tokens</span>
              </div>
              <button type="button" atrCopyButton [text]="h.compiledPrompt" size="small">Copiar</button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class HistoryComponent implements OnInit {
  private readonly api = inject(AivoraApiService);
  readonly templates = signal<CompositionTemplate[]>([]);
  readonly history = signal<CompositionHistoryEntry[]>([]);

  ngOnInit(): void {
    void Promise.all([this.api.listTemplates(), this.api.listCompositionHistory()]).then(
      ([t, h]) => {
        this.templates.set(t);
        this.history.set(h);
      }
    );
  }
}
