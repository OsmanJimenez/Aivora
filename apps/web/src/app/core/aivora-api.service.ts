import { inject, Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import type {
  AgentClientInfo,
  AuthSession,
  BatchInstallationPlan,
  BatchInstallationResult,
  CompiledPromptResult,
  CompositionHistoryEntry,
  CompositionTemplate,
  DiffReport,
  EmbeddedResourceItem,
  HealthOverview,
  InstallationPlan,
  InstallationRecord,
  LocalProject,
  McpServerConfig,
  ObservabilityLogLevel,
  OperationLogEntry,
  Organization,
  ResourceDiagnosticReport,
  ResourceFileEntry,
  ResourceRecord,
  ResourceRelation,
  ResourceType,
  ResourceVersion,
  SanitizedAuthSession,
  StorageOverview,
  StructuredLogQueryResult,
  SyncPolicy,
  SyncSessionRecord,
  SyncStatusOverview,
  SyncTimelineStep,
  TaskSpecification,
  WorkingCopyRecord,
} from '@aivora/contracts';

export type { SyncSessionRecord };

export interface ResourceDetailPayload {
  resource: ResourceRecord;
  versions: ResourceVersion[];
  relations: { outgoing: ResourceRelation[]; incoming: ResourceRelation[] };
  files: ResourceFileEntry[];
  embeddedResources: EmbeddedResourceItem[];
  installations: InstallationRecord[];
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type SyncStatusWithDevice = SyncStatusOverview;

@Injectable({ providedIn: 'root' })
export class AivoraApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/local-api';
  readonly isLocalOrigin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  private readonly isLocalHost = this.isLocalOrigin;
  private bootstrapPromise: Promise<void> | null = null;
  private cloudResourcesCache: ResourceRecord[] = [];

  readonly localRuntimeOnline = signal<boolean>(false);
  readonly bootstrapped = signal<boolean>(false);
  readonly cloudApiUrl = signal<string>(
    (typeof localStorage !== 'undefined' && localStorage.getItem('aivora_cloud_api_url')) ||
    'https://aivora-api.osmanjimenez.dev'
  );
  readonly organizations = signal<Organization[]>([]);
  readonly activeOrgId = signal<string | null>(null);
  readonly health = signal<HealthOverview | null>(null);
  readonly theme = signal<ThemeMode>('system');
  readonly globalSearch = signal<string>('');
  readonly authSession = signal<AuthSession>({
    mode: 'local',
    token: null,
    expiresAt: null,
    user: null,
  });
  readonly syncStatus = signal<SyncStatusWithDevice | null>(null);
  readonly syncRunning = signal<boolean>(false);
  readonly syncPhase = signal<string | null>(null);

  readonly hasActiveSession = computed(
    () =>
      this.localRuntimeOnline() ||
      (this.authSession().mode === 'remote' && Boolean(this.authSession().token))
  );

  readonly activeOrganization = computed(() => {
    const id = this.activeOrgId();
    return this.organizations().find((o) => o.id === id) ?? null;
  });

  readonly effectiveTheme = computed<'light' | 'dark'>(() => {
    const t = this.theme();
    if (t === 'light' || t === 'dark') return t;
    return typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  constructor() {
    this.initTheme();
  }

  private initTheme(): void {
    const saved = (localStorage.getItem('aivora_theme') as ThemeMode | null) ?? 'system';
    this.setTheme(saved);
  }

  setTheme(mode: ThemeMode): void {
    this.theme.set(mode);
    localStorage.setItem('aivora_theme', mode);
    document.documentElement.setAttribute('data-atr-theme', mode);
  }

  toggleTheme(): void {
    this.setTheme(this.effectiveTheme() === 'dark' ? 'light' : 'dark');
  }

  cycleTheme(): void {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const idx = order.indexOf(this.theme());
    this.setTheme(order[(idx + 1) % order.length]);
  }

  renderSafeMarkdown(md: string): string {
    const cleaned = (md || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
    const rawHtml = marked.parse(cleaned, { async: false }) as string;
    return DOMPurify.sanitize(rawHtml, {
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick'],
    });
  }

  private readonly identraUrl = 'https://identra-api.osmanjimenez.dev';
  private readonly identraClientId = 'aivora-web';

  private readTabAccessSession(): AuthSession | null {
    try {
      const raw = sessionStorage.getItem('aivora_web_access');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthSession;
      const exp = parsed.expiresAt ? Date.parse(parsed.expiresAt) : null;
      if (parsed.mode === 'remote' && parsed.token && (!exp || exp > Date.now())) {
        return parsed;
      }
      sessionStorage.removeItem('aivora_web_access');
      return null;
    } catch {
      sessionStorage.removeItem('aivora_web_access');
      return null;
    }
  }

  private async restoreWebSession(): Promise<void> {
    const tabSession = this.readTabAccessSession();
    try {
      const raw = localStorage.getItem('aivora_web_session');
      if (!raw && !tabSession) return;
      const parsed = raw ? (JSON.parse(raw) as AuthSession) : tabSession!;
      if (parsed.mode !== 'remote') {
        localStorage.removeItem('aivora_web_session');
        return;
      }

      // 1. Intentar renovación silenciosa vía cookie HttpOnly de Identra (funciona same-site en aivora.osmanjimenez.dev)
      const res = await fetch(`${this.identraUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Identra-Client': this.identraClientId,
        },
        body: JSON.stringify({ clientId: this.identraClientId }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          accessToken: string;
          expiresAt: string;
          identity: { id: string; username: string; displayName: string; email: string | null };
        };
        const refreshed: AuthSession = {
          mode: 'remote',
          token: data.accessToken,
          expiresAt: data.expiresAt,
          user: {
            id: data.identity.id,
            email: data.identity.email ?? parsed.user?.email ?? '',
            name: data.identity.displayName || data.identity.username,
          },
        };
        this.authSession.set(refreshed);
        sessionStorage.setItem('aivora_web_access', JSON.stringify(refreshed));
        return;
      }

      // 2. Fallback para orígenes cross-site (ej. osmanjimenez.github.io) donde el navegador bloquea cookies third-party:
      // conservar el accessToken vigente de la pestaña sin expulsar al usuario al recargar.
      if (tabSession) {
        this.authSession.set(tabSession);
        return;
      }

      localStorage.removeItem('aivora_web_session');
    } catch {
      if (tabSession) {
        this.authSession.set(tabSession);
      }
    }
  }

  async bootstrap(): Promise<void> {
    if (this.bootstrapPromise) return this.bootstrapPromise;

    this.bootstrapPromise = (async () => {
      // Never probe /local-api/* on non-localhost origins (e.g. GitHub Pages) to avoid 404 noise.
      // Only restore browser web session (Identra aivora-web) outside localhost; localhost uses local-api (aivora-local).
      if (!this.isLocalHost) {
        await this.restoreWebSession();
        this.localRuntimeOnline.set(false);
        if (this.authSession().mode === 'remote' && this.authSession().token) {
          await this.loadCloudCatalog().catch(() => undefined);
        }
        this.bootstrapped.set(true);
        return;
      }

      try {
        const [health, orgs, syncStatus] = await Promise.all([
          this.getHealth(),
          this.listOrganizations(),
          this.getSyncStatus(),
        ]);
        this.health.set(health);
        this.organizations.set(orgs);
        this.syncStatus.set(syncStatus);
        if (syncStatus.session) {
          this.authSession.set({
            mode: syncStatus.session.mode,
            token: null,
            expiresAt: syncStatus.session.expiresAt,
            user: syncStatus.session.user,
          });
        }
        this.localRuntimeOnline.set(true);

        const savedOrg = localStorage.getItem('aivora_active_org');
        if (savedOrg && orgs.some((o) => o.id === savedOrg)) {
          this.activeOrgId.set(savedOrg);
        } else if (orgs.length > 0) {
          this.selectOrganization(orgs[0].id);
        }
      } catch {
        this.localRuntimeOnline.set(false);
      } finally {
        this.bootstrapped.set(true);
      }
    })();

    return this.bootstrapPromise;
  }

  selectOrganization(id: string | null): void {
    this.activeOrgId.set(id);
    if (id) localStorage.setItem('aivora_active_org', id);
    else localStorage.removeItem('aivora_active_org');
  }

  updateResourceSyncPolicy(id: string, syncPolicy: SyncPolicy): Promise<ResourceRecord> {
    return firstValueFrom(
      this.http.patch<ResourceRecord>(`${this.base}/resources/${id}/sync-policy`, { syncPolicy })
    );
  }

  // Health & Logs
  getHealth(): Promise<HealthOverview> {
    return firstValueFrom(this.http.get<HealthOverview>(`${this.base}/health`));
  }

  getLogs(): Promise<OperationLogEntry[]> {
    return firstValueFrom(this.http.get<OperationLogEntry[]>(`${this.base}/logs`));
  }

  async loadCloudCatalog(): Promise<{ organizations: Organization[]; resources: ResourceRecord[] }> {
    const token = this.authSession().token;
    if (!token) return { organizations: [], resources: [] };
    const res = await fetch(`${this.cloudApiUrl()}/api/sync/pull?since=0&limit=200`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return { organizations: [], resources: [] };
    const data = (await res.json()) as {
      organizations?: Organization[];
      resources?: ResourceRecord[];
    };
    const orgs = data.organizations ?? [];
    const resources = data.resources ?? [];
    this.organizations.set(orgs);
    this.cloudResourcesCache = resources;
    if (!this.activeOrgId() && orgs.length > 0) {
      this.selectOrganization(orgs[0].id);
    }
    return { organizations: orgs, resources };
  }

  // Organizations
  async listOrganizations(): Promise<Organization[]> {
    if (!this.localRuntimeOnline() && this.authSession().token) {
      const { organizations } = await this.loadCloudCatalog();
      return organizations;
    }
    const list = await firstValueFrom(this.http.get<Organization[]>(`${this.base}/organizations`));
    this.organizations.set(list);
    return list;
  }

  async createOrganization(body: {
    name: string;
    description?: string;
    kind: Organization['kind'];
    syncPolicy?: SyncPolicy;
  }): Promise<Organization> {
    const created = await firstValueFrom(
      this.http.post<Organization>(`${this.base}/organizations`, body)
    );
    await this.listOrganizations();
    this.selectOrganization(created.id);
    return created;
  }

  async updateOrganization(
    id: string,
    body: { name?: string; description?: string; kind?: Organization['kind']; syncPolicy?: SyncPolicy }
  ): Promise<Organization> {
    const updated = await firstValueFrom(
      this.http.patch<Organization>(`${this.base}/organizations/${id}`, body)
    );
    await this.listOrganizations();
    return updated;
  }

  async deleteOrganization(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/organizations/${id}`));
    const list = await this.listOrganizations();
    if (this.activeOrgId() === id) {
      this.selectOrganization(list[0]?.id ?? null);
    }
  }

  // Resources
  async listResources(params?: {
    organizationId?: string;
    type?: ResourceType;
    q?: string;
  }): Promise<ResourceRecord[]> {
    if (!this.localRuntimeOnline() && this.authSession().token) {
      if (this.cloudResourcesCache.length === 0) {
        await this.loadCloudCatalog().catch(() => undefined);
      }
      const q = params?.q?.trim().toLowerCase();
      return this.cloudResourcesCache.filter((r) => {
        if (params?.organizationId && r.organizationId !== params.organizationId) return false;
        if (params?.type && r.type !== params.type) return false;
        if (
          q &&
          !r.displayName.toLowerCase().includes(q) &&
          !r.slug.toLowerCase().includes(q) &&
          !r.description.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
    }
    const query = new URLSearchParams();
    if (params?.organizationId) query.set('organizationId', params.organizationId);
    if (params?.type) query.set('type', params.type);
    if (params?.q) query.set('q', params.q);
    const qs = query.toString();
    return firstValueFrom(
      this.http.get<ResourceRecord[]>(`${this.base}/resources${qs ? '?' + qs : ''}`)
    );
  }

  getResourceDetail(id: string): Promise<ResourceDetailPayload> {
    return firstValueFrom(this.http.get<ResourceDetailPayload>(`${this.base}/resources/${id}`));
  }

  getVersionFiles(id: string, version: string): Promise<ResourceFileEntry[]> {
    return firstValueFrom(
      this.http.get<ResourceFileEntry[]>(`${this.base}/resources/${id}/versions/${version}/files`)
    );
  }

  readVersionFile(
    id: string,
    version: string,
    path: string
  ): Promise<{ content: string; isBinary: boolean; sha256: string }> {
    return firstValueFrom(
      this.http.get<{ content: string; isBinary: boolean; sha256: string }>(
        `${this.base}/resources/${id}/versions/${version}/file?path=${encodeURIComponent(path)}`
      )
    );
  }

  diffVersions(id: string, from: string, to: string): Promise<DiffReport> {
    return firstValueFrom(
      this.http.get<DiffReport>(
        `${this.base}/resources/${id}/diff?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      )
    );
  }

  inspectZip(
    file: File,
    organizationId?: string,
    namespace?: string
  ): Promise<Record<string, unknown>> {
    const fd = new FormData();
    fd.append('file', file);
    if (organizationId) fd.append('organizationId', organizationId);
    if (namespace) fd.append('namespace', namespace);
    return firstValueFrom(
      this.http.post<Record<string, unknown>>(`${this.base}/resources/import/inspect-zip`, fd)
    );
  }

  inspectNewVersionForResource(
    resourceId: string,
    source: { file?: File; directoryPath?: string; workingCopyId?: string }
  ): Promise<{
    resource: ResourceRecord;
    sourceLabel: string;
    identityStatus: 'match' | 'idempotent' | 'immutable-conflict' | 'slug-mismatch';
    preview: Record<string, unknown>;
    diff: DiffReport;
    embeddedDelta: {
      added: EmbeddedResourceItem[];
      removed: EmbeddedResourceItem[];
      totalBefore: number;
      totalAfter: number;
    };
    changelogContent: string | null;
    installations: InstallationRecord[];
  }> {
    if (source.file) {
      const fd = new FormData();
      fd.append('file', source.file);
      return firstValueFrom(
        this.http.post<{
          resource: ResourceRecord;
          sourceLabel: string;
          identityStatus: 'match' | 'idempotent' | 'immutable-conflict' | 'slug-mismatch';
          preview: Record<string, unknown>;
          diff: DiffReport;
          embeddedDelta: {
            added: EmbeddedResourceItem[];
            removed: EmbeddedResourceItem[];
            totalBefore: number;
            totalAfter: number;
          };
          changelogContent: string | null;
          installations: InstallationRecord[];
        }>(`${this.base}/resources/${resourceId}/versions/inspect`, fd)
      );
    }
    return firstValueFrom(
      this.http.post<{
        resource: ResourceRecord;
        sourceLabel: string;
        identityStatus: 'match' | 'idempotent' | 'immutable-conflict' | 'slug-mismatch';
        preview: Record<string, unknown>;
        diff: DiffReport;
        embeddedDelta: {
          added: EmbeddedResourceItem[];
          removed: EmbeddedResourceItem[];
          totalBefore: number;
          totalAfter: number;
        };
        changelogContent: string | null;
        installations: InstallationRecord[];
      }>(`${this.base}/resources/${resourceId}/versions/inspect`, {
        directoryPath: source.directoryPath,
        workingCopyId: source.workingCopyId,
      })
    );
  }

  publishNewVersionForResource(
    resourceId: string,
    params: {
      file?: File;
      directoryPath?: string;
      workingCopyId?: string;
      version?: string;
      changelog?: string;
    }
  ): Promise<{ resource: ResourceRecord; version: ResourceVersion }> {
    if (params.file) {
      const fd = new FormData();
      fd.append('file', params.file);
      if (params.version) fd.append('version', params.version);
      if (params.changelog) fd.append('changelog', params.changelog);
      return firstValueFrom(
        this.http.post<{ resource: ResourceRecord; version: ResourceVersion }>(
          `${this.base}/resources/${resourceId}/versions/publish`,
          fd
        )
      );
    }
    return firstValueFrom(
      this.http.post<{ resource: ResourceRecord; version: ResourceVersion }>(
        `${this.base}/resources/${resourceId}/versions/publish`,
        {
          directoryPath: params.directoryPath,
          workingCopyId: params.workingCopyId,
          version: params.version,
          changelog: params.changelog,
        }
      )
    );
  }

  switchInstallationVersion(
    installationId: string,
    version: string,
    overwriteUnmanaged = false
  ): Promise<InstallationRecord> {
    return firstValueFrom(
      this.http.post<InstallationRecord>(
        `${this.base}/installations/${installationId}/switch-version`,
        { version, overwriteUnmanaged }
      )
    );
  }

  bulkInstallationAction(body: {
    installationIds: string[];
    action: 'verify' | 'update-version' | 'repair' | 'reinstall' | 'uninstall';
    version?: string;
  }): Promise<{
    results: {
      installationId: string;
      agentId: string;
      resourceDisplayName: string;
      status: 'success' | 'error';
      message: string;
      installation?: InstallationRecord;
    }[];
    successCount: number;
    failedCount: number;
  }> {
    return firstValueFrom(
      this.http.post<{
        results: {
          installationId: string;
          agentId: string;
          resourceDisplayName: string;
          status: 'success' | 'error';
          message: string;
          installation?: InstallationRecord;
        }[];
        successCount: number;
        failedCount: number;
      }>(`${this.base}/installations/bulk-action`, body)
    );
  }

  importZip(params: {
    file: File;
    organizationId: string;
    displayName?: string;
    syncPolicy?: SyncPolicy;
  }): Promise<{ resource: ResourceRecord }> {
    const fd = new FormData();
    fd.append('file', params.file);
    fd.append('organizationId', params.organizationId);
    if (params.displayName) fd.append('displayName', params.displayName);
    if (params.syncPolicy) fd.append('syncPolicy', params.syncPolicy);
    return firstValueFrom(
      this.http.post<{ resource: ResourceRecord }>(`${this.base}/resources/import/zip`, fd)
    );
  }

  importDirectory(body: {
    organizationId: string;
    directoryPath: string;
    displayName?: string;
    syncPolicy?: SyncPolicy;
  }): Promise<{ resource: ResourceRecord }> {
    return firstValueFrom(
      this.http.post<{ resource: ResourceRecord }>(`${this.base}/resources/import/directory`, body)
    );
  }

  createResource(body: {
    organizationId: string;
    type: ResourceType;
    displayName: string;
    slug?: string;
    version?: string;
    contentMarkdown: string;
    syncPolicy?: SyncPolicy;
  }): Promise<{ resource: ResourceRecord }> {
    return firstValueFrom(
      this.http.post<{ resource: ResourceRecord }>(`${this.base}/resources/create`, body)
    );
  }

  loadSyntheticExamples(
    organizationId: string
  ): Promise<{ imported: ResourceRecord[]; skipped: string[] }> {
    return firstValueFrom(
      this.http.post<{ imported: ResourceRecord[]; skipped: string[] }>(
        `${this.base}/resources/load-examples`,
        { organizationId }
      )
    );
  }

  deleteResource(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/resources/${id}`));
  }

  extractEmbeddedResource(
    sourceResourceId: string,
    body: {
      sourceVersion?: string;
      relativePath: string;
      organizationId?: string;
      namespace?: string;
      displayName?: string;
      slug?: string;
      version?: string;
    }
  ): Promise<{ resource: ResourceRecord; version: ResourceVersion }> {
    return firstValueFrom(
      this.http.post<{ resource: ResourceRecord; version: ResourceVersion }>(
        `${this.base}/resources/${sourceResourceId}/extract-embedded`,
        body
      )
    );
  }

  getResourceImpact(id: string): Promise<Record<string, unknown>> {
    return firstValueFrom(this.http.get<Record<string, unknown>>(`${this.base}/resources/${id}/impact`));
  }

  exportResourceUrl(id: string, version?: string): string {
    return `${this.base}/resources/${id}/export${version ? '?version=' + encodeURIComponent(version) : ''}`;
  }

  exportCdkUrl(): string {
    return `${this.base}/cdk/export`;
  }

  // Projects
  listProjects(organizationId?: string): Promise<LocalProject[]> {
    const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
    return firstValueFrom(this.http.get<LocalProject[]>(`${this.base}/projects${qs}`));
  }

  registerProject(body: {
    name?: string;
    rootPath: string;
    organizationId: string;
  }): Promise<LocalProject> {
    return firstValueFrom(this.http.post<LocalProject>(`${this.base}/projects`, body));
  }

  discoverProjects(
    parentDir: string
  ): Promise<{ name: string; rootPath: string; technologies: string[] }[]> {
    return firstValueFrom(
      this.http.post<{ name: string; rootPath: string; technologies: string[] }[]>(
        `${this.base}/projects/discover`,
        { parentDir }
      )
    );
  }

  updateProject(
    id: string,
    body: { name?: string; rootPath?: string; organizationId?: string }
  ): Promise<LocalProject> {
    return firstValueFrom(this.http.patch<LocalProject>(`${this.base}/projects/${id}`, body));
  }

  unlinkProject(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/projects/${id}`));
  }

  // Agents & Installations
  listAgents(): Promise<AgentClientInfo[]> {
    return firstValueFrom(this.http.get<AgentClientInfo[]>(`${this.base}/agents`));
  }

  listInstallations(filters?: {
    resourceId?: string;
    projectId?: string;
    agentId?: string;
    organizationId?: string;
  }): Promise<InstallationRecord[]> {
    const q = new URLSearchParams();
    if (filters?.resourceId) q.set('resourceId', filters.resourceId);
    if (filters?.projectId) q.set('projectId', filters.projectId);
    if (filters?.agentId) q.set('agentId', filters.agentId);
    if (filters?.organizationId) q.set('organizationId', filters.organizationId);
    const qs = q.toString();
    return firstValueFrom(
      this.http.get<InstallationRecord[]>(`${this.base}/installations${qs ? '?' + qs : ''}`)
    );
  }

  planInstallation(body: {
    resourceId: string;
    version?: string;
    scope: 'project' | 'global';
    projectId?: string | null;
    agentId: string;
  }): Promise<InstallationPlan> {
    return firstValueFrom(this.http.post<InstallationPlan>(`${this.base}/installations/plan`, body));
  }

  planBatchInstallation(body: {
    resourceId: string;
    version?: string;
    scope: 'project' | 'global';
    projectIds?: string[];
    agentIds: string[];
  }): Promise<BatchInstallationPlan> {
    return firstValueFrom(
      this.http.post<BatchInstallationPlan>(`${this.base}/installations/plan-batch`, body)
    );
  }

  installBatch(body: {
    resourceId: string;
    version?: string;
    scope: 'project' | 'global';
    projectIds?: string[];
    agentIds: string[];
    overwriteUnmanaged?: boolean;
    addToGitExclude?: boolean;
  }): Promise<BatchInstallationResult> {
    return firstValueFrom(
      this.http.post<BatchInstallationResult>(`${this.base}/installations/batch`, body)
    );
  }

  installResource(body: {
    resourceId: string;
    version?: string;
    scope: 'project' | 'global';
    projectId?: string | null;
    agentId: string;
    overwriteUnmanaged?: boolean;
    addToGitExclude?: boolean;
  }): Promise<InstallationRecord> {
    return firstValueFrom(this.http.post<InstallationRecord>(`${this.base}/installations`, body));
  }

  verifyInstallation(id: string): Promise<{
    installation: InstallationRecord;
    missingFiles: string[];
    modifiedFiles: string[];
  }> {
    return firstValueFrom(
      this.http.post<{
        installation: InstallationRecord;
        missingFiles: string[];
        modifiedFiles: string[];
      }>(`${this.base}/installations/${id}/verify`, {})
    );
  }

  repairInstallation(id: string): Promise<InstallationRecord> {
    return firstValueFrom(
      this.http.post<InstallationRecord>(`${this.base}/installations/${id}/repair`, {})
    );
  }

  uninstallInstallation(id: string): Promise<{ removedFiles: number; preservedModifiedFiles: string[] }> {
    return firstValueFrom(
      this.http.delete<{ removedFiles: number; preservedModifiedFiles: string[] }>(
        `${this.base}/installations/${id}`
      )
    );
  }

  // Working Copies
  listWorkingCopies(): Promise<WorkingCopyRecord[]> {
    return firstValueFrom(this.http.get<WorkingCopyRecord[]>(`${this.base}/working-copies`));
  }

  openWorkingCopy(resourceId: string, baseVersion?: string): Promise<WorkingCopyRecord> {
    return firstValueFrom(
      this.http.post<WorkingCopyRecord>(`${this.base}/working-copies`, { resourceId, baseVersion })
    );
  }

  scanWorkingCopy(id: string): Promise<{ workingCopy: WorkingCopyRecord; diff: DiffReport }> {
    return firstValueFrom(
      this.http.get<{ workingCopy: WorkingCopyRecord; diff: DiffReport }>(
        `${this.base}/working-copies/${id}/diff`
      )
    );
  }

  publishWorkingCopy(
    id: string,
    body: { newVersion?: string; changelog: string }
  ): Promise<{ resource: ResourceRecord }> {
    return firstValueFrom(
      this.http.post<{ resource: ResourceRecord }>(`${this.base}/working-copies/${id}/publish`, body)
    );
  }

  closeWorkingCopy(id: string, deleteFolder = false): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/working-copies/${id}?deleteFolder=${deleteFolder}`)
    );
  }

  // MCP
  listMcpServers(organizationId?: string): Promise<McpServerConfig[]> {
    const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
    return firstValueFrom(this.http.get<McpServerConfig[]>(`${this.base}/mcp${qs}`));
  }

  registerMcpServer(body: Record<string, unknown>): Promise<McpServerConfig> {
    return firstValueFrom(this.http.post<McpServerConfig>(`${this.base}/mcp`, body));
  }

  authorizeMcpServer(id: string, authorized: boolean): Promise<McpServerConfig> {
    return firstValueFrom(
      this.http.post<McpServerConfig>(`${this.base}/mcp/${id}/authorize`, { authorized })
    );
  }

  deleteMcpServer(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/mcp/${id}`));
  }

  // Composer
  compileComposition(
    spec: TaskSpecification
  ): Promise<CompiledPromptResult & { historyId: string }> {
    return firstValueFrom(
      this.http.post<CompiledPromptResult & { historyId: string }>(
        `${this.base}/compositions/compile`,
        spec
      )
    );
  }

  listTemplates(organizationId?: string): Promise<CompositionTemplate[]> {
    const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
    return firstValueFrom(
      this.http.get<CompositionTemplate[]>(`${this.base}/compositions/templates${qs}`)
    );
  }

  saveTemplate(body: Record<string, unknown>): Promise<CompositionTemplate> {
    return firstValueFrom(
      this.http.post<CompositionTemplate>(`${this.base}/compositions/templates`, body)
    );
  }

  listCompositionHistory(): Promise<CompositionHistoryEntry[]> {
    return firstValueFrom(
      this.http.get<CompositionHistoryEntry[]>(`${this.base}/compositions/history`)
    );
  }

  // Sync & Auth
  async getSyncStatus(): Promise<SyncStatusWithDevice> {
    const st = await firstValueFrom(this.http.get<SyncStatusWithDevice>(`${this.base}/sync/status`));
    this.syncStatus.set(st);
    if (st.session) {
      this.authSession.set({
        mode: st.session.mode,
        token: null,
        expiresAt: st.session.expiresAt,
        user: st.session.user,
      });
    }
    return st;
  }

  listSyncSessions(): Promise<SyncSessionRecord[]> {
    return firstValueFrom(this.http.get<SyncSessionRecord[]>(`${this.base}/sync/sessions`));
  }

  async setCloudUrl(cloudApiUrl: string | null): Promise<SyncStatusWithDevice> {
    const st = await firstValueFrom(
      this.http.post<SyncStatusWithDevice>(`${this.base}/sync/config`, { cloudApiUrl })
    );
    this.syncStatus.set(st);
    return st;
  }

  async setDeviceName(deviceName: string): Promise<SyncStatusWithDevice> {
    const st = await firstValueFrom(
      this.http.post<SyncStatusWithDevice>(`${this.base}/sync/device`, { deviceName })
    );
    this.syncStatus.set(st);
    return st;
  }

  async loginCloud(body: {
    email: string;
    password: string;
    cloudApiUrl?: string;
  }): Promise<AuthSession> {
    if (this.localRuntimeOnline()) {
      const session = await firstValueFrom(this.http.post<AuthSession>(`${this.base}/auth/login`, body));
      this.authSession.set(session);
      await this.getSyncStatus();
      return session;
    }

    const identifier = body.email.trim().toLowerCase();
    const res = await fetch(`${this.identraUrl}/api/v1/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Identra-Client': this.identraClientId,
      },
      body: JSON.stringify({
        clientId: this.identraClientId,
        identifier,
        password: body.password,
        scope: 'profile aivora:access identra:self',
        device: { key: 'aivora-web-browser', name: 'Aivora Web', platform: 'web' },
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      accessToken?: string;
      expiresAt?: string;
      identity?: { id: string; username: string; displayName: string; email: string | null };
      detail?: string;
      title?: string;
    };

    if (!res.ok || !data.accessToken || !data.identity) {
      throw new Error(
        data.detail || data.title || 'Credenciales inválidas o cuenta sin acceso a Aivora.',
      );
    }

    const session: AuthSession = {
      mode: 'remote',
      token: data.accessToken,
      expiresAt: data.expiresAt ?? null,
      user: {
        id: data.identity.id,
        email: data.identity.email ?? identifier,
        name: data.identity.displayName || data.identity.username,
      },
    };
    this.authSession.set(session);
    // Perfil en localStorage (para refresh por cookie HttpOnly en aivora.osmanjimenez.dev)
    // y accessToken efímero en sessionStorage (sobrevive F5 en la pestaña incluso en github.io cross-site)
    localStorage.setItem(
      'aivora_web_session',
      JSON.stringify({ mode: 'remote', token: null, expiresAt: null, user: session.user }),
    );
    sessionStorage.setItem('aivora_web_access', JSON.stringify(session));
    await this.loadCloudCatalog().catch(() => undefined);
    return session;
  }

  async logoutCloud(): Promise<void> {
    localStorage.removeItem('aivora_web_session');
    sessionStorage.removeItem('aivora_web_access');
    if (this.localRuntimeOnline()) {
      await firstValueFrom(this.http.post<void>(`${this.base}/auth/logout`, {}));
      this.authSession.set({ mode: 'local', token: null, expiresAt: null, user: null });
      await this.getSyncStatus();
      return;
    }
    await fetch(`${this.identraUrl}/api/v1/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Identra-Client': this.identraClientId,
      },
      body: JSON.stringify({ clientId: this.identraClientId }),
    }).catch(() => undefined);
    this.authSession.set({ mode: 'local', token: null, expiresAt: null, user: null });
  }

  async runSync(direction: 'push' | 'pull' | 'both' = 'both'): Promise<{
    pushed: number;
    pulledResources: number;
    conflicts: number;
    latestSequence: number;
    session: SyncSessionRecord;
  }> {
    this.syncRunning.set(true);
    this.syncPhase.set(
      direction === 'push'
        ? 'Subiendo cambios locales a Cloudflare...'
        : direction === 'pull'
          ? 'Bajando catálogo remoto desde Cloudflare...'
          : 'Sincronizando cambios (subir y bajar)...'
    );
    try {
      const res = await firstValueFrom(
        this.http.post<{
          pushed: number;
          pulledResources: number;
          conflicts: number;
          latestSequence: number;
          session: SyncSessionRecord;
        }>(`${this.base}/sync/run`, { direction })
      );
      await this.getSyncStatus();
      return res;
    } finally {
      this.syncRunning.set(false);
      this.syncPhase.set(null);
    }
  }

  async reconcileSync(): Promise<{
    rebuiltFromLocalFiles: number;
    queuedForPush: number;
    recoveredFromRemote: number;
    metadataOnlyDetected: number;
    session: SyncSessionRecord | null;
  }> {
    this.syncRunning.set(true);
    this.syncPhase.set('Reconciliando catálogo remoto, SQLite y filesystem...');
    try {
      const res = await firstValueFrom(
        this.http.post<{
          rebuiltFromLocalFiles: number;
          queuedForPush: number;
          recoveredFromRemote: number;
          metadataOnlyDetected: number;
          session: SyncSessionRecord | null;
        }>(`${this.base}/sync/reconcile`, {})
      );
      await this.getSyncStatus();
      return res;
    } finally {
      this.syncRunning.set(false);
      this.syncPhase.set(null);
    }
  }

  getStorageOverview(): Promise<StorageOverview> {
    return firstValueFrom(this.http.get<StorageOverview>(`${this.base}/sync/storage`));
  }

  getResourceDiagnostics(id: string, checkRemote = false): Promise<ResourceDiagnosticReport> {
    return firstValueFrom(
      this.http.get<ResourceDiagnosticReport>(`${this.base}/resources/${id}/diagnostics?checkRemote=${checkRemote}`)
    );
  }

  verifyResourceLocal(id: string): Promise<ResourceDiagnosticReport['local']> {
    return firstValueFrom(
      this.http.post<ResourceDiagnosticReport['local']>(`${this.base}/resources/${id}/verify-local`, {})
    );
  }

  verifyResourceRemote(id: string): Promise<{
    verified: boolean;
    archiveSize: number;
    archiveSha256: string | null;
    fileCount: number;
    errorCode: string | null;
    message: string;
  }> {
    return firstValueFrom(
      this.http.post<{
        verified: boolean;
        archiveSize: number;
        archiveSha256: string | null;
        fileCount: number;
        errorCode: string | null;
        message: string;
      }>(`${this.base}/resources/${id}/verify-remote`, {})
    );
  }

  retryResourcePush(id: string): Promise<{ ok: boolean; status: string; message?: string; errorCode?: string }> {
    return firstValueFrom(
      this.http.post<{ ok: boolean; status: string; message?: string; errorCode?: string }>(
        `${this.base}/resources/${id}/retry-push`,
        {}
      )
    );
  }

  queryStructuredLogs(params: Record<string, string | number | undefined>): Promise<StructuredLogQueryResult> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return firstValueFrom(
      this.http.get<StructuredLogQueryResult>(`${this.base}/logs${qs.toString() ? `?${qs}` : ''}`)
    );
  }

  getSessionTimeline(sessionId: string): Promise<SyncTimelineStep[]> {
    return firstValueFrom(this.http.get<SyncTimelineStep[]>(`${this.base}/logs/sessions/${sessionId}/timeline`));
  }

  getLogsConfig(): Promise<{ level: ObservabilityLogLevel; retentionDays: number; budgetBytes: number }> {
    return firstValueFrom(
      this.http.get<{ level: ObservabilityLogLevel; retentionDays: number; budgetBytes: number }>(
        `${this.base}/logs/config`
      )
    );
  }

  updateLogsConfig(patch: {
    level?: ObservabilityLogLevel;
    retentionDays?: number;
    budgetBytes?: number;
  }): Promise<{ level: ObservabilityLogLevel; retentionDays: number; budgetBytes: number }> {
    return firstValueFrom(
      this.http.patch<{ level: ObservabilityLogLevel; retentionDays: number; budgetBytes: number }>(
        `${this.base}/logs/config`,
        patch
      )
    );
  }

  clearStructuredLogs(): Promise<{ deletedRows: number }> {
    return firstValueFrom(this.http.delete<{ deletedRows: number }>(`${this.base}/logs`));
  }
}
