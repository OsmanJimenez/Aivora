import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeFileUpload } from '@osmanjimenez/atralume/file-upload';
import { AtralumeCheckbox } from '@osmanjimenez/atralume/checkbox';
import { AtralumeProgressBar } from '@osmanjimenez/atralume/progress';
import type {
  DiffReport,
  EmbeddedResourceItem,
  InstallationRecord,
  ResourceRecord,
  WorkingCopyRecord,
} from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';
import { getScopeLabel, getSyncPolicyPresentation } from '../../core/presentation/labels';
import { AgentTagComponent } from '../../shared/agent-tag.component';
import { BannerComponent } from '../../shared/banner.component';

interface InspectionPayload {
  resource: ResourceRecord;
  sourceLabel: string;
  identityStatus: 'match' | 'idempotent' | 'immutable-conflict' | 'slug-mismatch';
  preview: Record<string, unknown>;
  diff: DiffReport;
  embeddedDelta: {
    added: EmbeddedResourceItem[];
    removed: EmbeddedResourceItem[];
    totalBefore: number;
    totalAfter: number;
  };
  changelogContent: string | null;
  installations: InstallationRecord[];
}

@Component({
  selector: 'aiv-version-upload-wizard',
  standalone: true,
  imports: [
    FormsModule,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeFileUpload,
    AtralumeCheckbox,
    AtralumeProgressBar,
    AgentTagComponent,
    BannerComponent,
  ],
  template: `
    <section class="wizard-card" aria-label="Asistente para cargar nueva versión">
      <div class="wizard-head">
        <div>
          <h3 class="wizard-title">Cargar nueva versión de {{ resource().displayName }}</h3>
          <p class="wizard-sub">
            Identidad estable: <code class="aiv-mono">{{ resource().namespace }}/{{ resource().slug }}</code> ·
            Versión actual: <strong>v{{ resource().latestVersion }}</strong> ·
            {{ syncLabel().label }}
          </p>
        </div>
        <button
          type="button"
          atrIconButton
          appearance="standard"
          size="small"
          aria-label="Cerrar asistente"
          (click)="closed.emit()"
        >
          <atr-icon name="x" size="small" />
        </button>
      </div>

      <!-- Indicador de pasos -->
      <ol class="wizard-steps">
        <li [class.active]="step() === 1" [class.done]="step() > 1"><span>1</span> Origen</li>
        <li [class.active]="step() === 2" [class.done]="step() > 2"><span>2</span> Comparación y Validación</li>
        <li [class.active]="step() === 3" [class.done]="step() > 3"><span>3</span> Publicación local</li>
        <li [class.active]="step() === 4"><span>4</span> Instalaciones</li>
      </ol>

      @if (busy()) {
        <atr-progress-bar label="Procesando nueva versión" />
      }

      @if (errorMsg()) {
        <aiv-banner tone="error" [dismissible]="true" (dismissed)="errorMsg.set('')">
          {{ errorMsg() }}
        </aiv-banner>
      }

      <!-- PASO 1: ORIGEN -->
      @if (step() === 1) {
        <div class="source-tabs">
          <button
            type="button"
            atrButton
            [appearance]="sourceMode() === 'zip' ? 'filled' : 'outlined'"
            size="small"
            (click)="sourceMode.set('zip')"
          >
            <atr-icon name="upload-cloud" size="small" />
            <span>Archivo ZIP</span>
          </button>
          <button
            type="button"
            atrButton
            [appearance]="sourceMode() === 'dir' ? 'filled' : 'outlined'"
            size="small"
            (click)="sourceMode.set('dir')"
          >
            <atr-icon name="folder" size="small" />
            <span>Directorio local</span>
          </button>
          @if (resourceWorkingCopies().length > 0) {
            <button
              type="button"
              atrButton
              [appearance]="sourceMode() === 'working-copy' ? 'filled' : 'outlined'"
              size="small"
              (click)="sourceMode.set('working-copy')"
            >
              <atr-icon name="git-compare" size="small" />
              <span>Copia de desarrollo ({{ resourceWorkingCopies().length }})</span>
            </button>
          }
        </div>

        @if (sourceMode() === 'zip') {
          <atr-file-upload
            label="Arrastra el ZIP de la nueva versión o haz clic para seleccionarlo"
            [accept]="'.zip'"
            [multiple]="false"
            [dropZone]="true"
            [ngModel]="uploadedFiles()"
            (ngModelChange)="onFilesChanged($event)"
          />
        }

        @if (sourceMode() === 'dir') {
          <div class="aiv-field" style="max-width: 640px;">
            <label class="aiv-label">Ruta absoluta del directorio actualizado</label>
            <input
              class="aiv-input aiv-mono"
              [(ngModel)]="directoryPath"
              placeholder="C:\ruta\a\mi-skill-actualizada"
            />
          </div>
        }

        @if (sourceMode() === 'working-copy') {
          <div class="wc-list">
            @for (wc of resourceWorkingCopies(); track wc.id) {
              <label class="wc-option" [class.selected]="selectedWorkingCopyId === wc.id">
                <input
                  type="radio"
                  name="wcSelect"
                  [value]="wc.id"
                  [(ngModel)]="selectedWorkingCopyId"
                />
                <div>
                  <strong>Base v{{ wc.baseVersion }}</strong>
                  <span class="aiv-muted"> · {{ wc.changedFilesCount }} archivo(s) con cambios</span>
                  <div class="aiv-mono aiv-muted" style="font-size: 0.76rem;">{{ wc.localPath }}</div>
                </div>
              </label>
            }
          </div>
        }

        <div class="wizard-footer">
          <button type="button" atrButton appearance="text" size="small" (click)="closed.emit()">
            Cancelar
          </button>
          <button
            type="button"
            atrButton
            appearance="filled"
            size="small"
            [disabled]="busy() || !canInspect()"
            (click)="runInspection()"
          >
            Inspeccionar y comparar →
          </button>
        </div>
      }

      <!-- PASO 2: IDENTIFICACIÓN, COMPARACIÓN Y VALIDACIÓN -->
      @if (step() === 2 && inspection(); as insp) {
        <div class="summary-strip">
          <div class="summary-item">
            <span class="aiv-label">Versión actual → candidata</span>
            <strong class="aiv-tabular">v{{ insp.resource.latestVersion }} → v{{ candidateVersion }}</strong>
          </div>
          <div class="summary-item">
            <span class="aiv-label">Archivos</span>
            <strong class="aiv-tabular">
              +{{ insp.diff.summary.added }} añadidos · ~{{ insp.diff.summary.modified }} modificados · -{{ insp.diff.summary.deleted }} eliminados
            </strong>
          </div>
          <div class="summary-item">
            <span class="aiv-label">Recursos incluidos</span>
            <strong class="aiv-tabular">
              {{ insp.embeddedDelta.totalBefore }} → {{ insp.embeddedDelta.totalAfter }}
              (+{{ insp.embeddedDelta.added.length }} nuevos)
            </strong>
          </div>
        </div>

        @if (insp.identityStatus === 'immutable-conflict') {
          <aiv-banner tone="error" title="Conflicto de inmutabilidad">
            La versión v{{ insp.preview['version'] }} ya existe con contenido diferente. Incrementa la versión SemVer en el siguiente paso o corrige el origen.
          </aiv-banner>
        } @else if (insp.identityStatus === 'idempotent') {
          <aiv-banner tone="info" title="Versión idéntica (operación idempotente)">
            El contenido SHA-256 coincide exactamente con v{{ insp.preview['version'] }} ya publicada. No se duplicará ningún registro.
          </aiv-banner>
        } @else if (insp.identityStatus === 'slug-mismatch') {
          <aiv-banner tone="warning" title="Identificador distinto detectado">
            El paquete declara slug <code>{{ insp.preview['slug'] }}</code> pero estás actualizando <code>{{ insp.resource.slug }}</code>. Al continuar se conservará la identidad de {{ insp.resource.displayName }}.
          </aiv-banner>
        }

        @if (asList(insp.preview['errors']).length > 0) {
          <aiv-banner tone="error" title="Errores de validación">
            @for (e of asList(insp.preview['errors']); track e) {
              <div>{{ e }}</div>
            }
          </aiv-banner>
        }

        @if (insp.diff.secretWarnings.length > 0) {
          <aiv-banner tone="error" title="Alertas de seguridad / posibles secretos">
            @for (w of insp.diff.secretWarnings; track w) {
              <div>{{ w }}</div>
            }
          </aiv-banner>
        }

        <!-- Recursos embebidos añadidos -->
        @if (insp.embeddedDelta.added.length > 0) {
          <details class="diff-section" open>
            <summary>Nuevos recursos incluidos ({{ insp.embeddedDelta.added.length }})</summary>
            <div class="emb-delta-grid">
              @for (item of insp.embeddedDelta.added; track item.relativePath) {
                <div class="emb-delta-row">
                  <atr-badge tone="primary" appearance="soft" size="small">{{ item.category }}</atr-badge>
                  <strong>{{ item.name }}</strong>
                  <span class="aiv-mono aiv-muted" style="font-size: 0.74rem;">{{ item.relativePath }}</span>
                </div>
              }
            </div>
          </details>
        }

        <!-- Cambios por archivo -->
        <details class="diff-section" open>
          <summary>Diferencias por archivo ({{ insp.diff.files.length }})</summary>
          @if (insp.diff.files.length === 0) {
            <p class="aiv-muted" style="margin: 8px 0 0;">Sin diferencias respecto a v{{ insp.resource.latestVersion }}.</p>
          } @else {
            <div class="file-diff-list">
              @for (f of insp.diff.files; track f.relativePath) {
                <details class="file-diff-item">
                  <summary>
                    <atr-badge
                      [tone]="f.changeType === 'added' ? 'success' : f.changeType === 'deleted' ? 'error' : 'warning'"
                      appearance="soft"
                      size="small"
                    >
                      {{ f.changeType === 'added' ? 'Nuevo' : f.changeType === 'deleted' ? 'Eliminado' : 'Modificado' }}
                    </atr-badge>
                    <span class="aiv-mono">{{ f.relativePath }}</span>
                    <span class="aiv-muted aiv-tabular" style="margin-left: auto; font-size: 0.76rem;">
                      +{{ f.additions }} / -{{ f.deletions }}
                    </span>
                  </summary>
                  @if (f.hunks) {
                    <pre class="diff-hunk">{{ f.hunks }}</pre>
                  }
                </details>
              }
            </div>
          }
        </details>

        @if (insp.changelogContent) {
          <details class="diff-section">
            <summary>Vista previa de CHANGELOG.md</summary>
            <pre class="diff-hunk">{{ insp.changelogContent }}</pre>
          </details>
        }

        <div class="wizard-footer">
          <button type="button" atrButton appearance="outlined" size="small" (click)="step.set(1)">
            ← Cambiar origen
          </button>
          <button
            type="button"
            atrButton
            appearance="filled"
            size="small"
            [disabled]="asList(insp.preview['errors']).length > 0 || insp.diff.secretWarnings.length > 0"
            (click)="step.set(3)"
          >
            Preparar publicación →
          </button>
        </div>
      }

      <!-- PASO 3: PREPARACIÓN Y PUBLICACIÓN LOCAL -->
      @if (step() === 3 && inspection(); as insp) {
        <aiv-banner tone="info">
          Esta publicación es <strong>100 % local</strong>: conserva intactas todas las versiones históricas (como v{{ insp.resource.latestVersion }}) y no realiza sincronización remota implícita.
        </aiv-banner>

        <div class="aiv-grid-2">
          <div class="aiv-field">
            <label class="aiv-label">Nueva versión SemVer</label>
            <input class="aiv-input aiv-mono" [(ngModel)]="candidateVersion" placeholder="Ej. 2.0.0" />
          </div>
          <div class="aiv-field">
            <label class="aiv-label">Resumen de cambios (Changelog)</label>
            <input
              class="aiv-input"
              [(ngModel)]="changelogNote"
              placeholder="Describe qué mejora esta versión..."
            />
          </div>
        </div>

        <div class="wizard-footer">
          <button type="button" atrButton appearance="outlined" size="small" (click)="step.set(2)">
            ← Volver a comparación
          </button>
          <button
            type="button"
            atrButton
            appearance="filled"
            size="small"
            [disabled]="busy() || !candidateVersion.trim()"
            (click)="publishVersion()"
          >
            Publicar versión v{{ candidateVersion }} localmente
          </button>
        </div>
      }

      <!-- PASO 4: ACTUALIZACIÓN SELECTIVA DE INSTALACIONES -->
      @if (step() === 4) {
        <aiv-banner tone="success" title="Versión publicada localmente">
          Se incorporó <strong>v{{ publishedVersion() }}</strong> de {{ resource().displayName }} conservando las versiones anteriores.
        </aiv-banner>

        @if (affectedInstallations().length === 0) {
          <p class="aiv-muted">
            Este recurso aún no tiene instalaciones registradas en agentes. Puedes instalarlo desde la pestaña Instalaciones.
          </p>
        } @else {
          <div>
            <div class="aiv-between" style="margin-bottom: 8px;">
              <strong>Selecciona qué instalaciones actualizar a v{{ publishedVersion() }}</strong>
              <div class="aiv-row">
                <button type="button" atrButton appearance="text" size="small" (click)="selectAllInstallations(true)">
                  Seleccionar todas
                </button>
                <button type="button" atrButton appearance="text" size="small" (click)="selectAllInstallations(false)">
                  Ninguna
                </button>
              </div>
            </div>

            <div class="inst-pick-list">
              @for (inst of affectedInstallations(); track inst.id) {
                <label class="inst-pick-row">
                  <input
                    type="checkbox"
                    atrCheckbox
                    [checked]="selectedInstIds().has(inst.id)"
                    (change)="toggleInst(inst.id)"
                  />
                  <aiv-agent-tag [agentId]="inst.agentId" [compact]="true" />
                  <atr-badge tone="neutral" appearance="outlined" size="small">v{{ inst.version }}</atr-badge>
                  <span class="aiv-muted">{{ scopeText(inst.scope) }}</span>
                  @if (inst.projectName) {
                    <span class="aiv-muted">· {{ inst.projectName }}</span>
                  }
                  <span class="aiv-mono aiv-muted inst-path" [title]="inst.targetPath">{{ inst.targetPath }}</span>
                </label>
              }
            </div>
          </div>

          @if (updateResults().length > 0) {
            <div class="results-box">
              @for (r of updateResults(); track r.installationId) {
                <div class="aiv-between result-row">
                  <div class="aiv-row">
                    <aiv-agent-tag [agentId]="r.agentId" [compact]="true" />
                    <atr-badge [tone]="r.status === 'success' ? 'success' : 'error'" appearance="soft" size="small">
                      {{ r.status === 'success' ? 'Actualizado' : 'Error' }}
                    </atr-badge>
                    <span>{{ r.message }}</span>
                  </div>
                  @if (r.status === 'error') {
                    <button type="button" atrButton appearance="outlined" size="small" (click)="retrySingle(r.installationId)">
                      Reintentar
                    </button>
                  }
                </div>
              }
            </div>
          }
        }

        <div class="wizard-footer">
          <button type="button" atrButton appearance="outlined" size="small" (click)="finish()">
            Finalizar y ver ficha
          </button>
          @if (affectedInstallations().length > 0) {
            <button
              type="button"
              atrButton
              appearance="filled"
              size="small"
              [disabled]="busy() || selectedInstIds().size === 0"
              (click)="applySelectedUpdates()"
            >
              Actualizar {{ selectedInstIds().size }} instalación(es) seleccionada(s)
            </button>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      .wizard-card {
        background: var(--aiv-surface);
        border: 1px solid var(--aiv-border-strong);
        border-radius: var(--aiv-radius-lg);
        padding: 18px 20px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        box-shadow: var(--aiv-shadow-md);
      }
      .wizard-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .wizard-title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
      }
      .wizard-sub {
        margin: 3px 0 0;
        font-size: 0.82rem;
        color: var(--aiv-text-muted);
      }
      .wizard-steps {
        display: flex;
        gap: 8px;
        list-style: none;
        padding: 0;
        margin: 0;
        flex-wrap: wrap;
      }
      .wizard-steps li {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.8rem;
        color: var(--aiv-text-muted);
        padding: 4px 10px;
        border-radius: 6px;
        background: var(--aiv-surface-alt);
      }
      .wizard-steps li span {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        background: var(--aiv-border);
      }
      .wizard-steps li.active {
        background: var(--aiv-primary-soft);
        color: var(--aiv-primary);
        font-weight: 600;
      }
      .wizard-steps li.active span {
        background: var(--aiv-primary);
        color: #fff;
      }
      .wizard-steps li.done span {
        background: var(--aiv-success);
        color: #fff;
      }
      .source-tabs {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .wc-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .wc-option {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid var(--aiv-border);
        cursor: pointer;
      }
      .wc-option.selected {
        border-color: var(--aiv-primary);
        background: var(--aiv-primary-soft);
      }
      .summary-strip {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 10px;
        padding: 12px 14px;
        border-radius: 8px;
        background: var(--aiv-surface-alt);
      }
      .summary-item {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .diff-section {
        border: 1px solid var(--aiv-border);
        border-radius: 8px;
        padding: 10px 12px;
      }
      .diff-section > summary {
        cursor: pointer;
        font-weight: 600;
        font-size: 0.86rem;
      }
      .emb-delta-grid {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 8px;
      }
      .emb-delta-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 0.83rem;
      }
      .file-diff-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 8px;
        max-height: 280px;
        overflow-y: auto;
      }
      .file-diff-item {
        border: 1px solid var(--aiv-border);
        border-radius: 6px;
        padding: 6px 10px;
        background: var(--aiv-surface);
      }
      .file-diff-item > summary {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        font-size: 0.8rem;
      }
      .diff-hunk {
        margin: 8px 0 0;
        padding: 10px;
        border-radius: 6px;
        background: var(--aiv-surface-alt);
        font-family: var(--aiv-font-mono);
        font-size: 0.74rem;
        overflow-x: auto;
        max-height: 220px;
      }
      .inst-pick-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .inst-pick-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border: 1px solid var(--aiv-border);
        border-radius: 8px;
        cursor: pointer;
        font-size: 0.83rem;
      }
      .inst-path {
        margin-left: auto;
        font-size: 0.74rem;
        max-width: 320px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .results-box {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px;
        border-radius: 8px;
        background: var(--aiv-surface-alt);
        font-size: 0.82rem;
      }
      .result-row {
        padding: 4px 0;
      }
      .wizard-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        padding-top: 8px;
        border-top: 1px solid var(--aiv-border);
      }
    `,
  ],
})
export class VersionUploadWizardComponent implements OnInit {
  private readonly api = inject(AivoraApiService);

