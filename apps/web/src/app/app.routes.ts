import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AivoraApiService } from './core/aivora-api.service';
import { AppShellComponent } from './layout/app-shell.component';

const sessionGuard: CanActivateFn = async () => {
  const api = inject(AivoraApiService);
  const router = inject(Router);
  await api.bootstrap();
  if (api.hasActiveSession()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [sessionGuard],
    component: AppShellComponent,
    children: [
      { path: '', redirectTo: 'health', pathMatch: 'full' },
      {
        path: 'health',
        loadComponent: () =>
          import('./features/health/health-center.component').then((m) => m.HealthCenterComponent),
      },
      {
        path: 'marketplace',
        loadComponent: () =>
          import('./features/marketplace/marketplace.component').then((m) => m.MarketplaceComponent),
      },
      {
        path: 'resources/:type',
        loadComponent: () =>
          import('./features/marketplace/marketplace.component').then((m) => m.MarketplaceComponent),
      },
      {
        path: 'resource/:id',
        loadComponent: () =>
          import('./features/resource-detail/resource-detail.component').then(
            (m) => m.ResourceDetailComponent
          ),
      },
      {
        path: 'import',
        loadComponent: () =>
          import('./features/import/import-resource.component').then(
            (m) => m.ImportResourceComponent
          ),
      },
      {
        path: 'organizations',
        loadComponent: () =>
          import('./features/organizations/organizations.component').then(
            (m) => m.OrganizationsComponent
          ),
      },
      {
        path: 'projects',
        loadComponent: () =>
          import('./features/projects/projects.component').then((m) => m.ProjectsComponent),
      },
      {
        path: 'agents',
        loadComponent: () =>
          import('./features/agents/agents.component').then((m) => m.AgentsComponent),
      },
      {
        path: 'installations',
        loadComponent: () =>
          import('./features/installations/installations.component').then(
            (m) => m.InstallationsComponent
          ),
      },
      {
        path: 'mcp',
        loadComponent: () =>
          import('./features/mcp/mcp-manager.component').then((m) => m.McpManagerComponent),
      },
      {
        path: 'changes',
        loadComponent: () =>
          import('./features/changes/local-changes.component').then((m) => m.LocalChangesComponent),
      },
      {
        path: 'composer',
        loadComponent: () =>
          import('./features/composer/composer.component').then((m) => m.ComposerComponent),
      },
      {
        path: 'history',
        loadComponent: () =>
          import('./features/composer/history.component').then((m) => m.HistoryComponent),
      },
      {
        path: 'sync',
        loadComponent: () =>
          import('./features/sync/sync-center.component').then((m) => m.SyncCenterComponent),
      },
      {
        path: 'logs',
        loadComponent: () =>
          import('./features/logs/logs-center.component').then((m) => m.LogsCenterComponent),
      },
      {
        path: 'docs',
        loadComponent: () =>
          import('./features/docs/docs-cdk.component').then((m) => m.DocsCdkComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
];
