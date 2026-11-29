import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeCopyButton } from '@osmanjimenez/atralume/copy-button';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import type { DiffReport, WorkingCopyRecord } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-local-changes',
  standalone: true,
  imports: [RouterLink, FormsModule, AtralumeButton, AtralumeBadge, AtralumeCopyButton, AtralumeEmptyState],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>Cambios Locales y Publicación</h1>
          <p>
            Edita copias de desarrollo con tu editor o agente de IA, inspecciona diferencias SHA-256 y publica nuevas versiones inmutables SemVer.
          </p>
        </div>
        <button type="button" atrButton appearance="outlined" size="small" (click)="load()">
          Actualizar lista
        </button>
      </div>

      @if (message()) {
        <div class="aiv-banner-info">{{ message() }}</div>
      }
      @if (errorMsg()) {
        <div class="aiv-banner-error">{{ errorMsg() }}</div>
      }

      @if (workingCopies().length === 0) {
        <div class="aiv-card">
          <atr-empty-state
            title="No hay copias de desarrollo abiertas"
            description="Abre cualquier recurso en el Marketplace y pulsa 'Abrir para desarrollo' para crear un directorio local editable."
          >
            <a routerLink="/marketplace" atrButton appearance="filled" size="small" style="margin-top: 12px;">
              Ir al Marketplace
            </a>
          </atr-empty-state>
        </div>
      } @else {
        <div style="display: flex; flex-direction: column; gap: 14px;">
          @for (wc of workingCopies(); track wc.id) {
            <article class="aiv-card">
              <div class="aiv-between">
                <div>
                  <div class="aiv-row">
                    <strong>{{ wc.resourceDisplayName }}</strong>
                    <atr-badge tone="neutral" appearance="outlined" size="small">Base v{{ wc.baseVersion }}</atr-badge>
                    <atr-badge [tone]="wc.status === 'clean' ? 'success' : 'warning'" appearance="soft" size="small">
                      {{ wc.status === 'clean' ? 'Sin cambios' : wc.changedFilesCount + ' archivo(s) modificados' }}
                    </atr-badge>
                  </div>
                  <div class="aiv-row" style="margin-top: 6px;">
                    <code class="aiv-mono aiv-muted">{{ wc.localPath }}</code>
                    <button type="button" atrCopyButton [text]="wc.localPath" size="small">Copiar ruta</button>
                  </div>
                </div>
                <div class="aiv-row">
                  <button type="button" atrButton appearance="filled" size="small" (click)="scan(wc)">
                    Escanear y ver diff
                  </button>
                  <button type="button" atrButton appearance="text" size="small" (click)="close(wc.id)">
                    Cerrar copia
                  </button>
                </div>
              </div>
            </article>
          }
        </div>
      }

      @if (activeDiff(); as d) {
        <section class="aiv-card">
          <div class="aiv-between" style="margin-bottom: 12px;">
            <div>
              <h3 style="margin: 0;">Comparación: {{ d.baseLabel }} → {{ d.targetLabel }}</h3>
              <p class="aiv-muted" style="margin: 4px 0 0;">
                +{{ d.summary.added }} añadidos · ~{{ d.summary.modified }} modificados · -{{ d.summary.deleted }} eliminados
                (Sugerencia SemVer: <strong>{{ d.suggestedBump }}</strong>)
              </p>
            </div>
          </div>

          @if (d.secretWarnings.length > 0) {
            <div class="aiv-banner-error" style="margin-bottom: 12px;">
              @for (w of d.secretWarnings; track w) { <div>{{ w }}</div> }
            </div>
          }

          @if (d.files.length === 0) {
            <p class="aiv-muted">No hay diferencias respecto a la versión base. Modifica algún archivo en la ruta local y vuelve a escanear.</p>
          } @else {
            @for (f of d.files; track f.relativePath) {
              <div style="margin-bottom: 14px;">
                <div class="aiv-row" style="margin-bottom: 4px;">
                  <strong class="aiv-mono">{{ f.relativePath }}</strong>
                  <atr-badge tone="info" appearance="soft" size="small">{{ f.changeType }}</atr-badge>
                  <span class="aiv-muted" style="font-size: 0.8rem;">+{{ f.additions }} / -{{ f.deletions }}</span>
                </div>
                <pre class="aiv-diff-box">{{ f.hunks }}</pre>
              </div>
            }

            <!-- Publicar nueva versión -->
            <div class="publish-box">
              <h4 style="margin: 0 0 10px;">Publicar nueva versión inmutable</h4>
              <div class="aiv-grid-3">
                <div class="aiv-field">
                  <label class="aiv-label">Nueva versión (opcional, se auto-incrementa)</label>
                  <input class="aiv-input aiv-mono" [(ngModel)]="newVersion" placeholder="Ej. 1.1.0" />
                </div>
                <div class="aiv-field" style="grid-column: span 2;">
                  <label class="aiv-label">Notas de versión (Changelog)</label>
                  <input class="aiv-input" [(ngModel)]="changelog" placeholder="Describe los cambios realizados" />
                </div>
              </div>
              <div style="margin-top: 12px;">
                <button type="button" atrButton appearance="filled" size="small" (click)="publish()">
                  Confirmar y publicar versión
                </button>
              </div>
            </div>
          }
        </section>
      }
    </div>
  `,
  styles: [
    `
      .publish-box {
        margin-top: 16px;
        padding: 14px;
        border-radius: 10px;
        background: var(--aiv-surface-alt);
      }
    `,
  ],
})
export class LocalChangesComponent implements OnInit {
  private readonly api = inject(AivoraApiService);
  readonly workingCopies = signal<WorkingCopyRecord[]>([]);
  readonly activeWc = signal<WorkingCopyRecord | null>(null);
  readonly activeDiff = signal<DiffReport | null>(null);
  readonly message = signal('');
  readonly errorMsg = signal('');

  newVersion = '';
  changelog = '';

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.workingCopies.set(await this.api.listWorkingCopies());
  }

  async scan(wc: WorkingCopyRecord): Promise<void> {
    this.errorMsg.set('');
    const res = await this.api.scanWorkingCopy(wc.id);
    this.activeWc.set(res.workingCopy);
    this.activeDiff.set(res.diff);
    await this.load();
  }

  async publish(): Promise<void> {
    const wc = this.activeWc();
    if (!wc) return;
    this.errorMsg.set('');
    try {
      const res = await this.api.publishWorkingCopy(wc.id, {
        newVersion: this.newVersion || undefined,
        changelog: this.changelog || 'Actualización desde copia de desarrollo',
      });
      this.message.set(
        `Versión v${res.resource.latestVersion} publicada para ${res.resource.displayName}.`
      );
      this.newVersion = '';
      this.changelog = '';
      this.activeDiff.set(null);
      await this.load();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async close(id: string): Promise<void> {
    await this.api.closeWorkingCopy(id, false);
    if (this.activeWc()?.id === id) {
      this.activeWc.set(null);
      this.activeDiff.set(null);
    }
    await this.load();
  }
}
