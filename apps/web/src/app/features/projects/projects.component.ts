import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import type { LocalProject } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-projects',
  standalone: true,
  imports: [FormsModule, AtralumeButton, AtralumeBadge],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>Proyectos Locales</h1>
          <p>
            Los proyectos y rutas físicas permanecen exclusivamente en este dispositivo y nunca se sincronizan con Cloudflare.
          </p>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="aiv-banner-error">{{ errorMsg() }}</div>
      }

      <div class="aiv-grid-2">
        <section class="aiv-card">
          <h3 style="margin-top: 0;">Registrar proyecto</h3>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            <div class="aiv-field">
              <label class="aiv-label">Ruta absoluta del proyecto</label>
              <input class="aiv-input aiv-mono" [(ngModel)]="rootPath" placeholder="C:\Users\...\mi-proyecto" />
            </div>
            <div class="aiv-field">
              <label class="aiv-label">Nombre visible (opcional)</label>
              <input class="aiv-input" [(ngModel)]="projectName" placeholder="Se usa el nombre de la carpeta" />
            </div>
            <div class="aiv-field">
              <label class="aiv-label">Organización</label>
              <select class="aiv-select" [(ngModel)]="organizationId">
                @for (org of api.organizations(); track org.id) {
                  <option [value]="org.id">{{ org.name }}</option>
                }
              </select>
            </div>
            <div>
              <button
                type="button"
                atrButton
                appearance="filled"
                size="small"
                [disabled]="!rootPath.trim() || !organizationId"
                (click)="register()"
              >
                Registrar proyecto
              </button>
            </div>
          </div>
        </section>

        <section class="aiv-card">
          <h3 style="margin-top: 0;">Descubrir repositorios Git en una carpeta</h3>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            <div class="aiv-field">
              <label class="aiv-label">Carpeta contenedora (profundidad máx. 2)</label>
              <input class="aiv-input aiv-mono" [(ngModel)]="scanDir" placeholder="C:\Users\...\Projectos" />
            </div>
            <div>
              <button type="button" atrButton appearance="outlined" size="small" [disabled]="!scanDir.trim()" (click)="discover()">
                Escanear repositorios
              </button>
            </div>
            @for (d of discovered(); track d.rootPath) {
              <div class="aiv-between" style="padding: 8px 0; border-bottom: 1px solid var(--aiv-border);">
                <div>
                  <strong>{{ d.name }}</strong>
                  <div class="aiv-mono aiv-muted" style="font-size: 0.75rem;">{{ d.rootPath }}</div>
                </div>
                <button type="button" atrButton appearance="outlined" size="small" (click)="quickRegister(d)">
                  Vincular
                </button>
              </div>
            }
          </div>
        </section>
      </div>

      <div class="aiv-grid-3">
        @for (p of projects(); track p.id) {
          <article class="aiv-card" style="display: flex; flex-direction: column; gap: 8px;">
            @if (editingId() === p.id) {
              <div class="aiv-field">
                <label class="aiv-label">Nombre</label>
                <input class="aiv-input" [(ngModel)]="editName" />
              </div>
              <div class="aiv-field">
                <label class="aiv-label">Ruta local</label>
                <input class="aiv-input aiv-mono" [(ngModel)]="editRootPath" />
              </div>
              <div class="aiv-field">
                <label class="aiv-label">Organización</label>
                <select class="aiv-select" [(ngModel)]="editOrgId">
                  @for (org of api.organizations(); track org.id) {
                    <option [value]="org.id">{{ org.name }}</option>
                  }
                </select>
              </div>
              <div class="aiv-row">
                <button type="button" atrButton appearance="filled" size="small" (click)="saveEdit(p.id)">Guardar</button>
                <button type="button" atrButton appearance="text" size="small" (click)="editingId.set(null)">Cancelar</button>
              </div>
            } @else {
              <div class="aiv-between">
                <strong>{{ p.name }}</strong>
                <atr-badge [tone]="p.isGitRepo ? 'info' : 'neutral'" appearance="soft" size="small">
                  {{ p.isGitRepo ? 'Git: ' + (p.gitBranch || 'HEAD') : 'Sin Git' }}
                </atr-badge>
              </div>
              <div class="aiv-mono aiv-muted" style="font-size: 0.76rem; word-break: break-all;">{{ p.rootPath }}</div>
              <div class="aiv-row">
                @for (tech of p.technologies; track tech) {
                  <atr-badge tone="neutral" appearance="outlined" size="small">{{ tech }}</atr-badge>
                }
              </div>
              <div class="aiv-between" style="margin-top: auto; padding-top: 8px; border-top: 1px solid var(--aiv-border);">
                <span class="aiv-muted" style="font-size: 0.8rem;">{{ p.installationCount }} instalación(es)</span>
                <div class="aiv-row" style="gap: 4px;">
                  <button type="button" atrButton appearance="outlined" size="small" (click)="startEdit(p)">Editar</button>
                  <button type="button" atrButton appearance="text" size="small" (click)="unlink(p.id)">Desvincular</button>
                </div>
              </div>
            }
          </article>
        }
      </div>
    </div>
  `,
})
export class ProjectsComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  readonly projects = signal<LocalProject[]>([]);
  readonly discovered = signal<{ name: string; rootPath: string; technologies: string[] }[]>([]);
  readonly errorMsg = signal('');
  readonly editingId = signal<string | null>(null);

  rootPath = '';
  projectName = '';
  scanDir = '';
  organizationId = this.api.activeOrgId() ?? this.api.organizations()[0]?.id ?? '';

  editName = '';
  editRootPath = '';
  editOrgId = '';

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.projects.set(await this.api.listProjects());
    if (!this.organizationId && this.api.organizations().length > 0) {
      this.organizationId = this.api.organizations()[0].id;
    }
  }

  async register(): Promise<void> {
    this.errorMsg.set('');
    try {
      await this.api.registerProject({
        name: this.projectName || undefined,
        rootPath: this.rootPath,
        organizationId: this.organizationId,
      });
      this.rootPath = '';
      this.projectName = '';
      await this.load();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async discover(): Promise<void> {
    this.errorMsg.set('');
    try {
      this.discovered.set(await this.api.discoverProjects(this.scanDir));
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async quickRegister(item: { name: string; rootPath: string }): Promise<void> {
    if (!this.organizationId) {
      this.errorMsg.set('Crea o selecciona primero una organización.');
      return;
    }
    this.errorMsg.set('');
    try {
      await this.api.registerProject({
        name: item.name,
        rootPath: item.rootPath,
        organizationId: this.organizationId,
      });
      await this.load();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  startEdit(p: LocalProject): void {
    this.editingId.set(p.id);
    this.editName = p.name;
    this.editRootPath = p.rootPath;
    this.editOrgId = p.organizationId;
  }

  async saveEdit(id: string): Promise<void> {
    this.errorMsg.set('');
    try {
      await this.api.updateProject(id, {
        name: this.editName,
        rootPath: this.editRootPath,
        organizationId: this.editOrgId,
      });
      this.editingId.set(null);
      await this.load();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async unlink(id: string): Promise<void> {
    await this.api.unlinkProject(id);
    await this.load();
  }
}
