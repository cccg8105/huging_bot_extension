### [REQ-DESK-AUTOMATION-001] Editor de Flujos de Automatizacion y Element Picker
- **Prioridad:** P1
- **Tipo:** Feature (MINOR)
- **Alcance (Scope):** `full-module`
- **Versión Objetivo:** `v0.2.0`
- **Flujos UX (`UF-*`):** `docs/functional/user-flows/UF-AUTOMATION-001-workflow-editor-picker.md`
- **Casos de Uso (`UC-*`):** `docs/functional/use-cases/UC-AUTOMATION-001-manage-workflows.md`
- **Referencias Técnicas:** `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md`, `docs/technical/local-persistence.md`, `docs/technical/runner-and-automation-architecture.md`
- **Detalle de Cambio:** `docs/backlog/changes/REQ-DESK-AUTOMATION-001.md`
- **Módulos Afectados:** `automation`
- **Tokens Consumidos:** `color-surface`, `color-primary`, `color-text-main`

#### Fronteras y Artefactos:
- **Artefactos a Modificar / Crear:**
  - `package.json` [NEW]
  - `wxt.config.ts` [NEW]
  - `tsconfig.json` [NEW]
  - `vitest.config.ts` [NEW]
  - `src/modules/automation/workflow.types.ts` [NEW]
  - `src/modules/automation/workflow.validation.ts` [NEW]
  - `src/modules/automation/workflow.repository.ts` [NEW]
  - `src/modules/automation/selector-builder.ts` [NEW]
  - `src/modules/automation/automation.facade.ts` [NEW]
  - `src/entrypoints/background.ts` [NEW]
  - `src/entrypoints/content.ts` [NEW]
  - `src/entrypoints/sidepanel/index.html` [NEW]
  - `src/entrypoints/sidepanel/styles.css` [NEW]
  - `src/entrypoints/sidepanel/useWorkflowEditor.ts` [NEW]
  - `src/entrypoints/sidepanel/App.tsx` [NEW]
  - `src/entrypoints/sidepanel/main.tsx` [NEW]
  - `tests/selector-builder.spec.ts` [NEW]
  - `tests/automation-workflows.spec.ts` [NEW]
- **Restricciones:**
  - Respetar fronteras del monolito modular (`UF-AUTOMATION-001` delega en `AutomationFacade`, sin acceso directo a `chrome.storage` desde `sidepanel`), usar Shadow DOM para el Element Picker y consumir semantic design tokens.

#### Criterios de Aceptación:
- [ ] El usuario puede crear, editar, reordenar y eliminar flujos con pasos `navigate`, `click`, `fill`, `select`, `wait` desde el SidePanel.
- [ ] El Element Picker resalta elementos en la pestana activa (Shadow DOM) y genera cascada de selectores editable.
- [ ] Cada campo de entrada permite alternar entre valor fijo y parametro de comando (`paramKey` + `defaultValue` opcional).
- [ ] Persistencia en `wxt/storage` (`local:workflows:v1`) y exportacion/importacion JSON validada por esquema (`schemaVersion: 1`).
- [ ] Pruebas unitarias (`Vitest` + `wxt/testing`) pasando al 100%.
