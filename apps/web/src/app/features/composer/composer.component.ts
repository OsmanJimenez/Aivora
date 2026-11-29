import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeCopyButton } from '@osmanjimenez/atralume/copy-button';
import type {
  AgentClientInfo,
  CompiledPromptResult,
  ComposerResourceSelection,
  InstallationRecord,
  LocalProject,
  PromptOutputMode,
  ResourceRecord,
  RuleEnforcement,
} from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-composer',
  standalone: true,
  imports: [FormsModule, AtralumeButton, AtralumeBadge, AtralumeCopyButton],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>Task Composer & Prompt Compiler</h1>
          <p>
            Compila tareas contextualizadas combinando Skills, Arquetipos, Reglas y Conocimiento reales con optimización de contexto.
          </p>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="aiv-banner-error">{{ errorMsg() }}</div>
      }

      <div class="composer-grid">
        <!-- Columna izquierda: Configuración y Selección real de recursos -->
        <section class="aiv-card" style="display: flex; flex-direction: column; gap: 14px;">
          <h3 style="margin: 0;">1. Contexto de la Tarea</h3>
          <div class="aiv-grid-2">
            <div class="aiv-field">
              <label class="aiv-label">Agente objetivo</label>
              <select class="aiv-select" [(ngModel)]="agentId">
                @for (a of agents(); track a.id) {
                  <option [value]="a.id">{{ a.name }}</option>
                }
              </select>
            </div>
            <div class="aiv-field">
              <label class="aiv-label">Modo de compilación</label>
              <select class="aiv-select" [(ngModel)]="mode">
                <option value="compact">Compact (referencias a skills instaladas)</option>
                <option value="standard">Standard (resúmenes + reglas obligatorias completas)</option>
                <option value="standalone">Standalone (contexto completo autocontenido)</option>
              </select>
            </div>
          </div>

          <div class="aiv-field">
            <label class="aiv-label">Proyecto (opcional)</label>
            <select class="aiv-select" [(ngModel)]="selectedProjectId">
              <option value="">Sin proyecto específico</option>
              @for (p of projects(); track p.id) {
                <option [value]="p.id">{{ p.name }}</option>
              }
            </select>
          </div>

          <div class="aiv-field">
            <label class="aiv-label">Objetivo principal</label>
            <input class="aiv-input" [(ngModel)]="objective" placeholder="Ej. Diseñar e implementar módulo de reportes" />
          </div>

          <div class="aiv-field">
            <label class="aiv-label">Requerimiento detallado</label>
            <textarea class="aiv-textarea" [(ngModel)]="requirement" placeholder="Describe qué necesitas construir, corregir o analizar..."></textarea>
          </div>

          <div class="aiv-field">
            <label class="aiv-label">Criterios de aceptación (uno por línea)</label>
            <textarea class="aiv-textarea" style="min-height: 80px;" [(ngModel)]="criteriaText" placeholder="Cumple accesibilidad AA&#10;No rompe contratos existentes"></textarea>
          </div>

          <h3 style="margin: 6px 0 0;">2. Seleccionar Recursos Reales ({{ selectedIds().size }} seleccionados)</h3>
          <div class="resource-picker">
            @for (r of resources(); track r.id) {
              <label class="picker-item" [class.selected]="selectedIds().has(r.id)">
                <input
                  type="checkbox"
                  [checked]="selectedIds().has(r.id)"
                  (change)="toggleResource(r.id)"
                />
                <div style="flex: 1;">
                  <div class="aiv-row" style="gap: 6px;">
                    <strong>{{ r.displayName }}</strong>
                    <atr-badge tone="neutral" appearance="outlined" size="small">{{ r.type }}</atr-badge>
                    <span class="aiv-mono aiv-muted" style="font-size: 0.75rem;">v{{ r.latestVersion }}</span>
                  </div>
                  <div class="aiv-muted" style="font-size: 0.78rem;">{{ r.description }}</div>
                </div>
              </label>
            }
          </div>

          <div class="aiv-row">
            <button type="button" atrButton appearance="filled" size="small" [disabled]="!objective.trim()" (click)="compile()">
              Compilar Prompt
            </button>
            <button type="button" atrButton appearance="outlined" size="small" [disabled]="!objective.trim()" (click)="saveAsTemplate()">
              Guardar como plantilla
            </button>
          </div>
        </section>

        <!-- Columna derecha: Resultado compilado -->
        <section class="aiv-card" style="display: flex; flex-direction: column; gap: 12px;">
          <div class="aiv-between">
            <h3 style="margin: 0;">Prompt Compilado</h3>
            @if (compiled(); as c) {
              <div class="aiv-row">
                <atr-badge tone="info" appearance="soft" size="small">
                  ~{{ c.estimatedTokens }} tokens estimados
                </atr-badge>
                <button type="button" atrCopyButton [text]="c.prompt" size="small">Copiar prompt</button>
              </div>
            }
          </div>

          @if (compiled(); as c) {
            @if (c.warnings.length > 0) {
              <div class="aiv-banner-warn">
                @for (w of c.warnings; track w) { <div>{{ w }}</div> }
              </div>
            }
            <pre class="aiv-diff-box" style="white-space: pre-wrap; max-height: 620px;">{{ c.prompt }}</pre>
          } @else {
            <p class="aiv-muted">
              Selecciona tus Skills, Arquetipos, Reglas y Conocimiento a la izquierda y pulsa <strong>Compilar Prompt</strong> para generar la especificación estructurada sin consumir inferencia externa.
            </p>
          }
        </section>
      </div>
    </div>
  `,
  styles: [
    `
      .composer-grid {
        display: grid;
        grid-template-columns: 1.05fr 0.95fr;
        gap: 18px;
        align-items: start;
      }
      @media (max-width: 980px) {
        .composer-grid {
          grid-template-columns: 1fr;
        }
      }
      .resource-picker {
        max-height: 260px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding-right: 4px;
      }
      .picker-item {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid var(--aiv-border);
        cursor: pointer;
      }
      .picker-item.selected {
        border-color: var(--aiv-primary);
        background: var(--aiv-primary-soft);
      }
    `,
  ],
})
export class ComposerComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  readonly resources = signal<ResourceRecord[]>([]);
  readonly projects = signal<LocalProject[]>([]);
  readonly agents = signal<AgentClientInfo[]>([]);
  readonly installations = signal<InstallationRecord[]>([]);
  readonly selectedIds = signal<Set<string>>(new Set());
  readonly compiled = signal<(CompiledPromptResult & { historyId: string }) | null>(null);
  readonly errorMsg = signal('');

  agentId = 'kiro';
  mode: PromptOutputMode = 'standard';
  selectedProjectId = '';
  objective = '';
  requirement = '';
  criteriaText = '';

  readonly selectedResources = computed(() =>
    this.resources().filter((r) => this.selectedIds().has(r.id))
  );

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const orgId = this.api.activeOrgId() ?? undefined;
    const [resources, projects, agents, installations] = await Promise.all([
      this.api.listResources({ organizationId: orgId }),
      this.api.listProjects(orgId),
      this.api.listAgents(),
      this.api.listInstallations(),
    ]);
    this.resources.set(resources);
    this.projects.set(projects);
    this.agents.set(agents);
    this.installations.set(installations);
  }

  toggleResource(id: string): void {
    const next = new Set(this.selectedIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedIds.set(next);
  }

  private buildSelection(r: ResourceRecord): ComposerResourceSelection {
    const inst = this.installations().find(
      (i) =>
        i.resourceId === r.id &&
        i.agentId === this.agentId &&
        (!this.selectedProjectId || i.projectId === this.selectedProjectId || i.scope === 'global')
    );
    return {
      resourceId: r.id,
      slug: r.slug,
      displayName: r.displayName,
      type: r.type,
      version: r.latestVersion,
      installedForTarget: Boolean(inst),
      installedPath: inst?.targetPath,
      enforcement: r.metadata.enforcement as RuleEnforcement | undefined,
      summary: r.description || r.displayName,
    };
  }

  async compile(): Promise<void> {
    this.errorMsg.set('');
    const org = this.api.activeOrganization() ?? this.api.organizations()[0];
    if (!org) {
      this.errorMsg.set('Crea primero una organización para compilar tareas.');
      return;
    }

    const sel = this.selectedResources().map((r) => this.buildSelection(r));
    const proj = this.projects().find((p) => p.id === this.selectedProjectId);

    try {
      const result = await this.api.compileComposition({
        organizationId: org.id,
        organizationName: org.name,
        projectIds: proj ? [proj.id] : [],
        projectNames: proj ? [proj.name] : [],
        agentId: this.agentId,
        objective: this.objective,
        requirement: this.requirement,
        scope: proj ? `Proyecto ${proj.name}` : 'General',
        acceptanceCriteria: this.criteriaText.split(/\r?\n/).filter((l) => l.trim()),
        outputFormat: 'Respuesta estructurada con evidencia de archivos modificados y validaciones.',
        mode: this.mode,
        skills: sel.filter((s) => s.type === 'skill'),
        archetypes: sel.filter((s) => s.type === 'archetype'),
        rules: sel.filter((s) => s.type === 'rule'),
        knowledge: sel.filter((s) => s.type === 'knowledge'),
        mcpServers: [],
        validations: ['Compilación limpia sin errores', 'Criterios de aceptación verificados'],
      });
      this.compiled.set(result);
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async saveAsTemplate(): Promise<void> {
    const org = this.api.activeOrganization() ?? this.api.organizations()[0];
    if (!org) return;
    const sel = this.selectedResources().map((r) => this.buildSelection(r));
    await this.api.saveTemplate({
      name: this.objective,
      description: `Plantilla (${this.mode}) para ${this.agentId}`,
      organizationId: org.id,
      specification: {
        organizationId: org.id,
        organizationName: org.name,
        projectIds: [],
        projectNames: [],
        agentId: this.agentId,
        objective: this.objective,
        defaultRequirement: this.requirement,
        defaultAcceptanceCriteria: this.criteriaText.split(/\r?\n/).filter(Boolean),
        scope: 'General',
        outputFormat: '',
        mode: this.mode,
        skills: sel.filter((s) => s.type === 'skill'),
        archetypes: sel.filter((s) => s.type === 'archetype'),
        rules: sel.filter((s) => s.type === 'rule'),
        knowledge: sel.filter((s) => s.type === 'knowledge'),
        mcpServers: [],
        validations: [],
        variables: [],
      },
    });
  }
}
