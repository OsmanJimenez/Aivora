import { Component, computed, input } from '@angular/core';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { getAgentIdentity } from '../core/presentation/agent-registry';

@Component({
  selector: 'aiv-agent-tag',
  standalone: true,
  imports: [AtralumeIcon],
  template: `
    <span class="agent-tag" [class]="identity().cssClass" [class.is-compact]="compact()">
      <atr-icon [name]="identity().icon" size="small" class="agent-tag__icon" />
      <span class="agent-tag__label">{{ compact() ? identity().shortName : identity().name }}</span>
    </span>
  `,
  styles: [
    `
      .agent-tag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 9px 2px 7px;
        border-radius: 6px;
        font-size: 0.78rem;
        font-weight: 600;
        line-height: 1.4;
        border: 1px solid transparent;
        white-space: nowrap;
        background: var(--aiv-agent-bg, var(--aiv-surface-alt));
        color: var(--aiv-agent-fg, var(--aiv-text));
        border-color: var(--aiv-agent-border, var(--aiv-border));
      }
      .agent-tag.is-compact {
        padding: 1px 7px 1px 6px;
        font-size: 0.74rem;
      }
      .agent-tag__icon {
        flex-shrink: 0;
      }
      .agent-kiro {
        --aiv-agent-bg: var(--aiv-agent-kiro-bg);
        --aiv-agent-fg: var(--aiv-agent-kiro-fg);
        --aiv-agent-border: var(--aiv-agent-kiro-border);
      }
      .agent-codex {
        --aiv-agent-bg: var(--aiv-agent-codex-bg);
        --aiv-agent-fg: var(--aiv-agent-codex-fg);
        --aiv-agent-border: var(--aiv-agent-codex-border);
      }
      .agent-gemini {
        --aiv-agent-bg: var(--aiv-agent-gemini-bg);
        --aiv-agent-fg: var(--aiv-agent-gemini-fg);
        --aiv-agent-border: var(--aiv-agent-gemini-border);
      }
      .agent-claude {
        --aiv-agent-bg: var(--aiv-agent-claude-bg);
        --aiv-agent-fg: var(--aiv-agent-claude-fg);
        --aiv-agent-border: var(--aiv-agent-claude-border);
      }
      .agent-grok {
        --aiv-agent-bg: var(--aiv-agent-grok-bg);
        --aiv-agent-fg: var(--aiv-agent-grok-fg);
        --aiv-agent-border: var(--aiv-agent-grok-border);
      }
      .agent-antigravity {
        --aiv-agent-bg: var(--aiv-agent-antigravity-bg);
        --aiv-agent-fg: var(--aiv-agent-antigravity-fg);
        --aiv-agent-border: var(--aiv-agent-antigravity-border);
      }
      .agent-vscode {
        --aiv-agent-bg: var(--aiv-agent-vscode-bg);
        --aiv-agent-fg: var(--aiv-agent-vscode-fg);
        --aiv-agent-border: var(--aiv-agent-vscode-border);
      }
      .agent-cursor {
        --aiv-agent-bg: var(--aiv-agent-cursor-bg);
        --aiv-agent-fg: var(--aiv-agent-cursor-fg);
        --aiv-agent-border: var(--aiv-agent-cursor-border);
      }
      .agent-windsurf {
        --aiv-agent-bg: var(--aiv-agent-windsurf-bg);
        --aiv-agent-fg: var(--aiv-agent-windsurf-fg);
        --aiv-agent-border: var(--aiv-agent-windsurf-border);
      }
      .agent-opencode {
        --aiv-agent-bg: var(--aiv-agent-opencode-bg);
        --aiv-agent-fg: var(--aiv-agent-opencode-fg);
        --aiv-agent-border: var(--aiv-agent-opencode-border);
      }
    `,
  ],
})
export class AgentTagComponent {
  readonly agentId = input.required<string>();
  readonly compact = input<boolean>(false);
  readonly identity = computed(() => getAgentIdentity(this.agentId()));
}
