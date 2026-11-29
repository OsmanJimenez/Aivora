import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeBadge } from '@osmanjimenez/atralume/badge';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeTooltip } from '@osmanjimenez/atralume/tooltip';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import type { Organization, SyncPolicy } from '@aivora/contracts';
import { AivoraApiService } from '../../core/aivora-api.service';
import { getOrgKindLabel, getSyncPolicyPresentation } from '../../core/presentation/labels';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { BannerComponent } from '../../shared/banner.component';

@Component({
  selector: 'aivora-organizations',
  standalone: true,
  imports: [
    FormsModule,
    AtralumeButton,
    AtralumeIconButton,
    AtralumeBadge,
    AtralumeIcon,
    AtralumeTooltip,
    AtralumeEmptyState,
    PageHeaderComponent,
    BannerComponent,
  ],
  template: `
    <div class="aiv-page">
      <aiv-page-header
        title="Organizaciones"
        subtitle="Aísla recursos, proyectos, reglas y políticas de sincronización. Renombrar conserva el ID permanente y todas las relaciones."
      >
        <button type="button" atrButton appearance="filled" size="small" (click)="openCreateModal()">
          <atr-icon name="plus" size="small" />
          <span>Nueva organización</span>
        </button>
      </aiv-page-header>

      @if (message()) {
        <aiv-banner tone="success" [dismissible]="true" (dismissed)="message.set('')">
          {{ message() }}
        </aiv-banner>
      }
      @if (errorMsg()) {
        <aiv-banner tone="error" [dismissible]="true" (dismissed)="errorMsg.set('')">
          {{ errorMsg() }}
        </aiv-banner>
      }

      @if (api.organizations().length === 0) {
        <div class="aiv-card">
          <atr-empty-state
            title="Sin organizaciones configuradas"
            description="Crea tu primera organización para separar tus recursos personales, empresariales o bibliotecas globales."
          >
            <button type="button" atrButton appearance="filled" size="small" style="margin-top: 12px;" (click)="openCreateModal()">
              <atr-icon name="plus" size="small" />
              <span>Crear primera organización</span>
            </button>
          </atr-empty-state>
        </div>
      } @else {
        <div class="aiv-grid-3">
          @for (org of api.organizations(); track org.id) {
            <article class="aiv-card org-card" [class.is-active]="api.activeOrgId() === org.id">
              <div class="aiv-between">
                <div class="aiv-row" style="gap: 8px;">
                  <span class="org-avatar">
                    <atr-icon name="building" size="small" />
                  </span>
                  <div>
                    <strong class="org-name">{{ org.name }}</strong>
                    <div class="org-kind">{{ kindLabel(org.kind) }}</div>
                  </div>
                </div>
                <atr-badge [tone]="syncMeta(org.syncPolicy).tone" appearance="soft" size="small">
                  {{ syncMeta(org.syncPolicy).label }}
                </atr-badge>
              </div>

              <p class="org-desc">{{ org.description || 'Sin descripción registrada.' }}</p>

              <div class="org-footer">
                <button
                  type="button"
                  atrButton
                  [appearance]="api.activeOrgId() === org.id ? 'filled' : 'outlined'"
                  size="small"
                  (click)="api.selectOrganization(org.id)"
                >
                  @if (api.activeOrgId() === org.id) {
                    <atr-icon name="check" size="small" />
                    <span>Activa</span>
                  } @else {
                    <span>Activar</span>
                  }
                </button>

                <div class="aiv-row" style="gap: 4px;">
                  <button
                    type="button"
                    atrIconButton
                    appearance="outlined"
                    size="small"
                    atrTooltip="Editar organización"
                    [tooltipId]="'tt-org-edit-' + org.id"
                    aria-label="Editar organización"
                    (click)="openEditModal(org)"
                  >
                    <atr-icon name="edit" size="small" />
                  </button>
                  <button
                    type="button"
                    atrIconButton
                    appearance="standard"
                    size="small"
                    atrTooltip="Eliminar organización"
                    [tooltipId]="'tt-org-del-' + org.id"
                    aria-label="Eliminar organización"
                    (click)="remove(org)"
                  >
                    <atr-icon name="trash" size="small" />
                  </button>
                </div>
              </div>
            </article>
          }
        </div>
      }

      <!-- Modal limpio para Crear / Editar organización -->
      @if (modalOpen()) {
        <div class="modal-backdrop" role="dialog" aria-modal="true" [attr.aria-label]="editingId() ? 'Editar organización' : 'Nueva organización'">
          <div class="modal-panel">
            <div class="modal-head">
              <h2 class="modal-title">{{ editingId() ? 'Editar organización' : 'Nueva organización' }}</h2>
              <button
                type="button"
                atrIconButton
                appearance="standard"
                size="small"
                aria-label="Cerrar diálogo"
                (click)="closeModal()"
              >
                <atr-icon name="x" size="small" />
              </button>
            </div>

            <div class="modal-body">
              <div class="aiv-field">
                <label class="aiv-label">Nombre</label>
                <input class="aiv-input" [(ngModel)]="formName" placeholder="Ej. Personal, Empresa, Biblioteca Global" />
              </div>

              <div class="aiv-grid-2" style="grid-template-columns: 1fr 1fr; gap: 10px;">
                <div class="aiv-field">
                  <label class="aiv-label">Tipo</label>
                  <select class="aiv-select" [(ngModel)]="formKind">
                    <option value="personal">Personal</option>
                    <option value="enterprise">Empresarial (solo local forzado)</option>
                    <option value="global-library">Biblioteca Global</option>
                  </select>
                </div>

                <div class="aiv-field">
                  <label class="aiv-label">Política de sincronización</label>
                  <select class="aiv-select" [(ngModel)]="formSyncPolicy" [disabled]="formKind === 'enterprise'">
                    <option value="local-only">Solo local</option>
                    <option value="remote-authorized">Sincronización autorizada</option>
                  </select>
                </div>
              </div>

              <div class="aiv-field">
                <label class="aiv-label">Descripción</label>
                <input class="aiv-input" [(ngModel)]="formDescription" placeholder="Propósito y alcance de la organización" />
              </div>
            </div>

            <div class="modal-foot">
              <button type="button" atrButton appearance="text" size="small" (click)="closeModal()">
                Cancelar
              </button>
              <button
                type="button"
                atrButton
                appearance="filled"
                size="small"
                [disabled]="!formName.trim()"
                (click)="saveModal()"
              >
                {{ editingId() ? 'Guardar cambios' : 'Crear organización' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .org-card {
        display: flex;
        flex-direction: column;
        gap: 12px;
        transition: border-color var(--aiv-motion-fast) var(--aiv-ease-standard);
      }
      .org-card.is-active {
        border-color: var(--aiv-primary);
      }
      .org-avatar {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        background: var(--aiv-primary-soft);
        color: var(--aiv-primary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .org-name {
        display: block;
        font-size: 0.95rem;
        font-weight: 700;
      }
      .org-kind {
        font-size: 0.76rem;
        color: var(--aiv-text-muted);
      }
      .org-desc {
        margin: 0;
        font-size: 0.85rem;
        color: var(--aiv-text-muted);
        line-height: 1.45;
      }
      .org-footer {
        margin-top: auto;
        padding-top: 10px;
        border-top: 1px solid var(--aiv-border);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        z-index: 1400;
      }
      .modal-panel {
        width: 100%;
        max-width: 500px;
        background: var(--aiv-surface);
        border: 1px solid var(--aiv-border-strong);
        border-radius: var(--aiv-radius-lg);
        box-shadow: var(--aiv-shadow-md);
        overflow: hidden;
      }
      .modal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        border-bottom: 1px solid var(--aiv-border);
      }
      .modal-title {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
      }
      .modal-body {
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .modal-foot {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 12px 18px;
        border-top: 1px solid var(--aiv-border);
        background: var(--aiv-surface-alt);
      }
    `,
  ],
})
export class OrganizationsComponent implements OnInit {
  readonly api = inject(AivoraApiService);
  readonly errorMsg = signal('');
  readonly message = signal('');
  readonly modalOpen = signal(false);
  readonly editingId = signal<string | null>(null);

