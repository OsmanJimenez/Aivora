import type {
  AgentClientId,
  ResourceType,
  RuleEnforcement,
} from './models.js';

export type PromptOutputMode = 'compact' | 'standard' | 'standalone';

export interface ComposerResourceSelection {
  resourceId: string;
  slug: string;
  displayName: string;
  type: ResourceType;
  version: string;
  installedForTarget: boolean;
  installedPath?: string;
  enforcement?: RuleEnforcement;
  summary: string;
  contentMarkdown?: string;
}

export interface TaskSpecification {
  organizationId: string;
  organizationName: string;
  projectIds: string[];
  projectNames: string[];
  agentId: AgentClientId;
  objective: string;
  requirement: string;
  scope: string;
  acceptanceCriteria: string[];
  outputFormat: string;
  mode: PromptOutputMode;
  skills: ComposerResourceSelection[];
  archetypes: ComposerResourceSelection[];
  rules: ComposerResourceSelection[];
  knowledge: ComposerResourceSelection[];
  mcpServers: string[];
  validations: string[];
}

export interface CompiledPromptResult {
  mode: PromptOutputMode;
  prompt: string;
  estimatedTokens: number;
  tokenMethod: 'heuristic-chars-div-4';
  includedResources: {
    id: string;
    slug: string;
    type: ResourceType;
    version: string;
    mode: 'reference' | 'summary' | 'full';
  }[];
  warnings: string[];
}

