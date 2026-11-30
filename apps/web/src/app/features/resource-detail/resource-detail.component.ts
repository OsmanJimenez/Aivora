import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeTooltip } from '@osmanjimenez/atralume/tooltip';
import { AtralumeCopyButton } from '@osmanjimenez/atralume/copy-button';
import type {
  AgentClientInfo,
  BatchInstallationPlan,
  BatchInstallationResult,
  DiffReport,
  EmbeddedResourceItem,
  LocalProject,
  ResourceDiagnosticReport,
  ResourceFileEntry,
} from '@aivora/contracts';
import { AivoraApiService, type ResourceDetailPayload } from '../../core/aivora-api.service';
import {
  formatBytes,
  getClassificationLabel,
  getConsistencyStatePresentation,
  getInstallationStatusPresentation,
  getResourceTypePresentation,
  getSyncPolicyPresentation,
} from '../../core/presentation/labels';
import { AgentTagComponent } from '../../shared/agent-tag.component';
import { BannerComponent } from '../../shared/banner.component';
import { VersionUploadWizardComponent } from './version-upload-wizard.component';

interface FileTreeNode {
  name: string;
  path: string;
  isDir: boolean;
  depth: number;
  sizeBytes?: number;
  file?: ResourceFileEntry;
  children: FileTreeNode[];
}

function buildFileTree(files: ResourceFileEntry[]): FileTreeNode[] {
  const root: FileTreeNode[] = [];
  const dirMap = new Map<string, FileTreeNode>();

  const getOrCreateDir = (parts: string[]): FileTreeNode[] => {
    let currentChildren = root;
    let accum = '';
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      accum = accum ? `${accum}/${seg}` : seg;
      let node = dirMap.get(accum);
      if (!node) {
        node = {
          name: seg,
          path: accum,
          isDir: true,
          depth: i,
          children: [],
        };
        dirMap.set(accum, node);
        currentChildren.push(node);
      }
      currentChildren = node.children;
    }
    return currentChildren;
  };

  for (const f of files) {
    const parts = f.relativePath.split('/');
    const fileName = parts.pop() ?? f.relativePath;
    const parentChildren = parts.length > 0 ? getOrCreateDir(parts) : root;
    parentChildren.push({
      name: fileName,
      path: f.relativePath,
      isDir: false,
      depth: parts.length,
      sizeBytes: f.sizeBytes,
      file: f,
      children: [],
    });
  }

  const sortNodes = (nodes: FileTreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const n of nodes) {
      if (n.isDir) sortNodes(n.children);
    }
  };
  sortNodes(root);
  return root;
}

