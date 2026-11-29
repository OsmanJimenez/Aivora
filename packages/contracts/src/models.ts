export type ResourceType = 'skill' | 'archetype' | 'rule' | 'knowledge';

export type SyncPolicy = 'local-only' | 'remote-authorized';

export type ResourceClassification = 'public' | 'private' | 'restricted';

export type ResourceStatus = 'active' | 'draft' | 'deprecated' | 'archived';

export type DependencyRelationship =
  | 'embedded'
  | 'required'
  | 'recommended'
  | 'optional'
  | 'compatible'
  | 'related';

export type RuleEnforcement = 'mandatory' | 'recommended' | 'optional';

export type KnowledgeKind =
  | 'observed'
  | 'approved-doc'
  | 'example'
  | 'hypothesis'
  | 'obsolete';

export type ArchetypeMode =
  | 'prompt-perspective'
  | 'document-reference'
  | 'native-agent';

export type InstallationScope = 'library' | 'project' | 'organization' | 'global';

export type InstallationStatus =
  | 'installed'
  | 'integrity-verified'
  | 'client-confirmed'
  | 'operational'
  | 'pending-validation'
  | 'diverged'
  | 'damaged'
  | 'error';

export type AgentClientId =
  | 'antigravity'
  | 'vscode'
  | 'kiro'
  | 'codex'
  | 'gemini'
  | 'claude'
  | 'grok-build'
  | 'cursor'
  | 'windsurf'
  | 'opencode'
  | string;

export interface EmbeddedResourceItem {
  category: 'archetype' | 'rule' | 'knowledge' | 'workflow' | 'mcp';
  name: string;
  description: string;
  relativePath: string;
  sizeBytes: number;
  derivedName: boolean;
  sha256?: string;
}

export interface DuplicateMatchInfo {
  kind:
    | 'idempotent-match'
    | 'immutable-conflict'
    | 'new-version-candidate'
    | 'content-duplicate'
    | 'same-slug-different-namespace';
  existingResourceId: string;
  existingDisplayName: string;
  existingNamespace: string;
  existingSlug: string;
  existingVersion: string;
  message: string;
}

export interface ResourceImpactReport {
  resourceId: string;
  dependentResources: { id: string; displayName: string; slug: string; type: ResourceType }[];
  installationsCount: number;
  projectsAffected: string[];
  agentsAffected: string[];
  canDeleteSafely: boolean;
  blockReason: string | null;
}

export interface BatchInstallationPlan {
  resourceId: string;
  version: string;
  scope: InstallationScope;
  targets: InstallationPlan[];
  allowedCount: number;
  blockedCount: number;
  sharedPathWarnings: string[];
}

export interface BatchInstallationItemResult {
  agentId: AgentClientId;
  projectId: string | null;
  projectName: string | null;
  targetPath: string;
  status: 'success' | 'blocked' | 'error';
  installation?: InstallationRecord;
  error?: string;
}

export interface BatchInstallationResult {
  results: BatchInstallationItemResult[];
  successCount: number;
  failedCount: number;
}

export type AgentDetectionStatus =
  | 'not-detected'
  | 'detected'
  | 'compatible'
  | 'configured'
  | 'operational'
  | 'pending-validation'
  | 'error';

export interface Organization {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: 'personal' | 'enterprise' | 'global-library';
  syncPolicy: SyncPolicy;
  createdAt: string;
  updatedAt: string;
}

export interface AivoraManifestDependency {
  type: ResourceType;
  id: string;
  version: string;
  relationship: Exclude<DependencyRelationship, 'embedded'>;
}

export interface AivoraManifest {
  schemaVersion: '1.0';
  type: ResourceType;
  id: string;
  displayName?: string;
  version: string;
  category?: string;
  tags?: string[];
  dependencies?: AivoraManifestDependency[];
  embedded?: {
    archetypes?: string;
    rules?: string;
    knowledge?: string;
    workflows?: string;
  };
  requirements?: {
    capabilities?: string[];
  };
  permissions?: string[];
  distribution?: {
    classification?: ResourceClassification;
    syncPolicy?: SyncPolicy;
  };
}

export interface ResourceMetadata {
  // Skill (Agent Skills spec)
  allowedTools?: string[];
  compatibility?: string;
  // Archetype
  category?: string;
  responsibilities?: string[];
  specialization?: string[];
  principles?: string[];
  restrictions?: string[];
  activationConditions?: string[];
  antipatterns?: string[];
  decisionCriteria?: string[];
  expectedOutputs?: string[];
  collaborators?: string[];
  archetypeMode?: ArchetypeMode;
  // Rule
  authority?: string;
  scope?: string;
  enforcement?: RuleEnforcement;
  appliesWhen?: string[];
  exceptions?: string[];
  technologies?: string[];
  // Knowledge
  source?: string;
  repository?: string;
  commit?: string;
  dependencyVersion?: string;
  reviewedAt?: string;
  knowledgeKind?: KnowledgeKind;
  confidence?: 'high' | 'medium' | 'low';
  freshness?: 'current' | 'review-needed' | 'stale';
  // Generic extras
  author?: string;
  license?: string;
  [key: string]: unknown;
}

