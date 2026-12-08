import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeCard } from '@osmanjimenez/atralume/card';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AivoraApiService } from '../../core/aivora-api.service';

@Component({
  selector: 'aivora-login',
  standalone: true,
  imports: [FormsModule, RouterLink, AtralumeButton, AtralumeCard, AtralumeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="auth-page">
      <atr-card appearance="elevated" class="auth-card">
        <div class="auth-inner">
          <div class="auth-brand">
            <img src="favicon.svg" alt="Aivora" class="auth-logo" />
            <div>
              <h1>Aivora</h1>
              <p class="auth-subtitle">Plataforma local-first de recursos de IA</p>
            </div>
          </div>

          <div class="auth-notice" role="status">
            <atr-icon name="info" size="small" />
            <span>
              <strong>Modo local-first:</strong> ingresa con tu cuenta de propietario para sincronizar recursos autorizados entre dispositivos, o continúa trabajando 100 % en local.
            </span>
          </div>

          <form class="auth-form" (ngSubmit)="submit()">
            <label class="field">
              <span>Correo electrónico</span>
              <input
                type="email"
                name="email"
                autocomplete="email"
                required
                [(ngModel)]="email"
                placeholder="owner@dominio.com"
              />
            </label>

            <label class="field">
              <span>Contraseña</span>
              <input
                type="password"
                name="password"
                autocomplete="current-password"
                required
                [(ngModel)]="password"
                placeholder="Tu contraseña"
              />
            </label>

            @if (errorMessage()) {
              <div class="auth-error" role="alert">
                <atr-icon name="warning" size="small" />
                <span>{{ errorMessage() }}</span>
              </div>
            }

            <button
              atrButton
              type="submit"
              appearance="filled"
              [fullWidth]="true"
              [loading]="submitting()"
            >
              Continuar
            </button>
          </form>

          <div class="auth-footer">
            @if (api.localRuntimeOnline()) {
              <a routerLink="/health">Volver a Aivora en modo local sin iniciar sesión</a>
            } @else {
              <span class="auth-hint">Modo web activo · Para trabajar 100 % offline inicia Aivora en <code>localhost:4316</code></span>
            }
            <span class="auth-hint">Acceso privado del propietario · Sin registro público</span>
          </div>
        </div>
      </atr-card>

      <footer class="auth-credit">
        © {{ currentYear }} Aivora · Desarrollado por
        <a href="https://osmanjimenez.dev" target="_blank" rel="noopener noreferrer">Osman Jimenez</a>
      </footer>
    </main>
  `,
  styles: [
    `
      .auth-page {
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1rem;
        padding: 1.5rem 1rem;
        background:
          radial-gradient(600px circle at 50% 0%, var(--aiv-primary-soft), transparent 65%),
          var(--aiv-bg-sidebar);
      }
      .auth-card {
        width: 100%;
        max-width: 420px;
        box-shadow: var(--aiv-shadow-md);
      }
      .auth-inner {
        padding: 1.75rem 1.65rem;
        display: flex;
        flex-direction: column;
        gap: 1.15rem;
      }
      .auth-brand {
        display: flex;
        align-items: center;
        gap: 0.85rem;
      }
      .auth-logo {
        width: 38px;
        height: 38px;
        border-radius: 10px;
      }
      h1 {
        margin: 0;
        font-size: 1.28rem;
        font-weight: 700;
        letter-spacing: -0.025em;
      }
      .auth-subtitle {
        margin: 0.1rem 0 0;
        color: var(--aiv-text-muted);
        font-size: 0.84rem;
      }
      .auth-notice {
        display: flex;
        align-items: flex-start;
        gap: 0.55rem;
        padding: 0.65rem 0.8rem;
        border-radius: var(--aiv-radius-sm);
        background: var(--aiv-surface-alt);
        border: 1px solid var(--aiv-border);
        color: var(--aiv-text-muted);
        font-size: 0.79rem;
        line-height: 1.45;
      }
      .auth-form {
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--aiv-text);
      }
      .field input {
        width: 100%;
        padding: 0.55rem 0.75rem;
        border: 1px solid var(--aiv-border-strong);
        border-radius: var(--aiv-radius-sm);
        background: var(--aiv-bg);
        color: var(--aiv-text);
        font: inherit;
        font-size: 0.88rem;
        outline: none;
      }
      .field input:focus {
        border-color: var(--aiv-primary);
        box-shadow: 0 0 0 3px var(--aiv-primary-soft);
      }
      .auth-error {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.6rem 0.75rem;
        border-radius: var(--aiv-radius-sm);
        background: rgba(220, 38, 38, 0.1);
        color: var(--aiv-danger);
        font-size: 0.82rem;
      }
      .auth-footer {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.35rem;
        padding-top: 0.5rem;
        border-top: 1px solid var(--aiv-border);
        font-size: 0.82rem;
      }
      .auth-footer a {
        color: var(--aiv-primary);
        text-decoration: none;
        font-weight: 500;
      }
      .auth-footer a:hover {
        text-decoration: underline;
      }
      .auth-hint {
        color: var(--aiv-text-subtle);
        font-size: 0.75rem;
      }
      .auth-credit {
        font-size: 0.78rem;
        color: var(--aiv-text-subtle);
        text-align: center;
      }
      .auth-credit a {
        color: var(--aiv-text-muted);
        font-weight: 600;
        text-decoration: none;
      }
      .auth-credit a:hover {
        color: var(--aiv-primary);
        text-decoration: underline;
      }
    `,
  ],
})
export class LoginComponent {
  readonly api = inject(AivoraApiService);
  private readonly router = inject(Router);
  readonly currentYear = new Date().getFullYear();

  email = '';
  password = '';
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    this.submitting.set(true);
    try {
      await this.api.loginCloud({
        email: this.email,
        password: this.password,
      });
      await this.router.navigateByUrl(this.api.localRuntimeOnline() ? '/health' : '/marketplace');
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Error al iniciar sesión.');
    } finally {
      this.submitting.set(false);
    }
  }
}