  formName = '';
  formDescription = '';
  formKind: Organization['kind'] = 'personal';
  formSyncPolicy: SyncPolicy = 'remote-authorized';

  ngOnInit(): void {
    void this.api.listOrganizations();
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.formName = '';
    this.formDescription = '';
    this.formKind = 'personal';
    this.formSyncPolicy = 'remote-authorized';
    this.modalOpen.set(true);
  }

  openEditModal(org: Organization): void {
    this.editingId.set(org.id);
    this.formName = org.name;
    this.formDescription = org.description;
    this.formKind = org.kind;
    this.formSyncPolicy = org.syncPolicy;
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editingId.set(null);
  }

  async saveModal(): Promise<void> {
    this.errorMsg.set('');
    this.message.set('');
    const effectiveSync: SyncPolicy =
      this.formKind === 'enterprise' ? 'local-only' : this.formSyncPolicy;
    try {
      const id = this.editingId();
      if (id) {
        await this.api.updateOrganization(id, {
          name: this.formName.trim(),
          description: this.formDescription.trim(),
          kind: this.formKind,
          syncPolicy: effectiveSync,
        });
        this.message.set('Organización actualizada conservando su ID y relaciones.');
      } else {
        await this.api.createOrganization({
          name: this.formName.trim(),
          description: this.formDescription.trim(),
          kind: this.formKind,
          syncPolicy: effectiveSync,
        });
        this.message.set('Organización creada correctamente.');
      }
      this.closeModal();
    } catch (err) {
      this.errorMsg.set((err as Error).message);
    }
  }

  async remove(org: Organization): Promise<void> {
    if (
      !confirm(
        `¿Eliminar la organización "${org.name}" y desvincular sus registros en Aivora? (No borra repositorios físicos del disco.)`
      )
    ) {
      return;
    }
    await this.api.deleteOrganization(org.id);
    this.message.set(`Organización "${org.name}" eliminada.`);
  }

  kindLabel(kind: string): string {
    return getOrgKindLabel(kind);
  }

  syncMeta(policy: string) {
    return getSyncPolicyPresentation(policy);
  }
}
