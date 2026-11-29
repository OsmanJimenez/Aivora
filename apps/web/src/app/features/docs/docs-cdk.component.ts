import { Component, inject, signal } from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AivoraApiService } from '../../core/aivora-api.service';

interface DocSection {
  id: string;
  title: string;
  markdown: string;
}

@Component({
  selector: 'aivora-docs-cdk',
  standalone: true,
  imports: [AtralumeButton, AtralumeIcon],
  template: `
    <div class="aiv-page">
      <div class="aiv-page-header">
        <div>
          <h1>Documentación y Content Development Kit (CDK)</h1>
          <p>
            Descarga el CDK completo en ZIP para entregarlo a Kiro, Codex, Claude Code o Gemini CLI y generar recursos 100 % importables.
          </p>
        </div>
        <a [href]="api.exportCdkUrl()" atrButton appearance="filled" size="small">
          <atr-icon name="download" size="small" />
          <span>Descargar CDK (.zip)</span>
        </a>
      </div>

      <div class="docs-layout">
        <aside class="aiv-card" style="display: flex; flex-direction: column; gap: 4px;">
          @for (sec of sections; track sec.id) {
            <button
              type="button"
              class="doc-nav-btn"
              [class.active]="activeSection().id === sec.id"
              (click)="activeSection.set(sec)"
            >
              {{ sec.title }}
            </button>
          }
        </aside>

        <article class="aiv-card aiv-markdown" [innerHTML]="api.renderSafeMarkdown(activeSection().markdown)"></article>
      </div>
    </div>
  `,
  styles: [
    `
      .docs-layout {
        display: grid;
        grid-template-columns: 240px 1fr;
        gap: 18px;
        align-items: start;
      }
      .doc-nav-btn {
        text-align: left;
        padding: 8px 10px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: var(--aiv-text);
        font-size: 0.88rem;
        cursor: pointer;
      }
      .doc-nav-btn.active,
      .doc-nav-btn:hover {
        background: var(--aiv-primary-soft);
        color: var(--aiv-primary);
        font-weight: 600;
      }
    `,
  ],
})
export class DocsCdkComponent {
  readonly api = inject(AivoraApiService);

  readonly sections: DocSection[] = [
    {
      id: 'overview',
      title: 'Qué es Aivora',
      markdown: `# Qué es Aivora
Aivora es una plataforma **local-first** y **agnóstica de proveedores de IA** para administrar los cuatro recursos fundamentales de inteligencia de ingeniería:
- **Skills** (\`SKILL.md\` — estándar abierto Agent Skills)
- **Arquetipos** (\`ARCHETYPE.md\`)
- **Reglas** (\`RULE.md\`)
- **Conocimiento** (\`KNOWLEDGE.md\`)

Todo el procesamiento de archivos, descompresión ZIP, hashes SHA-256, instalaciones y persistencia SQLite ocurre en tu equipo en \`http://localhost:4316\`.`,
    },
    {
      id: 'cdk',
      title: 'Content Development Kit',
      markdown: `# Content Development Kit (CDK)
El botón **Descargar CDK (.zip)** exporta un paquete listo para entregar a cualquier agente de IA:
- Guías oficiales: \`CONTENT-AUTHORING-GUIDE.md\`, \`SKILL-GUIDE.md\`, \`SECURITY-AND-VERSIONING-GUIDE.md\`
- JSON Schema oficial de \`aivora.json\` (\`schemas/aivora-manifest.schema.json\`)
- 7 recursos sintéticos de referencia (\`software-architect\`, \`qa-engineer\`, \`ui-ux-designer\`, \`reuse-first\`, \`angular-knowledge\`, \`feature-builder\`, \`code-review\`)

Entrega ese ZIP a Kiro, Codex, Claude Code o Gemini CLI para generar nuevas skills, arquetipos, reglas o módulos de conocimiento e impórtalos directamente en Aivora.`,
    },
    {
      id: 'workflow',
      title: 'Ciclo de vida y desarrollo',
      markdown: `# Ciclo de vida de un recurso
1. **Importar o Crear:** Sube un ZIP, importa un directorio local o redacta en Markdown.
2. **Consultar:** Inspecciona archivos, dependencias directas e inversas y metadatos.
3. **Instalar:** Usa el Asistente de Instalación para desplegar copias administradas con verificación SHA-256 en proyectos o agentes.
4. **Desarrollar:** Pulsa *Abrir para desarrollo* para crear una copia editable en \`AivoraData/workspaces/\` que cualquier agente puede modificar.
5. **Comparar y Publicar:** Revisa el diff en *Cambios locales* y publica una nueva versión inmutable SemVer.`,
    },
    {
      id: 'security',
      title: 'Seguridad y Privacidad',
      markdown: `# Seguridad y Privacidad por Diseño
- **Loopback estricto:** La API local solo escucha en \`127.0.0.1:4316\` con validación de \`Host\` y \`Origin\`.
- **Importación ZIP segura:** Bloqueo de ZIP Slip, rutas absolutas, symlinks, nombres reservados de Windows y ZIP bombs.
- **Aislamiento:** Las organizaciones empresariales son \`local-only\` por defecto, bloquean instalaciones globales si están restringidas y jamás entran al Outbox remoto.`,
    },
  ];

  readonly activeSection = signal<DocSection>(this.sections[0]);
}
