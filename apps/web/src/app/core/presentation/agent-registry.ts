import type { AgentClientId } from '@aivora/contracts';

export interface AgentVisualIdentity {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  cssClass: string;
  tagline: string;
}

export const AGENT_REGISTRY: Record<string, AgentVisualIdentity> = {
  antigravity: {
    id: 'antigravity',
    name: 'Antigravity',
    shortName: 'Antigravity',
    icon: 'agent-antigravity',
    cssClass: 'agent-antigravity',
    tagline: 'IDE & Agent Skills',
  },
  vscode: {
    id: 'vscode',
    name: 'VS Code (Copilot)',
    shortName: 'VS Code',
    icon: 'agent-vscode',
    cssClass: 'agent-vscode',
    tagline: 'Editor & GitHub Copilot',
  },
  kiro: {
    id: 'kiro',
    name: 'Kiro',
    shortName: 'Kiro',
    icon: 'agent-kiro',
    cssClass: 'agent-kiro',
    tagline: 'IDE & Steering',
  },
  codex: {
    id: 'codex',
    name: 'Codex CLI',
    shortName: 'Codex',
    icon: 'agent-codex',
    cssClass: 'agent-codex',
    tagline: 'CLI & Agent Skills',
  },
  gemini: {
    id: 'gemini',
    name: 'Gemini CLI',
    shortName: 'Gemini',
    icon: 'agent-gemini',
    cssClass: 'agent-gemini',
    tagline: 'CLI & Contexto',
  },
  claude: {
    id: 'claude',
    name: 'Claude Code',
    shortName: 'Claude',
    icon: 'agent-claude',
    cssClass: 'agent-claude',
    tagline: 'CLI & Subagentes',
  },
  'grok-build': {
    id: 'grok-build',
    name: 'Grok Build',
    shortName: 'Grok',
    icon: 'agent-grok',
    cssClass: 'agent-grok',
    tagline: 'CLI & Build',
  },
  cursor: {
    id: 'cursor',
    name: 'Cursor',
    shortName: 'Cursor',
    icon: 'agent-cursor',
    cssClass: 'agent-cursor',
    tagline: 'Editor IA & Skills',
  },
  windsurf: {
    id: 'windsurf',
    name: 'Windsurf',
    shortName: 'Windsurf',
    icon: 'agent-windsurf',
    cssClass: 'agent-windsurf',
    tagline: 'Editor IA & Cascade',
  },
  opencode: {
    id: 'opencode',
    name: 'OpenCode',
    shortName: 'OpenCode',
    icon: 'agent-opencode',
    cssClass: 'agent-opencode',
    tagline: 'CLI Open Source',
  },
};

const FALLBACK_AGENT: AgentVisualIdentity = {
  id: 'generic',
  name: 'Agente IA',
  shortName: 'Agente',
  icon: 'bot',
  cssClass: 'agent-generic',
  tagline: 'Cliente compatible',
};

export function getAgentIdentity(agentId: AgentClientId | string | null | undefined): AgentVisualIdentity {
  if (!agentId) return FALLBACK_AGENT;
  return (
    AGENT_REGISTRY[agentId] ?? {
      ...FALLBACK_AGENT,
      id: agentId,
      name: agentId,
      shortName: agentId,
    }
  );
}
