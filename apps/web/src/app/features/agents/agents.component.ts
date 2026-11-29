import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeTooltip } from '@osmanjimenez/atralume/tooltip';
import { AtralumeCopyButton } from '@osmanjimenez/atralume/copy-button';
import type { AgentClientInfo } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';
import { getCapabilityLabel } from '../../core/presentation/labels';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { AgentTagComponent } from '../../shared/agent-tag.component';

@Component({
  selector: 'aivora-agents',
  standalone: true,
  imports: [
    RouterLink,
    AtralumeBadge,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeIcon,
    AtralumeTooltip,
    AtralumeCopyButton,
    PageHeaderComponent,
    AgentTagComponent,
  ],
  template: `
    <div class="aiv-page">
      <aiv-page-header
        title="Agentes de IA"
        subtitle="Adaptadores agnósticos detectados en este equipo. Cada cliente conserva su identidad visual y rutas de instalación independientes."
      >
        <button
          type="button"
          atrIconButton
          appearance="outlined"
          size="small"
          atrTooltip="Volver a detectar clientes instalados"
          tooltipId="tt-agents-detect"
          aria-label="Volver a detectar clientes"
          (click)="load()"
        >
          <atr-icon name="refresh" size="small" />
        </button>
      </aiv-page-header>

      <div class="aiv-grid-3">
        @for (a of agents(); track a.id) {
          <article class="aiv-card agent-card">
            <div class="aiv-between">
              <aiv-agent-tag [agentId]="a.id" />
              <atr-badge [tone]="a.status === 'detected' ? 'success' : 'neutral'" appearance="soft" size="small">
                {{ a.status === 'detected' ? 'Detectado' : 'No detectado' }}
              </atr-badge>
            </div>

            <div class="caps-row">
              @for (cap of a.capabilities; track cap) {
                <span class="cap-pill">{{ capabilityLabel(cap) }}</span>
              }
            </div>

            <div class="paths-box">
              <div class="path-row">
                <span class="path-label">Skills globales</span>
                <span class="aiv-mono path-val" [title]="a.globalSkillsDir">{{ a.globalSkillsDir }}</span>
                <button type="button" atrCopyButton [text]="a.globalSkillsDir" size="small">Copiar</button>
              </div>
              <div class="path-row">
                <span class="path-label">En proyecto</span>
                <span class="aiv-mono path-val">{{ a.projectSkillsSubdir }}</span>
              </div>
              @if (a.executablePath) {
                <div class="path-row">
                  <span class="path-label">Ejecutable CLI</span>
                  <span class="aiv-mono path-val" [title]="a.executablePath">{{ a.executablePath }}</span>
                </div>
              }
            </div>

            @if (a.limitations.length > 0) {
              <p class="agent-note">{{ a.limitations[0] }}</p>
            }

            <div class="agent-footer">
              <span class="aiv-muted aiv-tabular">
                <strong>{{ a.installationCount }}</strong> instalación(es) administradas
              </span>
              <a routerLink="/installations" atrButton appearance="text" size="small">
                Ver instalaciones →
              </a>
            </div>
          </article>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .agent-card {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .caps-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .cap-pill {
        font-size: 0.74rem;
        font-weight: 500;
        padding: 2px 8px;
        border-radius: 5px;
        background: var(--aiv-surface-alt);
        color: var(--aiv-text-muted);
        border: 1px solid var(--aiv-border);
      }
      .paths-box {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 9px 10px;
        border-radius: 8px;
        background: var(--aiv-surface-alt);
        font-size: 0.76rem;
      }
      .path-row {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .path-label {
        color: var(--aiv-text-subtle);
        font-weight: 600;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .path-val {
        color: var(--aiv-text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
        min-width: 0;
        font-size: 0.73rem;
      }
      .agent-note {
        margin: 0;
        font-size: 0.8rem;
        color: var(--aiv-text-muted);
        line-height: 1.4;
      }
      .agent-footer {
        margin-top: auto;
        padding-top: 10px;
        border-top: 1px solid var(--aiv-border);
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 0.82rem;
      }
    `,
  ],
})
export class AgentsComponent implements OnInit {
  private readonly api = inject(AivoraApiService);
  readonly agents = signal<AgentClientInfo[]>([]);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.agents.set(await this.api.listAgents());
  }

  capabilityLabel(cap: string): string {
    return getCapabilityLabel(cap);
  }
}