export interface CompositionTemplate {
  id: string;
  name: string;
  description: string;
  organizationId: string;
  specification: Omit<TaskSpecification, 'requirement' | 'acceptanceCriteria'> & {
    defaultRequirement: string;
    defaultAcceptanceCriteria: string[];
    variables: { key: string; label: string; defaultValue: string }[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface CompositionHistoryEntry {
  id: string;
  organizationId: string;
  title: string;
  agentId: string;
  mode: PromptOutputMode;
  specification: TaskSpecification;
  compiledPrompt: string;
  estimatedTokens: number;
  status: 'generated' | 'copied' | 'exported' | 'executed' | 'verified';
  createdAt: string;
}

export function estimateTokensHeuristic(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function compileTaskSpecification(
  spec: TaskSpecification
): CompiledPromptResult {
  const warnings: string[] = [];
  const includedResources: CompiledPromptResult['includedResources'] = [];
  const sections: string[] = [];

  sections.push(`# Tarea: ${spec.objective || 'Sin título'}`);
  sections.push(
    [
      `- **Organización:** ${spec.organizationName}`,
      spec.projectNames.length > 0
        ? `- **Proyectos:** ${spec.projectNames.join(', ')}`
        : '- **Proyectos:** Sin proyecto específico',
      `- **Agente objetivo:** ${spec.agentId}`,
      `- **Modo de compilación:** ${spec.mode}`,
    ].join('\n')
  );

  if (spec.requirement.trim()) {
    sections.push(`## Requerimiento\n${spec.requirement.trim()}`);
  }

  if (spec.scope.trim()) {
    sections.push(`## Alcance\n${spec.scope.trim()}`);
  }

  if (spec.acceptanceCriteria.length > 0) {
    sections.push(
      `## Criterios de Aceptación\n${spec.acceptanceCriteria
        .filter((c) => c.trim().length > 0)
        .map((c, idx) => `${idx + 1}. ${c.trim()}`)
        .join('\n')}`
    );
  }

  // Mandatory rules are NEVER compressed away
  const mandatoryRules = spec.rules.filter((r) => r.enforcement === 'mandatory');
  const otherRules = spec.rules.filter((r) => r.enforcement !== 'mandatory');

  if (mandatoryRules.length > 0) {
    const lines = mandatoryRules.map((rule) => {
      includedResources.push({
        id: rule.resourceId,
        slug: rule.slug,
        type: 'rule',
        version: rule.version,
        mode: rule.contentMarkdown ? 'full' : 'summary',
      });
      if (rule.contentMarkdown && spec.mode !== 'compact') {
        return `### [OBLIGATORIA] ${rule.displayName} (v${rule.version})\n${rule.contentMarkdown.trim()}`;
      }
      return `- **[OBLIGATORIA] ${rule.displayName}** (\`${rule.slug}@${rule.version}\`): ${rule.summary}`;
    });
    sections.push(`## Reglas Obligatorias (No negociables)\n${lines.join('\n\n')}`);
  }

  if (spec.skills.length > 0) {
    const lines = spec.skills.map((skill) => {
      if (spec.mode === 'compact' && !skill.installedForTarget) {
        warnings.push(
          `La skill "${skill.displayName}" no está instalada para ${spec.agentId}; se incluyó resumen en lugar de referencia directa.`
        );
      }
      if (spec.mode === 'compact' && skill.installedForTarget && skill.installedPath) {
        includedResources.push({
          id: skill.resourceId,
          slug: skill.slug,
          type: 'skill',
          version: skill.version,
          mode: 'reference',
        });
        return `- **${skill.displayName}** (\`${skill.slug}@${skill.version}\`) — Instalada en \`${skill.installedPath}\``;
      }
      if (spec.mode === 'standalone' && skill.contentMarkdown) {
        includedResources.push({
          id: skill.resourceId,
          slug: skill.slug,
          type: 'skill',
          version: skill.version,
          mode: 'full',
        });
        return `### Skill: ${skill.displayName} (v${skill.version})\n${skill.contentMarkdown.trim()}`;
      }
      includedResources.push({
        id: skill.resourceId,
        slug: skill.slug,
        type: 'skill',
        version: skill.version,
        mode: 'summary',
      });
      return `- **${skill.displayName}** (\`${skill.slug}@${skill.version}\`): ${skill.summary}`;
    });
    sections.push(`## Skills Aplicables\n${lines.join('\n\n')}`);
  }

  if (spec.archetypes.length > 0) {
    const lines = spec.archetypes.map((arch) => {
      if (spec.mode === 'standalone' && arch.contentMarkdown) {
        includedResources.push({
          id: arch.resourceId,
          slug: arch.slug,
          type: 'archetype',
          version: arch.version,
          mode: 'full',
        });
        return `### Perspectiva: ${arch.displayName} (v${arch.version})\n${arch.contentMarkdown.trim()}`;
      }
      includedResources.push({
        id: arch.resourceId,
        slug: arch.slug,
        type: 'archetype',
        version: arch.version,
        mode: 'summary',
      });
      return `- **${arch.displayName}** (\`${arch.slug}@${arch.version}\`): ${arch.summary}`;
    });
    sections.push(`## Perspectivas / Arquetipos\n${lines.join('\n\n')}`);
  }

  if (otherRules.length > 0) {
    const lines = otherRules.map((rule) => {
      includedResources.push({
        id: rule.resourceId,
        slug: rule.slug,
        type: 'rule',
        version: rule.version,
        mode: spec.mode === 'standalone' && rule.contentMarkdown ? 'full' : 'summary',
      });
      if (spec.mode === 'standalone' && rule.contentMarkdown) {
        return `### ${rule.displayName} (v${rule.version})\n${rule.contentMarkdown.trim()}`;
      }
      return `- **${rule.displayName}** (\`${rule.slug}@${rule.version}\`, ${rule.enforcement ?? 'recommended'}): ${rule.summary}`;
    });
    sections.push(`## Reglas Recomendadas\n${lines.join('\n\n')}`);
  }

  if (spec.knowledge.length > 0) {
    const lines = spec.knowledge.map((k) => {
      if (spec.mode === 'standalone' && k.contentMarkdown) {
        includedResources.push({
          id: k.resourceId,
          slug: k.slug,
          type: 'knowledge',
          version: k.version,
          mode: 'full',
        });
        return `### Conocimiento: ${k.displayName} (v${k.version})\n${k.contentMarkdown.trim()}`;
      }
      includedResources.push({
        id: k.resourceId,
        slug: k.slug,
        type: 'knowledge',
        version: k.version,
        mode: 'summary',
      });
      return `- **${k.displayName}** (\`${k.slug}@${k.version}\`): ${k.summary}`;
    });
    sections.push(`## Contexto y Conocimiento Seleccionado\n${lines.join('\n\n')}`);
  }

  if (spec.mcpServers.length > 0) {
    sections.push(
      `## Integraciones MCP Autorizadas\n${spec.mcpServers.map((m) => `- ${m}`).join('\n')}`
    );
  }

  if (spec.validations.length > 0) {
    sections.push(
      `## Validaciones Esperadas\n${spec.validations
        .filter((v) => v.trim().length > 0)
        .map((v) => `- ${v.trim()}`)
        .join('\n')}`
    );
  }

  if (spec.outputFormat.trim()) {
    sections.push(`## Formato de Salida\n${spec.outputFormat.trim()}`);
  }

  const prompt = sections.join('\n\n---\n\n');
  return {
    mode: spec.mode,
    prompt,
    estimatedTokens: estimateTokensHeuristic(prompt),
    tokenMethod: 'heuristic-chars-div-4',
    includedResources,
    warnings,
  };
}