  readonly resource = input.required<ResourceRecord>();
  readonly closed = output<void>();
  readonly completed = output<string>();

  readonly step = signal<1 | 2 | 3 | 4>(1);
  readonly sourceMode = signal<'zip' | 'dir' | 'working-copy'>('zip');
  readonly busy = signal(false);
  readonly errorMsg = signal('');
  readonly uploadedFiles = signal<readonly File[]>([]);
  readonly workingCopies = signal<WorkingCopyRecord[]>([]);
  readonly inspection = signal<InspectionPayload | null>(null);
  readonly publishedVersion = signal('');
  readonly affectedInstallations = signal<InstallationRecord[]>([]);
  readonly selectedInstIds = signal<Set<string>>(new Set());
  readonly updateResults = signal<
    { installationId: string; agentId: string; status: 'success' | 'error'; message: string }[]
  >([]);

  directoryPath = '';
  selectedWorkingCopyId = '';
  candidateVersion = '';
  changelogNote = '';

  readonly syncLabel = computed(() => getSyncPolicyPresentation(this.resource().syncPolicy));
  readonly resourceWorkingCopies = computed(() =>
    this.workingCopies().filter((wc) => wc.resourceId === this.resource().id)
  );

  ngOnInit(): void {
    void this.loadWorkingCopies();
  }

