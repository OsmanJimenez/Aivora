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

export function getSyncSessionStatusPresentation(status: string): LabelPresentation {
  switch (status) {
    case 'completed':
      return { label: 'Completada', tone: 'success', icon: 'check-circle' };
    case 'completed_with_warnings':
      return { label: 'Completada con advertencias', tone: 'warning', icon: 'alert-triangle' };
    case 'partial':
    case 'partial_conflict':
      return { label: 'Parcial', tone: 'warning', icon: 'alert-triangle' };
    case 'requires_reconciliation':
      return { label: 'Requiere reconciliación', tone: 'warning', icon: 'alert-triangle' };
    case 'running':
      return { label: 'En curso', tone: 'info', icon: 'refresh' };
    case 'pending':
      return { label: 'Pendiente', tone: 'neutral' };
    case 'interrupted':
      return { label: 'Interrumpida', tone: 'warning' };
    case 'cancelled':
      return { label: 'Cancelada', tone: 'neutral' };
    case 'failed':
    case 'error':
      return { label: 'Fallida', tone: 'error', icon: 'alert-triangle' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getConsistencyStatePresentation(state: string): LabelPresentation {
  switch (state) {
    case 'backed_up':
      return { label: 'Local y respaldado (ZIP)', tone: 'success', icon: 'check-circle' };
    case 'local_only_unbacked':
      return { label: 'Solo local (sin respaldo ZIP)', tone: 'warning', icon: 'alert-triangle' };
    case 'local_incomplete_recoverable':
      return { label: 'Local incompleto (recuperable)', tone: 'warning', icon: 'download' };
    case 'local_incomplete_unbacked':
      return { label: 'Registro local incompleto', tone: 'error', icon: 'alert-triangle' };
    case 'remote_available_for_download':
      return { label: 'Disponible para descarga', tone: 'info', icon: 'download' };
    case 'remote_metadata_only':
      return { label: 'Metadatos sin ZIP remoto', tone: 'error', icon: 'alert-triangle' };
    case 'unregistered_local_files':
      return { label: 'Archivos sin registro SQLite', tone: 'warning', icon: 'alert-triangle' };
    case 'requires_reconciliation':
      return { label: 'Requiere reconciliación', tone: 'warning', icon: 'refresh' };
    default:
      return { label: 'No encontrado', tone: 'neutral' };
  }
}

export function getLogLevelPresentation(level: string): LabelPresentation {
  switch (level) {
    case 'FATAL':
    case 'ERROR':
      return { label: level === 'FATAL' ? 'Fatal' : 'Error', tone: 'error' };
    case 'WARN':
      return { label: 'Advertencia', tone: 'warning' };
    case 'INFO':
      return { label: 'Info', tone: 'info' };
    case 'DEBUG':
      return { label: 'Depuración', tone: 'neutral' };
    case 'TRACE':
      return { label: 'Traza', tone: 'neutral' };
    default:
      return { label: level, tone: 'neutral' };
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
