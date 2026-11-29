import type { BadgeTone } from '@osmanjimenez/atralume/badge';
import type {
  InstallationScope,
  InstallationStatus,
  Organization,
  ResourceClassification,
  ResourceType,
  SyncPolicy,
} from '@aivora/contracts';

export interface LabelPresentation {
  label: string;
  tone: BadgeTone;
  icon?: string;
}

export function getInstallationStatusPresentation(status: InstallationStatus | string): LabelPresentation {
  switch (status) {
    case 'integrity-verified':
      return { label: 'Integridad verificada', tone: 'success', icon: 'check-circle' };
    case 'installed':
      return { label: 'Instalado', tone: 'info', icon: 'check' };
    case 'pending-validation':
      return { label: 'Pendiente de verificación', tone: 'warning', icon: 'alert-triangle' };
    case 'diverged':
      return { label: 'Modificado externamente', tone: 'warning', icon: 'alert-triangle' };
    case 'damaged':
      return { label: 'Integridad dañada', tone: 'error', icon: 'alert-triangle' };
    case 'uninstalled':
      return { label: 'Desinstalado', tone: 'neutral' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getSyncPolicyPresentation(policy: SyncPolicy | string): LabelPresentation {
  switch (policy) {
    case 'local-only':
      return { label: 'Solo local', tone: 'neutral' };
    case 'remote-authorized':
      return { label: 'Sincronización autorizada', tone: 'info' };
    default:
      return { label: policy, tone: 'neutral' };
  }
}

export function getScopeLabel(scope: InstallationScope | string): string {
  switch (scope) {
    case 'global':
      return 'Global';
    case 'project':
      return 'Proyecto';
    default:
      return scope;
  }
}

export function getResourceTypePresentation(type: ResourceType | string): LabelPresentation {
  switch (type) {
    case 'skill':
      return { label: 'Skill', tone: 'primary', icon: 'zap' };
    case 'archetype':
      return { label: 'Arquetipo', tone: 'info', icon: 'users' };
    case 'rule':
      return { label: 'Regla', tone: 'warning', icon: 'shield' };
    case 'knowledge':
      return { label: 'Conocimiento', tone: 'success', icon: 'book' };
    default:
      return { label: type, tone: 'neutral' };
  }
}

export function getOrgKindLabel(kind: Organization['kind'] | string): string {
  switch (kind) {
    case 'personal':
      return 'Personal';
    case 'enterprise':
      return 'Empresarial';
    case 'global-library':
      return 'Biblioteca Global';
    default:
      return kind;
  }
}

export function getClassificationLabel(classification: ResourceClassification | string): string {
  switch (classification) {
    case 'public':
      return 'Pública';
    case 'internal':
      return 'Interna';
    case 'restricted':
      return 'Restringida';
    case 'confidential':
      return 'Confidencial';
    default:
      return classification;
  }
}

export function getCapabilityLabel(capability: string): string {
  const map: Record<string, string> = {
    'agent-skills': 'Agent Skills',
    mcp: 'Servidores MCP',
    'steering-rules': 'Reglas de steering',
    'cli-execution': 'Ejecución CLI',
    'context-files': 'Archivos de contexto',
    'custom-agents': 'Subagentes',
  };
  return map[capability] ?? capability;
}

export function getSeverityPresentation(severity: string): LabelPresentation {
  switch (severity) {
    case 'error':
    case 'critical':
      return { label: 'Crítico', tone: 'error', icon: 'alert-triangle' };
    case 'warning':
      return { label: 'Atención', tone: 'warning', icon: 'alert-triangle' };
    case 'info':
      return { label: 'Informativo', tone: 'info', icon: 'info' };
    default:
      return { label: severity, tone: 'neutral' };
  }
}