export interface ResourceRecord {
  id: string;
  type: ResourceType;
  namespace: string;
  slug: string;
  displayName: string;
  description: string;
  organizationId: string;
  latestVersion: string;
  tags: string[];
  provenance: string;
  license: string;
  compatibility: string;
  classification: ResourceClassification;
  syncPolicy: SyncPolicy;
  status: ResourceStatus;
  metadata: ResourceMetadata;
  embeddedCounts: {
    archetypes: number;
    rules: number;
    knowledge: number;
    workflows: number;
    mcp: number;
  };
  hasLocalChanges: boolean;
  remoteAvailable: boolean;
  updateAvailable: boolean;
  installationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceVersion {
  id: string;
  resourceId: string;
  version: string;
  baseVersion: string | null;
  author: string;
  provenance: string;
  changelog: string;
  manifestHash: string;
  fileCount: number;
  totalBytes: number;
  classification: ResourceClassification;
  syncPolicy: SyncPolicy;
  status: 'published' | 'staged' | 'yanked';
  publishedRemotely: boolean;
  metadata: ResourceMetadata;
  createdAt: string;
}

export interface ResourceFileEntry {
  id: string;
  versionId: string;
  relativePath: string;
  sha256: string;
  sizeBytes: number;
  mimeType: string;
  isBinary: boolean;
  embeddedType?: ResourceType | 'workflow' | 'mcp' | 'script' | 'asset' | 'doc';
}

export interface ResourceRelation {
  id: string;
  sourceResourceId: string;
  sourceVersion: string;
  targetResourceId: string | null;
  targetSlug: string;
  targetType: ResourceType;
  versionRange: string;
  relationship: DependencyRelationship;
  embeddedPath: string | null;
  resolved: boolean;
  targetDisplayName?: string;
  targetLatestVersion?: string;
}

export interface LocalProject {
  id: string;
  name: string;
  rootPath: string;
  organizationId: string;
  isGitRepo: boolean;
  gitBranch: string | null;
  technologies: string[];
  architecture: string;
  compatibleAgents: string[];
  installationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentClientInfo {
  id: AgentClientId;
  name: string;
  status: AgentDetectionStatus;
  version: string | null;
  executablePath: string | null;
  globalSkillsDir: string;
  projectSkillsSubdir: string;
  mcpConfigPath: string | null;
  supportedScopes: InstallationScope[];
  capabilities: string[];
  limitations: string[];
  installationCount: number;
}

export interface InstallationRecord {
  id: string;
  resourceId: string;
  resourceSlug: string;
  resourceDisplayName: string;
  resourceType: ResourceType;
  version: string;
  organizationId: string;
  projectId: string | null;
  projectName: string | null;
  agentId: AgentClientId;
  scope: InstallationScope;
  targetPath: string;
  status: InstallationStatus;
  updatePolicy: 'manual' | 'pin';
  gitExcluded: boolean;
  managedFiles: { relativePath: string; sha256: string }[];
  approvedPermissions: string[];
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InstallationPlan {
  resourceId: string;
  version: string;
  scope: InstallationScope;
  projectId: string | null;
  agentId: AgentClientId;
  targetPath: string;
  allowed: boolean;
  blockReason: string | null;
  newFiles: string[];
  modifiedFiles: string[];
  existingUnmanagedFiles: string[];
  dependenciesToInstall: {
    resourceId: string;
    slug: string;
    type: ResourceType;
    version: string;
    relationship: DependencyRelationship;
  }[];
  missingDependencies: {
    slug: string;
    type: ResourceType;
    versionRange: string;
    relationship: DependencyRelationship;
  }[];
  permissions: string[];
  warnings: string[];
  gitTrackedWarning: boolean;
}

export interface WorkingCopyRecord {
  id: string;
  resourceId: string;
  resourceSlug: string;
  resourceDisplayName: string;
  resourceType: ResourceType;
  baseVersion: string;
  localPath: string;
  status: 'clean' | 'modified' | 'conflict';
  changedFilesCount: number;
  lastScannedAt: string;
  createdAt: string;
}

export interface FileDiffItem {
  relativePath: string;
  changeType: 'added' | 'modified' | 'deleted' | 'unchanged';
  isBinary: boolean;
  oldHash: string | null;
  newHash: string | null;
  additions: number;
  deletions: number;
  hunks: string;
}

export interface DiffReport {
  baseLabel: string;
  targetLabel: string;
  files: FileDiffItem[];
  summary: {
    added: number;
    modified: number;
    deleted: number;
    totalAdditions: number;
    totalDeletions: number;
  };
  suggestedBump: 'patch' | 'minor' | 'major';
  secretWarnings: string[];
}

export interface McpServerConfig {
  id: string;
  name: string;
  organizationId: string;
  resourceId: string | null;
  transport: 'stdio' | 'http' | 'sse';
  command: string | null;
  args: string[];
  url: string | null;
  envKeys: string[];
  authorized: boolean;
  status: 'defined' | 'configured' | 'validated' | 'error';
  targetAgents: string[];
  projectId: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HealthIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category:
    | 'installation'
    | 'changes'
    | 'dependency'
    | 'sync'
    | 'agent'
    | 'mcp'
    | 'storage'
    | 'security';
  title: string;
  description: string;
  resourceId?: string;
  scope?: string;
  cause: string;
  impact: string;
  actionLabel: string;
  actionRoute: string;
  evidence: string;
}

export interface HealthOverview {
  runtimeVersion: string;
  dataDir: string;
  port: number;
  platform: string;
  nodeVersion: string;
  authenticated: boolean;
  cloudConfigured: boolean;
  counts: {
    organizations: number;
    resources: number;
    skills: number;
    archetypes: number;
    rules: number;
    knowledge: number;
    projects: number;
    agentsDetected: number;
    installations: number;
    workingCopiesDirty: number;
    mcpServers: number;
    outboxPending: number;
  };
  storage: {
    localDbBytes: number;
    localObjectsBytes: number;
    totalLocalBytes: number;
  };
  issues: HealthIssue[];
}

export interface OperationLogEntry {
  id: string;
  operation: string;
  status: 'started' | 'completed' | 'failed' | 'warning';
  resourceId: string | null;
  summary: string;
  details: Record<string, unknown>;
  createdAt: string;
}