@Component({
  selector: 'aivora-resource-detail',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeTooltip,
    AtralumeCopyButton,
    AgentTagComponent,
    BannerComponent,
    VersionUploadWizardComponent,
  ],
  template: `
    <div class="aiv-page">
      @if (detail(); as d) {
        <!-- Cabecera compacta y clara -->
        <header class="detail-header">
          <div class="detail-title-col">
            <div class="aiv-row" style="gap: 8px; margin-bottom: 4px;">
              <a routerLink="/marketplace" class="back-link">← Marketplace</a>
              <atr-badge [tone]="typeMeta(d.resource.type).tone" appearance="soft" size="small">
                {{ typeMeta(d.resource.type).label }}
              </atr-badge>
              <atr-badge tone="neutral" appearance="outlined" size="small">v{{ selectedVersion() }}</atr-badge>
              <atr-badge [tone]="syncMeta(d.resource.syncPolicy).tone" appearance="soft" size="small">
                {{ syncMeta(d.resource.syncPolicy).label }}
              </atr-badge>
            </div>
            <h1>{{ d.resource.displayName }}</h1>
            <p class="detail-desc">{{ d.resource.description || 'Sin descripción declarada.' }}</p>
          </div>

          <div class="detail-actions">
            <button
              type="button"
              atrButton
              appearance="filled"
              size="small"
              (click)="activeTab.set('installations')"
            >
              <atr-icon name="download" size="small" />
              <span>{{ d.installations.length > 0 ? 'Administrar instalaciones' : 'Instalar' }}</span>
            </button>
            <button
              type="button"
              atrButton
              appearance="outlined"
              size="small"
              (click)="showVersionWizard.set(true)"
            >
              <atr-icon name="upload-cloud" size="small" />
              <span>Cargar nueva versión</span>
            </button>
            <button
              type="button"
              atrButton
              appearance="outlined"
              size="small"
              (click)="toggleSyncPolicy()"
            >
              <atr-icon name="refresh" size="small" />
              <span>{{ d.resource.syncPolicy === 'local-only' ? 'Autorizar sincronización' : 'Cambiar a solo local' }}</span>
            </button>
            <button
              type="button"
              atrIconButton
              appearance="outlined"
              size="small"
              atrTooltip="Abrir copia editable para desarrollo"
              tooltipId="tt-res-dev"
              aria-label="Abrir copia editable para desarrollo"
              (click)="openForDev()"
            >
              <atr-icon name="code" size="small" />
            </button>
            <button
              type="button"
              atrIconButton
              appearance="outlined"
              size="small"
              atrTooltip="Exportar esta versión en ZIP"
              tooltipId="tt-res-export"
              aria-label="Exportar esta versión en ZIP"
              (click)="exportZip(d.resource.id)"
            >
              <atr-icon name="archive" size="small" />
            </button>
            <button
              type="button"
              atrIconButton
              appearance="standard"
              size="small"
              class="danger-btn"
              atrTooltip="Eliminar recurso de la biblioteca"
              tooltipId="tt-res-delete"
              aria-label="Eliminar recurso de la biblioteca"
              (click)="deleteResource()"
            >
              <atr-icon name="trash" size="small" />
            </button>
          </div>
        </header>

        @if (showVersionWizard()) {
          <aiv-version-upload-wizard
            [resource]="d.resource"
            (closed)="showVersionWizard.set(false)"
            (completed)="onVersionWizardCompleted($event)"
          />
        }

        @if (message()) {
          <aiv-banner tone="info" [dismissible]="true" (dismissed)="message.set('')">{{ message() }}</aiv-banner>
        }
        @if (errorMsg()) {
          <aiv-banner tone="error" [dismissible]="true" (dismissed)="errorMsg.set('')">{{ errorMsg() }}</aiv-banner>
        }

        <!-- Barra de pestañas limpia estilo GitHub/VS Code (sin redundancia con botón Instalar) -->
        <nav class="tab-bar" role="tablist" aria-label="Secciones del recurso">
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'overview'" (click)="activeTab.set('overview')">
            Resumen
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'files'" (click)="activeTab.set('files')">
            Contenido y Archivos <span class="tab-count">{{ versionFiles().length }}</span>
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'relations'" (click)="activeTab.set('relations')">
            Relaciones <span class="tab-count">{{ d.relations.outgoing.length + d.relations.incoming.length }}</span>
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'installations'" (click)="activeTab.set('installations')">
            Instalaciones <span class="tab-count">{{ d.installations.length }}</span>
          </button>
          <button type="button" role="tab" class="tab-btn" [class.active]="activeTab() === 'versions'" (click)="activeTab.set('versions')">
            Versiones <span class="tab-count">{{ d.versions.length }}</span>
          </button>
        </nav>

        <!-- TAB 1: RESUMEN + RECURSOS INCLUIDOS INDIVIDUALES -->
        @if (activeTab() === 'overview') {
          <div class="overview-layout">
            <section class="aiv-card">
              <h3 class="sec-title">Identidad y Procedencia</h3>
              <dl class="meta-grid">
                <dt>ID técnico</dt><dd class="aiv-mono">{{ d.resource.slug }}</dd>
                <dt>Tipo</dt><dd>{{ typeMeta(d.resource.type).label }}</dd>
                <dt>Versión actual</dt><dd>v{{ d.resource.latestVersion }}</dd>
                <dt>Licencia</dt><dd>{{ d.resource.license }}</dd>
                <dt>Clasificación</dt><dd>{{ classificationLabel(d.resource.classification) }}</dd>
                <dt>Sincronización</dt><dd>{{ syncMeta(d.resource.syncPolicy).label }}</dd>
                <dt>Procedencia</dt><dd class="aiv-mono">{{ d.resource.provenance }}</dd>
                <dt>Compatibilidad</dt><dd>{{ d.resource.compatibility || 'Agnóstico' }}</dd>
              </dl>

              @if (hasChangelog()) {
                <div style="margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--aiv-border);">
                  <button type="button" atrButton appearance="outlined" size="small" (click)="openFileByPath('CHANGELOG.md')">
                    <atr-icon name="history" size="small" />
                    <span>Ver CHANGELOG.md</span>
                  </button>
                </div>
              }

              @if (diagnostic(); as diag) {
                <div style="margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--aiv-border); display: flex; flex-direction: column; gap: 10px;">
                  <div class="aiv-between">
                    <h3 class="sec-title" style="margin: 0;">Diagnóstico y Respaldo ZIP</h3>
                    <atr-badge [tone]="consistencyMeta(diag.consistencyState).tone" appearance="soft" size="small">
                      {{ consistencyMeta(diag.consistencyState).label }}
                    </atr-badge>
                  </div>
                  <dl class="meta-grid">
                    <dt>Integridad local</dt>
                    <dd>{{ diag.local.integrityVerified ? 'Verificada (' + diag.local.presentFiles + '/' + diag.local.expectedFiles + ' archivos)' : 'Incompleta (' + diag.local.missingFiles.length + ' faltantes)' }}</dd>
                    <dt>Respaldo ZIP remoto</dt>
                    <dd>{{ diag.remote.hasArchive ? 'Confirmado (v' + diag.remote.version + ', ' + fmtBytes(diag.remote.archiveSize) + ')' : 'Sin paquete ZIP confirmado' }}</dd>
                    <dt>Última recuperación verificada</dt>
                    <dd>{{ diag.remote.lastRecoveryVerifiedAt ? formatDiagDate(diag.remote.lastRecoveryVerifiedAt) : 'Pendiente' }}</dd>
                  </dl>
                  @if (diag.recommendedAction) {
                    <p class="aiv-muted" style="margin: 0; font-size: 0.78rem;">{{ diag.recommendedAction }}</p>
                  }
                  <div class="aiv-row" style="flex-wrap: wrap; gap: 6px;">
                    <button type="button" atrButton appearance="outlined" size="small" (click)="runVerifyLocal()">
                      <atr-icon name="shield" size="small" />
                      <span>Verificar local</span>
                    </button>
                    <button type="button" atrButton appearance="outlined" size="small" (click)="runVerifyRemote()">
                      <atr-icon name="check-circle" size="small" />
                      <span>Verificar respaldo remoto</span>
                    </button>
                    <button type="button" atrButton appearance="outlined" size="small" (click)="runRetryPush()">
                      <atr-icon name="arrow-up" size="small" />
                      <span>Reintentar subida</span>
                    </button>
                    <a [routerLink]="['/logs']" [queryParams]="{ resourceId: d.resource.id }" atrButton appearance="text" size="small">
                      <atr-icon name="activity" size="small" />
                      <span>Ver logs</span>
                    </a>
                  </div>
                </div>
              }
            </section>

            <section class="aiv-card">
              <div class="aiv-between" style="margin-bottom: 10px;">
                <h3 class="sec-title" style="margin: 0;">Recursos Incluidos ({{ d.embeddedResources.length }})</h3>
                <div class="aiv-row" style="gap: 8px;">
                  @if (d.embeddedResources.length > 4) {
                    <input
                      type="search"
                      class="aiv-input"
                      style="height: 28px; width: 200px; font-size: 0.78rem;"
                      placeholder="Filtrar incluidos..."
                      [ngModel]="embeddedFilter()"
                      (ngModelChange)="embeddedFilter.set($event)"
                    />
                  }
                  <button type="button" atrButton appearance="text" size="small" (click)="activeTab.set('files')">
                    Explorar archivos →
                  </button>
                </div>
              </div>

              @if (extractedResource(); as ext) {
                <div class="aiv-banner-info aiv-between" style="margin-bottom: 10px;">
                  <span>
                    Extraído como recurso independiente: <strong>{{ ext.displayName }}</strong>
                    (<code class="aiv-mono">{{ ext.namespace }}/{{ ext.slug }}</code> v{{ ext.latestVersion }})
                  </span>
                  <a [routerLink]="['/resource', ext.id]" atrButton appearance="filled" size="small">
                    Abrir recurso
                  </a>
                </div>
              }

              @if (embeddedGroups().length === 0) {
                <p class="aiv-muted" style="margin: 0;">
                  No hay sub-recursos embebidos que coincidan con el filtro actual.
                </p>
              } @else {
                <div class="embedded-sections">
                  @for (g of embeddedGroups(); track g.category) {
                    <details class="emb-details" open>
                      <summary class="emb-summary">
                        <span>{{ g.label }}</span>
                        <span class="tab-count">{{ g.items.length }}</span>
                      </summary>
                      <div class="emb-list-rows">
                        @for (item of g.items; track item.relativePath) {
                          <div class="emb-list-row">
                            <button type="button" class="emb-row-main" (click)="openFileByPath(item.relativePath)">
                              <div class="aiv-row" style="gap: 6px;">
                                <strong>{{ item.name }}</strong>
                                <span class="aiv-mono aiv-muted" style="font-size: 0.72rem;">{{ item.relativePath }}</span>
                              </div>
                              @if (item.description) {
                                <div class="emb-item-desc">{{ item.description }}</div>
                              }
                            </button>
                            <div class="aiv-row" style="gap: 6px; flex-shrink: 0;">
                              <span class="aiv-muted" style="font-size: 0.72rem; white-space: nowrap;">
                                {{ formatSize(item.sizeBytes) }}
                              </span>
                              @if (item.category === 'archetype' || item.category === 'rule' || item.category === 'knowledge') {
                                <button
                                  type="button"
                                  atrIconButton
                                  appearance="standard"
                                  size="small"
                                  atrTooltip="Extraer como recurso independiente reutilizable"
                                  [tooltipId]="'tt-extract-' + $index"
                                  aria-label="Extraer como recurso independiente"
                                  (click)="extractEmbedded(item)"
                                >
                                  <atr-icon name="extract" size="small" />
                                </button>
                              }
                            </div>
                          </div>
                        }
                      </div>
                    </details>
                  }
                </div>
              }
            </section>
          </div>
        }

        <!-- TAB 2: EXPLORADOR JERÁRQUICO + VISOR MARKDOWN / CÓDIGO -->
        @if (activeTab() === 'files') {
          <div class="explorer-split">
            <aside class="explorer-pane">
              <div class="explorer-head">
                <div class="explorer-search-wrap">
                  <atr-icon name="search" size="small" class="exp-search-icon" />
                  <input
                    type="search"
                    class="exp-search"
                    placeholder="Filtrar archivos..."
                    [ngModel]="fileFilter()"
                    (ngModelChange)="fileFilter.set($event)"
                  />
                </div>
                <div class="aiv-between" style="margin-top: 6px; font-size: 0.72rem;">
                  <span class="aiv-mono aiv-muted">{{ d.resource.slug }}/</span>
                  <div class="aiv-row" style="gap: 6px;">
                    <button type="button" class="mini-link" (click)="expandAllDirs()">Expandir</button>
                    <button type="button" class="mini-link" (click)="collapseAllDirs()">Colapsar</button>
                  </div>
                </div>
              </div>

              <div class="tree-scroll" role="tree" aria-label="Árbol de archivos del recurso">
                @for (row of flattenedTree(); track row.path) {
                  @if (row.isDir) {
                    <button
                      type="button"
                      class="tree-row tree-dir"
                      [style.padding-left.px]="10 + row.depth * 14"
                      (click)="toggleDir(row.path)"
                      [title]="row.path"
                    >
                      <atr-icon
                        [name]="expandedDirs().has(row.path) ? 'chevron-down' : 'chevron-right'"
                        size="small"
                        class="tree-chevron"
                      />
                      <atr-icon
                        [name]="expandedDirs().has(row.path) ? 'folder-open' : 'folder'"
                        size="small"
                        class="tree-folder-icon"
                      />
                      <span class="tree-name">{{ row.name }}</span>
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="tree-row tree-file"
                      [class.selected]="selectedFile()?.relativePath === row.path"
                      [style.padding-left.px]="24 + row.depth * 14"
                      (click)="selectFile(row.file!)"
                      [title]="row.path"
                    >
                      <atr-icon name="file" size="small" class="tree-file-icon" />
                      <span class="tree-name">{{ row.name }}</span>
                      <span class="tree-size">{{ formatSize(row.sizeBytes ?? 0) }}</span>
                    </button>
                  }
                }
              </div>
            </aside>

            <section class="viewer-pane">
              @if (selectedFile(); as sf) {
                <div class="viewer-toolbar">
                  <div class="viewer-breadcrumb" [title]="sf.relativePath">
                    <span class="aiv-mono">{{ sf.relativePath }}</span>
                    <span class="viewer-meta">{{ formatSize(sf.sizeBytes) }} · v{{ selectedVersion() }}</span>
                  </div>

                  <div class="aiv-row" style="gap: 8px; flex-shrink: 0;">
                    <button type="button" atrCopyButton [text]="sf.relativePath" size="small">Copiar ruta</button>
                    <button type="button" atrCopyButton [text]="fileContent()" size="small">Copiar</button>

                    @if (sf.relativePath.toLowerCase().endsWith('.md')) {
                      <div class="segmented" role="group" aria-label="Modo de visualización">
                        <button type="button" [class.active]="!showRaw()" (click)="showRaw.set(false)">
                          Renderizado
                        </button>
                        <button type="button" [class.active]="showRaw()" (click)="showRaw.set(true)">
                          Código fuente
                        </button>
                      </div>
                    }
                  </div>
                </div>

                <div class="viewer-body">
                  @if (showRaw() || !sf.relativePath.toLowerCase().endsWith('.md')) {
                    <pre class="code-viewer">{{ fileContent() }}</pre>
                  } @else {
                    <article class="aiv-markdown prose-readable" [innerHTML]="renderedMarkdown()"></article>
                  }
                </div>
              } @else {
                <div class="viewer-empty aiv-muted">Selecciona un archivo del árbol para leer su contenido.</div>
              }
            </section>
          </div>
        }

        <!-- TAB 3: RELACIONES -->
        @if (activeTab() === 'relations') {
          <div class="aiv-grid-2">
            <section class="aiv-card">
              <h3 class="sec-title">Dependencias salientes ({{ d.relations.outgoing.length }})</h3>
              @if (d.relations.outgoing.length === 0) {
                <p class="aiv-muted">Este recurso no declara dependencias externas en <code>aivora.json</code>.</p>
              } @else {
                @for (rel of d.relations.outgoing; track rel.id) {
                  <div class="rel-row">
                    <div>
                      <strong>{{ rel.targetDisplayName || rel.targetSlug }}</strong>
                      <div class="aiv-mono aiv-muted" style="font-size: 0.76rem;">
                        {{ rel.targetType }} · {{ rel.versionRange }} · {{ rel.relationship }}
                      </div>
                    </div>
                    @if (rel.resolved && rel.targetResourceId) {
                      <a [routerLink]="['/resource', rel.targetResourceId]" atrButton appearance="outlined" size="small">Abrir</a>
                    } @else {
                      <atr-badge tone="warning" appearance="soft" size="small">Faltante</atr-badge>
                    }
                  </div>
                }
              }
            </section>

            <section class="aiv-card">
              <h3 class="sec-title">Utilizado por ({{ d.relations.incoming.length }})</h3>
              @if (d.relations.incoming.length === 0) {
                <p class="aiv-muted">Ningún otro recurso referencia todavía a este elemento.</p>
              } @else {
                @for (rel of d.relations.incoming; track rel.id) {
                  <div class="rel-row">
                    <div>
                      <strong>{{ rel.targetDisplayName || rel.targetSlug }}</strong>
                      <div class="aiv-mono aiv-muted" style="font-size: 0.76rem;">
                        {{ rel.targetType }} · {{ rel.relationship }}
                      </div>
                    </div>
                    <a [routerLink]="['/resource', rel.sourceResourceId]" atrButton appearance="outlined" size="small">Abrir</a>
                  </div>
                }
              }
            </section>
          </div>
        }

        <!-- TAB 4: INSTALACIONES EXISTENTES + ASISTENTE MULTI-AGENTE Y MULTI-PROYECTO -->
        @if (activeTab() === 'installations') {
          <div class="aiv-grid-2">
            <section class="aiv-card">
              <h3 class="sec-title">Asistente de Instalación Múltiple</h3>
              <div class="form-stack">
                <div class="aiv-grid-2" style="grid-template-columns: 1fr 1fr; gap: 10px;">
                  <div class="aiv-field">
                    <label class="aiv-label">1. Versión</label>
                    <select class="aiv-select" [(ngModel)]="installVersion" (ngModelChange)="invalidatePlan()">
                      @for (v of d.versions; track v.id) {
                        <option [value]="v.version">v{{ v.version }}</option>
                      }
                    </select>
                  </div>
                  <div class="aiv-field">
                    <label class="aiv-label">2. Alcance</label>
                    <select class="aiv-select" [(ngModel)]="installScope" (ngModelChange)="invalidatePlan()">
                      <option value="project">Por proyecto (recomendado)</option>
                      <option value="global">Global en dispositivo</option>
                    </select>
                  </div>
                </div>

                <!-- Multi-agente -->
                <div class="aiv-field">
                  <div class="aiv-between">
                    <label class="aiv-label" style="margin: 0;">3. Agentes destino ({{ selectedAgentIds().size }} seleccionados)</label>
                    <button type="button" class="mini-link" (click)="selectDetectedAgents()">
                      Seleccionar detectados
                    </button>
                  </div>
                  <div class="check-grid">
                    @for (a of agents(); track a.id) {
                      <label class="check-card" [class.checked]="selectedAgentIds().has(a.id)">
                        <input
                          type="checkbox"
                          [checked]="selectedAgentIds().has(a.id)"
                          (change)="toggleAgent(a.id)"
                        />
                        <div style="flex: 1; min-width: 0;">
                          <strong>{{ a.name }}</strong>
                          <div class="aiv-muted" style="font-size: 0.72rem;">
                            {{ a.status === 'detected' ? 'Detectado' : 'No detectado' }} · {{ a.projectSkillsSubdir }}
                          </div>
                        </div>
                      </label>
                    }
                  </div>
                </div>

                <!-- Multi-proyecto -->
                @if (installScope === 'project') {
                  <div class="aiv-field">
                    <div class="aiv-between">
                      <label class="aiv-label" style="margin: 0;">4. Proyectos destino ({{ selectedProjectIds().size }} seleccionados)</label>
                      <a routerLink="/projects" class="mini-link">Administrar proyectos</a>
                    </div>
                    @if (projects().length === 0) {
                      <div class="aiv-banner-warn">
                        No hay proyectos registrados. Registra al menos uno en <a routerLink="/projects">Proyectos</a>.
                      </div>
                    } @else {
                      <div class="check-grid">
                        @for (p of projects(); track p.id) {
                          <label class="check-card" [class.checked]="selectedProjectIds().has(p.id)">
                            <input
                              type="checkbox"
                              [checked]="selectedProjectIds().has(p.id)"
                              (change)="toggleProject(p.id)"
                            />
                            <div style="flex: 1; min-width: 0;">
                              <strong>{{ p.name }}</strong>
                              <div class="aiv-mono aiv-muted" style="font-size: 0.7rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                {{ p.rootPath }}
                              </div>
                            </div>
                          </label>
                        }
                      </div>
                    }
                  </div>

                  <label class="aiv-row" style="font-size: 0.84rem;">
                    <input type="checkbox" [(ngModel)]="addToGitExclude" />
                    Añadir ruta instalada a <code>.git/info/exclude</code> (instalación personal)
                  </label>
                }

                <div class="aiv-row">
                  <button
                    type="button"
                    atrButton
                    appearance="outlined"
                    size="small"
                    [disabled]="selectedAgentIds().size === 0 || (installScope === 'project' && selectedProjectIds().size === 0)"
                    (click)="planBatch()"
                  >
                    Previsualizar plan ({{ plannedTargetsCount() }} destino/s)
                  </button>
                  <button
                    type="button"
                    atrButton
                    appearance="filled"
                    size="small"
                    [disabled]="!batchPlan() || batchPlan()!.allowedCount === 0"
                    (click)="executeBatch()"
                  >
                    Confirmar e instalar ({{ batchPlan()?.allowedCount ?? 0 }})
                  </button>
                </div>
              </div>
            </section>

            <section class="aiv-card">
              <h3 class="sec-title">Plan y Resultados por Destino</h3>

              @if (batchPlan(); as bp) {
                @if (bp.sharedPathWarnings.length > 0) {
                  <div class="aiv-banner-warn" style="margin-bottom: 10px;">
                    @for (w of bp.sharedPathWarnings; track w) { <div>{{ w }}</div> }
                  </div>
                }

                <div class="plan-list">
                  @for (t of bp.targets; track t.agentId + ':' + (t.projectId || 'global')) {
                    <div class="plan-item" [class.blocked]="!t.allowed">
                      <div class="aiv-between">
                        <strong>{{ t.agentId }} · {{ t.scope === 'global' ? 'Global' : projectName(t.projectId) }}</strong>
                        <atr-badge [tone]="t.allowed ? 'success' : 'error'" appearance="soft" size="small">
                          {{ t.allowed ? t.newFiles.length + ' nuevos · ' + t.modifiedFiles.length + ' act.' : 'Bloqueado' }}
                        </atr-badge>
                      </div>
                      @if (!t.allowed) {
                        <div style="color: var(--aiv-danger); font-size: 0.8rem;">{{ t.blockReason }}</div>
                      } @else {
                        <div class="aiv-mono aiv-muted" style="font-size: 0.74rem; word-break: break-all;">{{ t.targetPath }}</div>
                      }
                    </div>
                  }
                </div>

                @if (hasUnmanagedInPlan()) {
                  <label class="aiv-row" style="font-size: 0.83rem; margin-top: 10px;">
                    <input type="checkbox" [(ngModel)]="overwriteUnmanaged" />
                    Autorizo reemplazar archivos no administrados existentes en los destinos
                  </label>
                }
              } @else {
                <p class="aiv-muted" style="margin-top: 0;">
                  Selecciona uno o varios agentes y proyectos a la izquierda y pulsa <strong>Previsualizar plan</strong> para revisar las rutas exactas antes de instalar.
                </p>
              }

              @if (batchResult(); as br) {
                <div style="margin-top: 14px;">
                  <h4 style="margin: 0 0 8px;">Resultado de ejecución ({{ br.successCount }} ok · {{ br.failedCount }} con error)</h4>
                  @for (r of br.results; track r.agentId + ':' + (r.projectId || 'global')) {
                    <div class="rel-row">
                      <div>
                        <strong>{{ r.agentId }}</strong> · {{ r.projectName || 'Global' }}
                        <div class="aiv-mono aiv-muted" style="font-size: 0.73rem;">{{ r.error || r.targetPath }}</div>
                      </div>
                      <atr-badge [tone]="r.status === 'success' ? 'success' : 'error'" appearance="soft" size="small">
                        {{ r.status }}
                      </atr-badge>
                    </div>
                  }
                </div>
              }

              <h4 style="margin: 18px 0 8px;">Instalaciones existentes ({{ d.installations.length }})</h4>
              @if (d.installations.length === 0) {
                <p class="aiv-muted" style="margin: 0; font-size: 0.85rem;">Aún no está instalado en ningún proyecto ni agente.</p>
              } @else {
                @for (inst of d.installations; track inst.id) {
                  <div class="rel-row">
                    <div style="min-width: 0;">
                      <div class="aiv-row" style="gap: 6px;">
                        <aiv-agent-tag [agentId]="inst.agentId" [compact]="true" />
                        <atr-badge tone="neutral" appearance="outlined" size="small">v{{ inst.version }}</atr-badge>
                        <atr-badge tone="neutral" appearance="soft" size="small">{{ inst.projectName || 'Global' }}</atr-badge>
                        <atr-badge [tone]="instStatusMeta(inst.status).tone" appearance="soft" size="small">
                          {{ instStatusMeta(inst.status).label }}
                        </atr-badge>
                      </div>
                      <div class="aiv-mono aiv-muted" style="font-size: 0.73rem; word-break: break-all; margin-top: 3px;">
                        {{ inst.targetPath }}
                      </div>
                    </div>
                    <div class="aiv-row" style="gap: 6px; flex-shrink: 0;">
                      @if (d.versions.length > 1) {
                        <select
                          class="aiv-select"
                          style="width: auto; height: 30px; padding: 0 8px; font-size: 0.78rem;"
                          aria-label="Cambiar o restaurar versión instalada"
                          [ngModel]="inst.version"
                          (ngModelChange)="switchInstVersion(inst.id, $event)"
                        >
                          @for (ver of d.versions; track ver.id) {
                            <option [value]="ver.version">v{{ ver.version }}</option>
                          }
                        </select>
                      }
                      <button type="button" atrCopyButton [text]="inst.targetPath" size="small">Ruta</button>
                      <button
                        type="button"
                        atrIconButton
                        appearance="outlined"
                        size="small"
                        atrTooltip="Verificar integridad SHA-256"
                        [tooltipId]="'tt-ver-' + inst.id"
                        aria-label="Verificar integridad SHA-256"
                        (click)="verifyInst(inst.id)"
                      >
                        <atr-icon name="shield" size="small" />
                      </button>
                      <button
                        type="button"
                        atrIconButton
                        appearance="standard"
                        size="small"
                        atrTooltip="Desinstalar de este destino"
                        [tooltipId]="'tt-uninst-' + inst.id"
                        aria-label="Desinstalar de este destino"
                        (click)="uninstallInst(inst.id)"
                      >
                        <atr-icon name="trash" size="small" />
                      </button>
                    </div>
                  </div>
                }
              }
            </section>
          </div>
        }

        <!-- TAB 5: VERSIONES Y CHANGELOG -->
        @if (activeTab() === 'versions') {
          <section class="aiv-card">
            <div class="aiv-between" style="margin-bottom: 12px;">
              <h3 class="sec-title" style="margin: 0;">Historial de versiones inmutables ({{ d.versions.length }})</h3>
              <div class="aiv-row">
                <button type="button" atrButton appearance="filled" size="small" (click)="showVersionWizard.set(true)">
                  <atr-icon name="upload-cloud" size="small" />
                  <span>Cargar nueva versión</span>
                </button>
                @if (hasChangelog()) {
                  <button type="button" atrButton appearance="outlined" size="small" (click)="openFileByPath('CHANGELOG.md')">
                    <atr-icon name="file" size="small" />
                    <span>Leer CHANGELOG.md</span>
                  </button>
                }
                @if (d.versions.length >= 2) {
                  <button type="button" atrButton appearance="outlined" size="small" (click)="compareLatestTwo()">
                    Comparar últimas 2 versiones
                  </button>
                }
              </div>
            </div>

            @for (v of d.versions; track v.id) {
              <div class="rel-row">
                <div>
                  <strong>v{{ v.version }}</strong>
                  @if (v.version === selectedVersion()) {
                    <atr-badge tone="primary" appearance="soft" size="small" style="margin-left: 6px;">En inspección</atr-badge>
                  }
                  <span class="aiv-muted" style="margin-left: 8px; font-size: 0.85rem;">{{ v.changelog }}</span>
                  <div class="aiv-mono aiv-muted" style="font-size: 0.75rem; margin-top: 2px;">
                    {{ v.fileCount }} archivo(s) · {{ formatSize(v.totalBytes) }} · Hash {{ v.manifestHash.slice(0, 12) }}
                  </div>
                </div>
                <div class="aiv-row">
                  <button type="button" atrButton appearance="outlined" size="small" (click)="inspectVersion(v.version)">
                    Inspeccionar archivos
                  </button>
                  <a [href]="api.exportResourceUrl(d.resource.id, v.version)" atrButton appearance="text" size="small">ZIP</a>
                </div>
              </div>
            }

            @if (versionDiff(); as vd) {
              <div style="margin-top: 16px;">
                <h4>Comparación {{ vd.baseLabel }} → {{ vd.targetLabel }}</h4>
                @for (f of vd.files; track f.relativePath) {
                  <div style="margin-bottom: 12px;">
                    <strong class="aiv-mono">{{ f.relativePath }} ({{ f.changeType }})</strong>
                    <pre class="aiv-diff-box">{{ f.hunks }}</pre>
                  </div>
                }
              </div>
            }
          </section>
        }
      }
    </div>
  `,
  styles: [
    `
      .detail-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }
      .detail-title-col {
        flex: 1;
        min-width: 280px;
      }
      .detail-title-col h1 {
        margin: 0;
        font-size: 1.45rem;
        font-weight: 700;
        letter-spacing: -0.025em;
      }
      .detail-desc {
        margin: 5px 0 0;
        color: var(--aiv-text-muted);
        font-size: 0.9rem;
        max-width: 78ch;
      }
      .back-link {
        color: var(--aiv-text-muted);
        text-decoration: none;
        font-size: 0.82rem;
        font-weight: 500;
      }
      .back-link:hover {
        color: var(--aiv-primary);
      }
      .detail-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .danger-btn {
        color: var(--aiv-danger);
      }
      .tab-bar {
        display: flex;
        align-items: center;
        gap: 4px;
        border-bottom: 1px solid var(--aiv-border);
        overflow-x: auto;
      }
      .tab-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 9px 14px;
        background: transparent;
        border: none;
        border-bottom: 2px solid transparent;
        color: var(--aiv-text-muted);
        font: inherit;
        font-size: 0.86rem;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
        margin-bottom: -1px;
      }
      .tab-btn:hover {
        color: var(--aiv-text);
      }
      .tab-btn.active {
        color: var(--aiv-primary);
        border-bottom-color: var(--aiv-primary);
        font-weight: 600;
      }
      .tab-count {
        font-size: 0.72rem;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--aiv-surface-alt);
        color: var(--aiv-text-muted);
      }
      .sec-title {
        margin: 0 0 12px;
        font-size: 0.98rem;
        font-weight: 700;
      }
      .overview-layout {
        display: grid;
        grid-template-columns: 320px minmax(0, 1fr);
        gap: 16px;
        align-items: start;
      }
      .overview-layout > section {
        min-width: 0;
      }
      @media (max-width: 960px) {
        .overview-layout {
          grid-template-columns: 1fr;
        }
      }
      .meta-grid {
        display: grid;
        grid-template-columns: 115px 1fr;
        gap: 8px 10px;
        margin: 0;
        font-size: 0.85rem;
      }
      .meta-grid dt {
        color: var(--aiv-text-muted);
        font-weight: 600;
      }
      .meta-grid dd {
        margin: 0;
        word-break: break-word;
      }
      .embedded-sections {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .emb-details {
        border: 1px solid var(--aiv-border);
        border-radius: 8px;
        background: var(--aiv-surface-alt);
        overflow: hidden;
      }
      .emb-summary {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 12px;
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--aiv-text-muted);
        cursor: pointer;
        user-select: none;
      }
      .emb-list-rows {
        display: flex;
        flex-direction: column;
        background: var(--aiv-surface);
        border-top: 1px solid var(--aiv-border);
      }
      .emb-list-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 12px;
        border-bottom: 1px solid var(--aiv-border);
        transition: background var(--aiv-motion-fast) var(--aiv-ease-standard);
      }
      .emb-list-row:last-child {
        border-bottom: none;
      }
      .emb-list-row:hover {
        background: var(--aiv-hover);
      }
      .emb-row-main {
        flex: 1;
        min-width: 0;
        text-align: left;
        background: transparent;
        border: none;
        padding: 0;
        color: inherit;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .emb-item-desc {
        margin: 0;
        font-size: 0.78rem;
        color: var(--aiv-text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      /* VS Code / GitHub style File Explorer + Viewer */
      .explorer-split {
        display: grid;
        grid-template-columns: 300px 1fr;
        border: 1px solid var(--aiv-border);
        border-radius: var(--aiv-radius);
        background: var(--aiv-surface);
        overflow: hidden;
        min-height: 540px;
        max-height: calc(100dvh - 240px);
      }
      @media (max-width: 900px) {
        .explorer-split {
          grid-template-columns: 1fr;
          max-height: none;
        }
      }
      .explorer-pane {
        border-right: 1px solid var(--aiv-border);
        background: var(--aiv-bg-sidebar);
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .explorer-head {
        padding: 10px 10px 8px;
        border-bottom: 1px solid var(--aiv-border);
      }
      .explorer-search-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }
      .exp-search-icon {
        position: absolute;
        left: 8px;
        color: var(--aiv-text-subtle);
        pointer-events: none;
      }
      .exp-search {
        width: 100%;
        height: 30px;
        padding: 0 8px 0 28px;
        border-radius: 6px;
        border: 1px solid var(--aiv-border-strong);
        background: var(--aiv-bg);
        color: var(--aiv-text);
        font-size: 0.8rem;
        outline: none;
      }
      .mini-link {
        background: transparent;
        border: none;
        color: var(--aiv-primary);
        font-size: 0.74rem;
        font-weight: 500;
        cursor: pointer;
        padding: 0;
        text-decoration: none;
      }
      .mini-link:hover {
        text-decoration: underline;
      }
      .tree-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 6px 4px;
      }
      .tree-row {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 6px;
        height: 29px;
        padding-right: 10px;
        border: none;
        border-radius: 5px;
        background: transparent;
        color: var(--aiv-text);
        font: inherit;
        font-size: 0.81rem;
        cursor: pointer;
        text-align: left;
      }
      .tree-row:hover {
        background: var(--aiv-hover);
      }
      .tree-row.selected {
        background: var(--aiv-primary-soft);
        color: var(--aiv-primary);
        font-weight: 600;
      }
      .tree-dir {
        font-weight: 600;
        color: var(--aiv-text);
      }
      .tree-chevron,
      .tree-file-icon {
        color: var(--aiv-text-subtle);
        flex-shrink: 0;
      }
      .tree-folder-icon {
        color: var(--aiv-primary);
        flex-shrink: 0;
      }
      .tree-name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .tree-size {
        font-size: 0.7rem;
        color: var(--aiv-text-subtle);
        white-space: nowrap;
        flex-shrink: 0;
      }
      .viewer-pane {
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        background: var(--aiv-surface);
      }
      .viewer-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 16px;
        border-bottom: 1px solid var(--aiv-border);
        background: var(--aiv-surface-alt);
        flex-wrap: wrap;
      }
      .viewer-breadcrumb {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .viewer-breadcrumb .aiv-mono {
        font-weight: 600;
        color: var(--aiv-text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .viewer-meta {
        font-size: 0.72rem;
        color: var(--aiv-text-subtle);
      }
      .segmented {
        display: inline-flex;
        padding: 2px;
        border-radius: 7px;
        background: var(--aiv-border);
      }
      .segmented button {
        border: none;
        background: transparent;
        color: var(--aiv-text-muted);
        font-size: 0.76rem;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 5px;
        cursor: pointer;
      }
      .segmented button.active {
        background: var(--aiv-surface);
        color: var(--aiv-text);
        box-shadow: var(--aiv-shadow-sm);
      }
      .viewer-body {
        flex: 1;
        overflow-y: auto;
        padding: 20px 26px 32px;
      }
      .prose-readable {
        max-width: 76ch;
      }
      .code-viewer {
        margin: 0;
        background: #0d1117;
        color: #e6edf3;
        border-radius: 8px;
        padding: 14px 16px;
        overflow-x: auto;
        font-family: var(--aiv-font-mono);
        font-size: 0.8rem;
        line-height: 1.55;
      }
      .viewer-empty {
        padding: 40px;
        text-align: center;
      }

      /* Multi-install wizard */
      .form-stack {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .check-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
        gap: 8px;
        margin-top: 4px;
      }
      .check-card {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid var(--aiv-border);
        background: var(--aiv-bg);
        cursor: pointer;
        font-size: 0.82rem;
      }
      .check-card.checked {
        border-color: var(--aiv-primary);
        background: var(--aiv-primary-soft);
      }
      .plan-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .plan-item {
        padding: 9px 11px;
        border-radius: 8px;
        border: 1px solid var(--aiv-border);
        background: var(--aiv-surface-alt);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .plan-item.blocked {
        border-color: rgba(220, 38, 38, 0.35);
      }
      .rel-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 0;
        border-bottom: 1px solid var(--aiv-border);
      }
    `,
  ],
})
export class ResourceDetailComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly detail = signal<ResourceDetailPayload | null>(null);
  readonly diagnostic = signal<ResourceDiagnosticReport | null>(null);
  readonly activeTab = signal<'overview' | 'files' | 'relations' | 'installations' | 'versions'>('overview');
  readonly selectedVersion = signal('');
  readonly versionFiles = signal<ResourceFileEntry[]>([]);
  readonly selectedFile = signal<ResourceFileEntry | null>(null);
  readonly fileContent = signal('');
  readonly renderedMarkdown = signal('');
  readonly showRaw = signal(false);
  readonly fileFilter = signal('');
  readonly embeddedFilter = signal('');
  readonly extractedResource = signal<{ id: string; displayName: string; namespace: string; slug: string; latestVersion: string } | null>(null);
  readonly expandedDirs = signal<Set<string>>(new Set());
  readonly versionDiff = signal<DiffReport | null>(null);

  readonly projects = signal<LocalProject[]>([]);
  readonly agents = signal<AgentClientInfo[]>([]);
  readonly selectedAgentIds = signal<Set<string>>(new Set());
  readonly selectedProjectIds = signal<Set<string>>(new Set());
  readonly batchPlan = signal<BatchInstallationPlan | null>(null);
  readonly batchResult = signal<BatchInstallationResult | null>(null);

  readonly message = signal('');
  readonly errorMsg = signal('');

  installVersion = '';
  installScope: 'project' | 'global' = 'project';
  overwriteUnmanaged = false;
  addToGitExclude = true;

  readonly hasChangelog = computed(() =>
    this.versionFiles().some((f) => f.relativePath.toLowerCase() === 'changelog.md')
  );

  readonly embeddedGroups = computed(() => {
    const q = this.embeddedFilter().trim().toLowerCase();
    const items: EmbeddedResourceItem[] = (this.detail()?.embeddedResources ?? []).filter((i) =>
      !q ? true : `${i.name} ${i.description} ${i.relativePath}`.toLowerCase().includes(q)
    );
    const labels: Record<string, string> = {
      archetype: 'Arquetipos',
      rule: 'Reglas',
      knowledge: 'Conocimiento',
      workflow: 'Workflows',
      mcp: 'Configuración MCP',
    };
    return ['archetype', 'rule', 'knowledge', 'workflow', 'mcp']
      .map((cat) => ({
        category: cat,
        label: labels[cat],
        items: items.filter((i) => i.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  });

  readonly flattenedTree = computed(() => {
    const q = this.fileFilter().trim().toLowerCase();
    const files = q
      ? this.versionFiles().filter((f) => f.relativePath.toLowerCase().includes(q))
      : this.versionFiles();
    const tree = buildFileTree(files);
    const expanded = this.expandedDirs();
    const out: FileTreeNode[] = [];

    const walk = (nodes: FileTreeNode[]) => {
      for (const n of nodes) {
        out.push(n);
        if (n.isDir && (q.length > 0 || expanded.has(n.path))) {
          walk(n.children);
        }
      }
    };
    walk(tree);
    return out;
  });

  readonly showVersionWizard = signal(false);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) void this.load(id);
    });
    this.route.queryParamMap.subscribe((qp) => {
      if (qp.get('action') === 'upload-version') {
        this.showVersionWizard.set(true);
      }
    });
  }

  typeMeta(type: string) {
    return getResourceTypePresentation(type);
  }

  syncMeta(policy: string) {
    return getSyncPolicyPresentation(policy);
  }

  async toggleSyncPolicy(): Promise<void> {
    const res = this.detail()?.resource;
    if (!res) return;
    this.errorMsg.set('');
    this.message.set('');
    const next = res.syncPolicy === 'local-only' ? 'remote-authorized' : 'local-only';
    try {
      await this.api.updateResourceSyncPolicy(res.id, next);
      await this.load(res.id);
      await this.api.getSyncStatus().catch(() => undefined);
      this.message.set(
        next === 'remote-authorized'
          ? 'Sincronización remota autorizada y encolada en el outbox.'
          : 'Recurso configurado como solo local.'
      );
    } catch (err) {
      this.errorMsg.set(err instanceof Error ? err.message : 'No se pudo cambiar la política de sincronización.');
    }
  }

  instStatusMeta(status: string) {
    return getInstallationStatusPresentation(status);
  }

  classificationLabel(c: string): string {
    return getClassificationLabel(c);
  }

  consistencyMeta(state: string) {
    return getConsistencyStatePresentation(state);
  }

  fmtBytes(b: number | null | undefined): string {
    return formatBytes(b);
  }

  formatDiagDate(iso: string): string {
    return new Date(iso).toLocaleString();
  }

  async runVerifyLocal(): Promise<void> {
    const id = this.detail()?.resource.id;
    if (!id) return;
    const res = await this.api.verifyResourceLocal(id);
    this.message.set(
      res.integrityVerified
        ? `Integridad local verificada (${res.presentFiles}/${res.expectedFiles} archivos intactos).`
        : `Integridad incompleta: ${res.missingFiles.length} faltante(s), ${res.corruptedFiles.length} corrupto(s).`
    );
    this.diagnostic.set(await this.api.getResourceDiagnostics(id, false).catch(() => null));
  }

  async runVerifyRemote(): Promise<void> {
    const id = this.detail()?.resource.id;
    if (!id) return;
    this.errorMsg.set('');
    try {
      const res = await this.api.verifyResourceRemote(id);
      if (res.verified) this.message.set(res.message);
      else this.errorMsg.set(res.message);
      this.diagnostic.set(await this.api.getResourceDiagnostics(id, false).catch(() => null));
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async runRetryPush(): Promise<void> {
    const id = this.detail()?.resource.id;
    if (!id) return;
    this.errorMsg.set('');
    try {
      const res = await this.api.retryResourcePush(id);
      if (res.ok) this.message.set('Respaldo ZIP subido y confirmado remotamente.');
      else this.errorMsg.set(res.message || 'No se pudo subir el respaldo ZIP.');
      this.diagnostic.set(await this.api.getResourceDiagnostics(id, false).catch(() => null));
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  exportZip(resourceId: string): void {
    window.open(this.api.exportResourceUrl(resourceId, this.selectedVersion()), '_blank');
  }

  async onVersionWizardCompleted(newVersion: string): Promise<void> {
    this.showVersionWizard.set(false);
    const id = this.detail()?.resource.id;
    if (id) {
      await this.load(id);
      this.message.set(`Versión v${newVersion} publicada y lista.`);
    }
  }

  async switchInstVersion(installationId: string, targetVersion: string): Promise<void> {
    this.errorMsg.set('');
    this.message.set('');
    try {
      await this.api.switchInstallationVersion(installationId, targetVersion);
      this.message.set(`Instalación cambiada a v${targetVersion} con integridad verificada.`);
      const id = this.detail()?.resource.id;
      if (id) await this.load(id);
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async load(id: string): Promise<void> {
    this.diagnostic.set(await this.api.getResourceDiagnostics(id, false).catch(() => null));
    this.errorMsg.set('');
    const [d, projects, agents] = await Promise.all([
      this.api.getResourceDetail(id),
      this.api.listProjects(),
      this.api.listAgents(),
    ]);
    this.detail.set(d);
    this.projects.set(projects);
    this.agents.set(agents);
    this.selectedVersion.set(d.resource.latestVersion);
    this.installVersion = d.resource.latestVersion;
    this.versionFiles.set(d.files);

    // Expand top-level directories by default
    const topDirs = new Set<string>();
    for (const f of d.files) {
      const seg = f.relativePath.split('/')[0];
      if (f.relativePath.includes('/')) topDirs.add(seg);
    }
    this.expandedDirs.set(topDirs);

    if (d.files.length > 0) {
      const primary =
        d.files.find((f) => ['SKILL.md', 'ARCHETYPE.md', 'RULE.md', 'KNOWLEDGE.md'].includes(f.relativePath)) ??
        d.files[0];
      await this.selectFile(primary);
    }

    if (this.selectedAgentIds().size === 0) {
      this.selectDetectedAgents();
    }
    if (this.selectedProjectIds().size === 0 && projects.length > 0) {
      this.selectedProjectIds.set(new Set([projects[0].id]));
    }
  }

  toggleDir(dirPath: string): void {
    const next = new Set(this.expandedDirs());
    if (next.has(dirPath)) next.delete(dirPath);
    else next.add(dirPath);
    this.expandedDirs.set(next);
  }

  expandAllDirs(): void {
    const dirs = new Set<string>();
    for (const f of this.versionFiles()) {
      const parts = f.relativePath.split('/');
      let acc = '';
      for (let i = 0; i < parts.length - 1; i++) {
        acc = acc ? `${acc}/${parts[i]}` : parts[i];
        dirs.add(acc);
      }
    }
    this.expandedDirs.set(dirs);
  }

  collapseAllDirs(): void {
    this.expandedDirs.set(new Set());
  }

  async openFileByPath(relativePath: string): Promise<void> {
    const found = this.versionFiles().find(
      (f) => f.relativePath.toLowerCase() === relativePath.toLowerCase()
    );
    if (!found) return;
    // Ensure parent dirs are expanded
    const parts = found.relativePath.split('/');
    const next = new Set(this.expandedDirs());
    let acc = '';
    for (let i = 0; i < parts.length - 1; i++) {
      acc = acc ? `${acc}/${parts[i]}` : parts[i];
      next.add(acc);
    }
    this.expandedDirs.set(next);
    this.activeTab.set('files');
    await this.selectFile(found);
  }

  async selectFile(file: ResourceFileEntry): Promise<void> {
    const d = this.detail();
    if (!d) return;
    this.selectedFile.set(file);
    const res = await this.api.readVersionFile(d.resource.id, this.selectedVersion(), file.relativePath);
    this.fileContent.set(res.content);
    this.renderedMarkdown.set(this.api.renderSafeMarkdown(res.content));
  }

  async inspectVersion(version: string): Promise<void> {
    const d = this.detail();
    if (!d) return;
    this.selectedVersion.set(version);
    const files = await this.api.getVersionFiles(d.resource.id, version);
    this.versionFiles.set(files);
    this.activeTab.set('files');
    if (files.length > 0) await this.selectFile(files[0]);
  }

  async compareLatestTwo(): Promise<void> {
    const d = this.detail();
    if (!d || d.versions.length < 2) return;
    const diff = await this.api.diffVersions(d.resource.id, d.versions[1].version, d.versions[0].version);
    this.versionDiff.set(diff);
  }

  toggleAgent(id: string): void {
    const next = new Set(this.selectedAgentIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedAgentIds.set(next);
    this.invalidatePlan();
  }

  selectDetectedAgents(): void {
    const detected = this.agents()
      .filter((a) => a.status === 'detected')
      .map((a) => a.id);
    this.selectedAgentIds.set(new Set(detected.length > 0 ? detected : ['kiro']));
    this.invalidatePlan();
  }

  toggleProject(id: string): void {
    const next = new Set(this.selectedProjectIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedProjectIds.set(next);
    this.invalidatePlan();
  }

  invalidatePlan(): void {
    this.batchPlan.set(null);
    this.batchResult.set(null);
  }

  plannedTargetsCount(): number {
    const agents = this.selectedAgentIds().size;
    return this.installScope === 'global' ? agents : agents * this.selectedProjectIds().size;
  }

  hasUnmanagedInPlan(): boolean {
    return (this.batchPlan()?.targets ?? []).some((t) => t.existingUnmanagedFiles.length > 0);
  }

  projectName(id: string | null): string {
    if (!id) return 'Global';
    return this.projects().find((p) => p.id === id)?.name ?? id;
  }

  async planBatch(): Promise<void> {
    const d = this.detail();
    if (!d) return;
    this.errorMsg.set('');
    try {
      const plan = await this.api.planBatchInstallation({
        resourceId: d.resource.id,
        version: this.installVersion,
        scope: this.installScope,
        projectIds: this.installScope === 'project' ? [...this.selectedProjectIds()] : [],
        agentIds: [...this.selectedAgentIds()],
      });
      this.batchPlan.set(plan);
      this.batchResult.set(null);
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async executeBatch(): Promise<void> {
    const d = this.detail();
    if (!d) return;
    this.errorMsg.set('');
    try {
      const res = await this.api.installBatch({
        resourceId: d.resource.id,
        version: this.installVersion,
        scope: this.installScope,
        projectIds: this.installScope === 'project' ? [...this.selectedProjectIds()] : [],
        agentIds: [...this.selectedAgentIds()],
        overwriteUnmanaged: this.overwriteUnmanaged,
        addToGitExclude: this.addToGitExclude,
      });
      this.batchResult.set(res);
      this.message.set(
        `Instalación finalizada: ${res.successCount} exitosa(s), ${res.failedCount} bloqueada(s) o con error.`
      );
      await this.load(d.resource.id);
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async verifyInst(id: string): Promise<void> {
    const res = await this.api.verifyInstallation(id);
    this.message.set(
      `Verificación SHA-256 (${res.installation.status}): ${res.missingFiles.length} faltante(s), ${res.modifiedFiles.length} modificado(s).`
    );
    const d = this.detail();
    if (d) await this.load(d.resource.id);
  }

  async uninstallInst(id: string): Promise<void> {
    await this.api.uninstallInstallation(id);
    this.message.set('Instalación desinstalada correctamente.');
    const d = this.detail();
    if (d) await this.load(d.resource.id);
  }

  async extractEmbedded(item: EmbeddedResourceItem): Promise<void> {
    const d = this.detail();
    if (!d) return;
    this.errorMsg.set('');
    this.extractedResource.set(null);
    try {
      const res = await this.api.extractEmbeddedResource(d.resource.id, {
        sourceVersion: this.selectedVersion(),
        relativePath: item.relativePath,
        displayName: item.name,
      });
      this.extractedResource.set(res.resource);
      this.message.set(
        `"${item.name}" extraído como ${res.resource.type} independiente (${res.resource.namespace}/${res.resource.slug}) sin alterar ${d.resource.displayName}.`
      );
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async openForDev(): Promise<void> {
    const d = this.detail();
    if (!d) return;
    const wc = await this.api.openWorkingCopy(d.resource.id, this.selectedVersion());
    this.message.set(`Copia editable lista en: ${wc.localPath}`);
    await this.router.navigate(['/changes']);
  }

  async deleteResource(): Promise<void> {
    const d = this.detail();
    if (!d) return;
    if (!confirm(`¿Eliminar "${d.resource.displayName}" de la biblioteca local?`)) return;
    try {
      await this.api.deleteResource(d.resource.id);
      await this.router.navigate(['/marketplace']);
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }
}
