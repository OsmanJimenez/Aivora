import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeFileUpload } from '@osmanjimenez/atralume/file-upload';
import { AtralumeProgressBar } from '@osmanjimenez/atralume/progress';
import type { DuplicateMatchInfo, ResourceRecord, ResourceType, SyncPolicy } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';
import { getResourceTypePresentation, getSyncPolicyPresentation } from '../../core/presentation/labels';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { BannerComponent } from '../../shared/banner.component';

@Component({
  selector: 'aivora-import-resource',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    AtralumeButton,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeFileUpload,
    AtralumeProgressBar,
    PageHeaderComponent,
    BannerComponent,
  ],
  template: `
    <div class="aiv-page aiv-page--reading">
      <aiv-page-header
        title="Importar o Crear Recurso"
        subtitle="Incorpora nuevas Skills, Arquetipos, Reglas o Conocimiento, o carga una nueva versión sobre un recurso existente."
        [breadcrumbs]="[{ label: 'Marketplace', route: '/marketplace' }, { label: 'Importar' }]"
      >
        <a routerLink="/marketplace" atrButton appearance="outlined" size="small">
          Volver al Marketplace
        </a>
      </aiv-page-header>

      <!-- Intención clara: Nuevo recurso vs Nueva versión -->
      <div class="intent-grid">
        <button
          type="button"
          class="intent-card"
          [class.active]="intent() === 'new'"
          (click)="intent.set('new')"
        >
          <atr-icon name="plus" size="medium" />
          <div>
            <strong>Importar nuevo recurso</strong>
            <span>Desde ZIP, directorio local o editor Markdown</span>
          </div>
        </button>
        <button
          type="button"
          class="intent-card"
          [class.active]="intent() === 'update'"
          (click)="intent.set('update')"
        >
          <atr-icon name="upload-cloud" size="medium" />
          <div>
            <strong>Cargar nueva versión de un recurso existente</strong>
            <span>Conserva identidad, historial y permite actualizar instalaciones</span>
          </div>
        </button>
      </div>

      @if (api.organizations().length === 0) {
        <aiv-banner tone="warning" title="Se requiere una organización">
          Primero crea una organización en <a routerLink="/organizations">Organizaciones</a> para registrar tus recursos.
        </aiv-banner>
      }

      @if (errorMsg()) {
        <aiv-banner tone="error" [dismissible]="true" (dismissed)="errorMsg.set('')">
          {{ errorMsg() }}
        </aiv-banner>
      }

      <!-- FLUJO: ACTUALIZAR RECURSO EXISTENTE -->
      @if (intent() === 'update') {
        <section class="aiv-card" style="display: flex; flex-direction: column; gap: 14px;">
          <div>
            <h3 style="margin: 0; font-size: 1rem;">Selecciona el recurso que deseas actualizar</h3>
            <p class="aiv-muted" style="margin: 4px 0 0; font-size: 0.85rem;">
              Se abrirá el Asistente de Nueva Versión con comparación de archivos, validación de identidad y actualización selectiva de instalaciones.
            </p>
          </div>

          @if (existingResources().length === 0) {
            <p class="aiv-muted">No hay recursos registrados todavía en la organización actual.</p>
          } @else {
            <div class="update-list">
              @for (r of existingResources(); track r.id) {
                <div class="update-row">
                  <div>
                    <div class="aiv-row" style="gap: 6px;">
                      <atr-badge [tone]="typeMeta(r.type).tone" appearance="soft" size="small">
                        {{ typeMeta(r.type).label }}
                      </atr-badge>
                      <strong>{{ r.displayName }}</strong>
                      <atr-badge tone="neutral" appearance="outlined" size="small">v{{ r.latestVersion }}</atr-badge>
                    </div>
                    <div class="aiv-mono aiv-muted" style="font-size: 0.76rem; margin-top: 2px;">
                      {{ r.namespace }}/{{ r.slug }}
                    </div>
                  </div>
                  <button
                    type="button"
                    atrButton
                    appearance="filled"
                    size="small"
                    (click)="openUpdateWizard(r.id)"
                  >
                    <atr-icon name="upload-cloud" size="small" />
                    <span>Cargar nueva versión</span>
                  </button>
                </div>
              }
            </div>
          }
        </section>
      }

      <!-- FLUJO: IMPORTAR NUEVO RECURSO -->
      @if (intent() === 'new') {
        <div class="aiv-row">
          <button
            type="button"
            atrButton
            [appearance]="mode() === 'zip' ? 'filled' : 'outlined'"
            size="small"
            (click)="mode.set('zip')"
          >
            <atr-icon name="upload-cloud" size="small" />
            <span>Archivo ZIP</span>
          </button>
          <button
            type="button"
            atrButton
            [appearance]="mode() === 'dir' ? 'filled' : 'outlined'"
            size="small"
            (click)="mode.set('dir')"
          >
            <atr-icon name="folder" size="small" />
            <span>Directorio local</span>
          </button>
          <button
            type="button"
            atrButton
            [appearance]="mode() === 'author' ? 'filled' : 'outlined'"
            size="small"
            (click)="mode.set('author')"
          >
            <atr-icon name="file-code" size="small" />
            <span>Crear en Markdown</span>
          </button>
        </div>

        @if (busy()) {
          <atr-progress-bar label="Analizando paquete en runtime local" />
        }

        <!-- MODO ZIP: Primero soltar/seleccionar archivo, luego confirmar detalles inferidos -->
        @if (mode() === 'zip') {
          <section class="aiv-card" style="display: flex; flex-direction: column; gap: 14px;">
            <div>
              <h3 style="margin: 0; font-size: 0.98rem;">1. Selecciona o arrastra tu paquete ZIP</h3>
              <p class="aiv-muted" style="margin: 4px 0 0; font-size: 0.84rem;">
                Procesado localmente en <code>127.0.0.1:4316</code> con protección contra ZIP Slip, symlinks, ZIP bombs y secretos.
              </p>
            </div>

            <atr-file-upload
              label="Arrastra tu archivo ZIP aquí o haz clic para seleccionarlo"
              [accept]="'.zip'"
              [multiple]="false"
              [dropZone]="true"
              [ngModel]="uploadedFiles()"
              (ngModelChange)="onZipFilesChanged($event)"
            />

            @if (zipPreview(); as p) {
              <div class="preview-box">
                <div class="aiv-between" style="margin-bottom: 8px;">
                  <div class="aiv-row">
                    <atr-badge [tone]="typeMeta(str(p['type'])).tone" appearance="soft" size="small">
                      {{ typeMeta(str(p['type'])).label }}
                    </atr-badge>
                    <strong>{{ p['displayName'] }}</strong>
                    <atr-badge tone="neutral" appearance="outlined" size="small">v{{ p['version'] }}</atr-badge>
                    <span class="aiv-muted aiv-tabular">{{ p['fileCount'] }} archivo(s)</span>
                  </div>
                </div>
                <p class="aiv-muted" style="margin: 0 0 12px; font-size: 0.85rem;">{{ p['description'] }}</p>

                <!-- Detección inteligente de identidad y duplicados -->
                @for (dup of duplicates(p); track dup.existingResourceId + dup.kind) {
                  @if (dup.kind === 'new-version-candidate') {
                    <aiv-banner tone="info" title="Recurso existente detectado — Nueva versión candidata">
                      <div>{{ dup.message }}</div>
                      <div style="margin-top: 8px;">
                        <button
                          type="button"
                          atrButton
                          appearance="filled"
                          size="small"
                          (click)="openUpdateWizard(dup.existingResourceId)"
                        >
                          Continuar en Asistente de Nueva Versión →
                        </button>
                      </div>
                    </aiv-banner>
                  } @else if (dup.kind === 'idempotent-match') {
                    <aiv-banner tone="info" title="Versión idéntica ya registrada">
                      <div>{{ dup.message }}</div>
                      <div style="margin-top: 8px;">
                        <a [routerLink]="['/resource', dup.existingResourceId]" atrButton appearance="outlined" size="small">
                          Abrir recurso existente
                        </a>
                      </div>
                    </aiv-banner>
                  } @else if (dup.kind === 'immutable-conflict') {
                    <aiv-banner tone="error" title="Conflicto de versión inmutable">
                      {{ dup.message }}
                    </aiv-banner>
                  } @else {
                    <aiv-banner tone="warning" title="Coincidencia detectada">
                      {{ dup.message }}
                    </aiv-banner>
                  }
                }

                @if (embeddedGroups(p).length > 0) {
                  <div class="emb-groups">
                    @for (g of embeddedGroups(p); track g.category) {
                      <details class="emb-group">
                        <summary>{{ g.label }} ({{ g.items.length }})</summary>
                        <ul class="emb-list">
                          @for (item of g.items; track item.relativePath) {
                            <li>
                              <strong>{{ item.name }}</strong>
                              @if (item.description) {
                                <span class="aiv-muted"> — {{ item.description }}</span>
                              }
                            </li>
                          }
                        </ul>
                      </details>
                    }
                  </div>
                }

                @if (asList(p['errors']).length > 0) {
                  <aiv-banner tone="error" title="Errores de validación">
                    @for (e of asList(p['errors']); track e) { <div>{{ e }}</div> }
                  </aiv-banner>
                }
                @if (asList(p['warnings']).length > 0) {
                  <aiv-banner tone="warning" title="Advertencias">
                    @for (w of asList(p['warnings']); track w) { <div>{{ w }}</div> }
                  </aiv-banner>
                }

                <!-- Paso 2 progresivo: Configuración destino -->
                <div class="aiv-grid-3" style="margin-top: 12px;">
                  <div class="aiv-field">
                    <label class="aiv-label">Organización destino</label>
                    <select class="aiv-select" [(ngModel)]="organizationId" (ngModelChange)="reInspectCurrentZip()">
                      @for (org of api.organizations(); track org.id) {
                        <option [value]="org.id">{{ org.name }} ({{ syncLabel(org.syncPolicy) }})</option>
                      }
                    </select>
                  </div>
                  <div class="aiv-field">
                    <label class="aiv-label">Nombre visible (opcional)</label>
                    <input class="aiv-input" [(ngModel)]="displayName" placeholder="Inferido del paquete" />
                  </div>
                  <div class="aiv-field">
                    <label class="aiv-label">Política de sincronización</label>
                    <select class="aiv-select" [(ngModel)]="syncPolicy">
                      <option value="local-only">Solo local (no sale del dispositivo)</option>
                      <option value="remote-authorized">Sincronización autorizada</option>
                    </select>
                  </div>
                </div>

                <div class="aiv-row" style="margin-top: 14px; justify-content: flex-end;">
                  <button
                    type="button"
                    atrButton
                    appearance="filled"
                    size="small"
                    [disabled]="busy() || asList(p['errors']).length > 0 || hasImmutableConflict(p) || !organizationId"
                    (click)="confirmZipImport()"
                  >
                    <atr-icon name="check" size="small" />
                    <span>Confirmar importación</span>
                  </button>
                </div>
              </div>
            }
          </section>
        }

        <!-- MODO DIRECTORIO LOCAL -->
        @if (mode() === 'dir') {
          <section class="aiv-card" style="display: flex; flex-direction: column; gap: 14px;">
            <h3 style="margin: 0; font-size: 0.98rem;">Importar desde directorio local</h3>
            <div class="aiv-grid-2">
              <div class="aiv-field">
                <label class="aiv-label">Organización destino</label>
                <select class="aiv-select" [(ngModel)]="organizationId">
                  @for (org of api.organizations(); track org.id) {
                    <option [value]="org.id">{{ org.name }} ({{ syncLabel(org.syncPolicy) }})</option>
                  }
                </select>
              </div>
              <div class="aiv-field">
                <label class="aiv-label">Política de sincronización</label>
                <select class="aiv-select" [(ngModel)]="syncPolicy">
                  <option value="local-only">Solo local</option>
                  <option value="remote-authorized">Sincronización autorizada</option>
                </select>
              </div>
            </div>
            <div class="aiv-field">
              <label class="aiv-label">Ruta absoluta del directorio (con SKILL.md, ARCHETYPE.md, RULE.md o KNOWLEDGE.md)</label>
              <input class="aiv-input aiv-mono" [(ngModel)]="directoryPath" placeholder="C:\ruta\a\mi-skill" />
            </div>
            <div class="aiv-row" style="justify-content: flex-end;">
              <button
                type="button"
                atrButton
                appearance="filled"
                size="small"
                [disabled]="busy() || !directoryPath.trim() || !organizationId"
                (click)="importDir()"
              >
                Importar copia administrada
              </button>
            </div>
          </section>
        }

        <!-- MODO CREAR EN MARKDOWN -->
        @if (mode() === 'author') {
          <section class="aiv-card" style="display: flex; flex-direction: column; gap: 14px;">
            <h3 style="margin: 0; font-size: 0.98rem;">Crear nuevo recurso en Markdown</h3>
            <div class="aiv-grid-3">
              <div class="aiv-field">
                <label class="aiv-label">Organización destino</label>
                <select class="aiv-select" [(ngModel)]="organizationId">
                  @for (org of api.organizations(); track org.id) {
                    <option [value]="org.id">{{ org.name }}</option>
                  }
                </select>
              </div>
              <div class="aiv-field">
                <label class="aiv-label">Tipo de recurso</label>
                <select class="aiv-select" [(ngModel)]="authorType" (ngModelChange)="applyTemplate()">
                  <option value="skill">Skill (SKILL.md)</option>
                  <option value="archetype">Arquetipo (ARCHETYPE.md)</option>
                  <option value="rule">Regla (RULE.md)</option>
                  <option value="knowledge">Conocimiento (KNOWLEDGE.md)</option>
                </select>
              </div>
              <div class="aiv-field">
                <label class="aiv-label">Versión inicial (SemVer)</label>
                <input class="aiv-input aiv-mono" [(ngModel)]="authorVersion" />
              </div>
            </div>

            <div class="aiv-field">
              <label class="aiv-label">Contenido Markdown + Frontmatter YAML</label>
              <textarea class="aiv-textarea" style="min-height: 240px;" [(ngModel)]="authorMarkdown"></textarea>
            </div>

            <div class="aiv-row" style="justify-content: flex-end;">
              <button
                type="button"
                atrButton
                appearance="filled"
                size="small"
                [disabled]="busy() || !organizationId || !authorMarkdown.trim()"
                (click)="createDirect()"
              >
                Crear y registrar recurso
              </button>
            </div>
          </section>
        }
      }
    </div>
  `,
  styles: [
    `
      .intent-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 12px;
      }
      .intent-card {
        display: flex;
        align-items: center;
        gap: 12px;
        text-align: left;
        padding: 14px 16px;
        border-radius: var(--aiv-radius);
        border: 1px solid var(--aiv-border);
        background: var(--aiv-surface);
        color: var(--aiv-text);
        cursor: pointer;
        transition: border-color var(--aiv-motion-fast) var(--aiv-ease-standard),
          background var(--aiv-motion-fast) var(--aiv-ease-standard);
      }
      .intent-card:hover {
        border-color: var(--aiv-border-strong);
        background: var(--aiv-surface-alt);
      }
      .intent-card.active {
        border-color: var(--aiv-primary);
        background: var(--aiv-primary-soft);
      }
      .intent-card strong {
        display: block;
        font-size: 0.92rem;
      }
      .intent-card span {
        display: block;
        font-size: 0.8rem;
        color: var(--aiv-text-muted);
        margin-top: 2px;
      }
      .update-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .update-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 12px;
        border: 1px solid var(--aiv-border);
        border-radius: 8px;
      }
      .preview-box {
        padding: 16px;
        border-radius: var(--aiv-radius);
        background: var(--aiv-surface-alt);
        border: 1px solid var(--aiv-border);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .emb-groups {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .emb-group {
        background: var(--aiv-surface);
        border: 1px solid var(--aiv-border);
        border-radius: 8px;
        padding: 8px 12px;
      }
      .emb-group summary {
        cursor: pointer;
        font-weight: 600;
        font-size: 0.84rem;
      }
      .emb-list {
        margin: 8px 0 2px;
        padding-left: 18px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 0.82rem;
      }
    `,
  ],
})
export class ImportResourceComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  private readonly router = inject(Router);

  readonly intent = signal<'new' | 'update'>('new');
  readonly mode = signal<'zip' | 'dir' | 'author'>('zip');
  readonly busy = signal(false);
  readonly errorMsg = signal('');
  readonly uploadedFiles = signal<readonly File[]>([]);
  readonly zipPreview = signal<Record<string, unknown> | null>(null);
  readonly existingResources = signal<ResourceRecord[]>([]);

  organizationId = '';
  displayName = '';
  syncPolicy: SyncPolicy = 'remote-authorized';
  directoryPath = '';

  authorType: ResourceType = 'skill';
  authorVersion = '1.0.0';
  authorMarkdown = '';

  constructor() {
    this.applyTemplate();
    // Auto-bind organizationId once organizations load asynchronously
    effect(() => {
      const orgs = this.api.organizations();
      const active = this.api.activeOrgId();
      if (!this.organizationId && orgs.length > 0) {
        this.organizationId = active || orgs[0].id;
      }
    });
  }

  ngOnInit(): void {
    void this.loadExisting();
  }

  private async loadExisting(): Promise<void> {
    try {
      const orgId = this.api.activeOrgId() ?? undefined;
      this.existingResources.set(await this.api.listResources({ organizationId: orgId }));
    } catch {
      // ignore
    }
  }

  openUpdateWizard(resourceId: string): void {
    void this.router.navigate(['/resource', resourceId], {
      queryParams: { action: 'upload-version' },
    });
  }

  async onZipFilesChanged(files: readonly File[] | null): Promise<void> {
    const list = files ?? [];
    this.uploadedFiles.set(list);
    this.zipPreview.set(null);
    this.errorMsg.set('');
    if (list.length === 0) return;
    await this.inspectFile(list[0]);
  }

  async reInspectCurrentZip(): Promise<void> {
    const f = this.uploadedFiles()[0];
    if (f) await this.inspectFile(f);
  }

  private async inspectFile(file: File): Promise<void> {
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      const preview = await this.api.inspectZip(file, this.organizationId || undefined);
      this.zipPreview.set(preview);
    } catch (err) {
      this.errorMsg.set(this.extractError(err));
    } finally {
      this.busy.set(false);
    }
  }

  async confirmZipImport(): Promise<void> {
    const file = this.uploadedFiles()[0];
    if (!file || !this.organizationId) return;
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      const res = await this.api.importZip({
        file,
        organizationId: this.organizationId,
        displayName: this.displayName.trim() || undefined,
        syncPolicy: this.syncPolicy,
      });
      await this.router.navigate(['/resource', res.resource.id]);
    } catch (err) {
      this.errorMsg.set(this.extractError(err));
    } finally {
      this.busy.set(false);
    }
  }

  async importDir(): Promise<void> {
    if (!this.directoryPath.trim() || !this.organizationId) return;
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      const res = await this.api.importDirectory({
        organizationId: this.organizationId,
        directoryPath: this.directoryPath.trim(),
        displayName: this.displayName.trim() || undefined,
        syncPolicy: this.syncPolicy,
      });
      await this.router.navigate(['/resource', res.resource.id]);
    } catch (err) {
      this.errorMsg.set(this.extractError(err));
    } finally {
      this.busy.set(false);
    }
  }

  async createDirect(): Promise<void> {
    if (!this.organizationId || !this.authorMarkdown.trim()) return;
    this.busy.set(true);
    this.errorMsg.set('');
    try {
      const res = await this.api.createResource({
        organizationId: this.organizationId,
        type: this.authorType,
        displayName: this.displayName.trim() || `Nuevo ${this.authorType}`,
        version: this.authorVersion.trim() || '1.0.0',
        contentMarkdown: this.authorMarkdown,
        syncPolicy: this.syncPolicy,
      });
      await this.router.navigate(['/resource', res.resource.id]);
    } catch (err) {
      this.errorMsg.set(this.extractError(err));
    } finally {
      this.busy.set(false);
    }
  }

  applyTemplate(): void {
    const templates: Record<ResourceType, string> = {
      skill: `---\nname: mi-nueva-skill\ndescription: Describe qué hace esta skill y cuándo debe utilizarse.\nlicense: MIT\nmetadata:\n  author: local\n  version: "1.0.0"\n---\n\n# Mi Nueva Skill\n\n## Instrucciones\n1. Paso uno\n2. Paso dos\n`,
      archetype: `---\nname: mi-arquetipo\ndescription: Perspectiva profesional especializada.\nversion: 1.0.0\ncategory: engineering\nmode: prompt-perspective\nresponsibilities:\n  - Responsabilidad principal\nrestrictions:\n  - Restricción clave\n---\n\n# Arquetipo\n\nDefine criterios de decisión y principios.\n`,
      rule: `---\nname: mi-regla\ndescription: Política o convención técnica obligatoria.\nversion: 1.0.0\nenforcement: mandatory\nauthority: team-governance\nscope: workspace\n---\n\n# Regla\n\nDescribe qué exige la regla y cómo validarla.\n`,
      knowledge: `---\nname: mi-conocimiento\ndescription: Guía de referencia reutilizable.\nversion: 1.0.0\ndomain: engineering\n---\n\n# Conocimiento\n\nDocumentación técnica estructurada.\n`,
    };
    this.authorMarkdown = templates[this.authorType];
  }

  duplicates(p: Record<string, unknown>): DuplicateMatchInfo[] {
    return Array.isArray(p['duplicates']) ? (p['duplicates'] as DuplicateMatchInfo[]) : [];
  }

  hasImmutableConflict(p: Record<string, unknown>): boolean {
    return this.duplicates(p).some((d) => d.kind === 'immutable-conflict');
  }

  embeddedGroups(p: Record<string, unknown>) {
    const items = Array.isArray(p['embeddedResources'])
      ? (p['embeddedResources'] as { category: string; name: string; description: string; relativePath: string }[])
      : [];
    const labels: Record<string, string> = {
      archetype: 'Arquetipos',
      rule: 'Reglas',
      knowledge: 'Conocimiento',
      workflow: 'Workflows',
      mcp: 'Configuración MCP',
    };
    return ['archetype', 'rule', 'knowledge', 'workflow', 'mcp']
      .map((cat) => ({ category: cat, label: labels[cat], items: items.filter((i) => i.category === cat) }))
      .filter((g) => g.items.length > 0);
  }

  typeMeta(type: string) {
    return getResourceTypePresentation(type);
  }

  syncLabel(policy: string): string {
    return getSyncPolicyPresentation(policy).label;
  }

  str(v: unknown): string {
    return String(v ?? '');
  }

  asList(v: unknown): string[] {
    return Array.isArray(v) ? v.map(String) : [];
  }

  private extractError(err: unknown): string {
    const e = err as { error?: { error?: { message?: string } }; message?: string };
    return e?.error?.error?.message || e?.message || 'Error al procesar el recurso.';
  }
}