  private async loadWorkingCopies(): Promise<void> {
    try {
      const list = await this.api.listWorkingCopies();
      this.workingCopies.set(list);
      const mine = list.filter((w) => w.resourceId === this.resource().id);
      if (mine.length > 0) {
        this.selectedWorkingCopyId = mine[0].id;
      }
    } catch {
      // non-fatal
    }
  }

  onFilesChanged(files: readonly File[] | null): void {
    this.uploadedFiles.set(files ?? []);
  }

  canInspect(): boolean {
    if (this.sourceMode() === 'zip') return this.uploadedFiles().length > 0;
    if (this.sourceMode() === 'dir') return this.directoryPath.trim().length > 0;
    return Boolean(this.selectedWorkingCopyId);
  }

  async runInspection(): Promise<void> {
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      const source =
        this.sourceMode() === 'zip'
          ? { file: this.uploadedFiles()[0] }
          : this.sourceMode() === 'dir'
            ? { directoryPath: this.directoryPath.trim() }
            : { workingCopyId: this.selectedWorkingCopyId };

      const res = await this.api.inspectNewVersionForResource(this.resource().id, source);
      this.inspection.set(res);
      this.candidateVersion = String(res.preview['version'] || '');
      this.changelogNote = `Actualización a v${this.candidateVersion}`;
      this.affectedInstallations.set(res.installations);
      this.step.set(2);
    } catch (err) {
      this.errorMsg.set(this.extractError(err));
    } finally {
      this.busy.set(false);
    }
  }

  async publishVersion(): Promise<void> {
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      const payload =
        this.sourceMode() === 'zip'
          ? {
              file: this.uploadedFiles()[0],
              version: this.candidateVersion.trim(),
              changelog: this.changelogNote.trim(),
            }
          : this.sourceMode() === 'dir'
            ? {
                directoryPath: this.directoryPath.trim(),
                version: this.candidateVersion.trim(),
                changelog: this.changelogNote.trim(),
              }
            : {
                workingCopyId: this.selectedWorkingCopyId,
                version: this.candidateVersion.trim(),
                changelog: this.changelogNote.trim(),
              };

      const res = await this.api.publishNewVersionForResource(this.resource().id, payload);
      this.publishedVersion.set(res.version.version);
      const latestInsts = await this.api.listInstallations({ resourceId: this.resource().id });
      this.affectedInstallations.set(latestInsts);
      this.selectedInstIds.set(new Set());
      this.step.set(4);
    } catch (err) {
      this.errorMsg.set(this.extractError(err));
    } finally {
      this.busy.set(false);
    }
  }

  toggleInst(id: string): void {
    const next = new Set(this.selectedInstIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedInstIds.set(next);
  }

  selectAllInstallations(all: boolean): void {
    this.selectedInstIds.set(
      all ? new Set(this.affectedInstallations().map((i) => i.id)) : new Set()
    );
  }

  async applySelectedUpdates(): Promise<void> {
    const ids = [...this.selectedInstIds()];
    if (ids.length === 0) return;
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      const res = await this.api.bulkInstallationAction({
        installationIds: ids,
        action: 'update-version',
        version: this.publishedVersion(),
      });
      this.updateResults.set(res.results);
      const refreshed = await this.api.listInstallations({ resourceId: this.resource().id });
      this.affectedInstallations.set(refreshed);
    } catch (err) {
      this.errorMsg.set(this.extractError(err));
    } finally {
      this.busy.set(false);
    }
  }

  async retrySingle(installationId: string): Promise<void> {
    this.busy.set(true);
    try {
      const res = await this.api.bulkInstallationAction({
        installationIds: [installationId],
        action: 'update-version',
        version: this.publishedVersion(),
      });
      this.updateResults.set([
        ...this.updateResults().filter((r) => r.installationId !== installationId),
        ...res.results,
      ]);
      this.affectedInstallations.set(
        await this.api.listInstallations({ resourceId: this.resource().id })
      );
    } finally {
      this.busy.set(false);
    }
  }

  finish(): void {
    this.completed.emit(this.publishedVersion());
  }

  scopeText(scope: string): string {
    return getScopeLabel(scope);
  }

  asList(v: unknown): string[] {
    return Array.isArray(v) ? v.map(String) : [];
  }

  private extractError(err: unknown): string {
    const e = err as { error?: { error?: { message?: string } }; message?: string };
    return e?.error?.error?.message || e?.message || 'Error inesperado.';
  }
}
