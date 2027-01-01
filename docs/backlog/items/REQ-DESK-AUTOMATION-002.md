### [REQ-DESK-AUTOMATION-002] Motor de Ejecucion DOM y Prueba en Vivo
- **Prioridad:** P1
- **Tipo:** Feature (MINOR)
- **Alcance (Scope):** `full-module`
- **Versión Objetivo:** `v0.2.0`
- **Flujos UX (`UF-*`):** `docs/functional/user-flows/UF-AUTOMATION-002-live-dry-run.md`
- **Casos de Uso (`UC-*`):** `docs/functional/use-cases/UC-AUTOMATION-002-execute-workflow.md`
- **Referencias Técnicas:** `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md`, `docs/technical/local-persistence.md`, `docs/technical/runner-and-automation-architecture.md`
- **Detalle de Cambio:** `docs/backlog/changes/REQ-DESK-AUTOMATION-002.md`
- **Módulos Afectados:** `automation`
- **Tokens Consumidos:** `color-surface`, `color-primary`, `color-text-main`

#### Fronteras y Artefactos:
- **Artefactos a Modificar / Crear:**
  - `src/modules/automation/workflow.types.ts` [MODIFY]
  - `src/modules/automation/workflow.engine.ts` [NEW]
  - `src/modules/automation/dom-executor.ts` [NEW]
  - `src/modules/automation/tab-transport.ts` [NEW]
  - `src/modules/automation/automation.facade.ts` [MODIFY]
  - `src/entrypoints/content.ts` [MODIFY]
  - `src/entrypoints/sidepanel/useWorkflowEditor.ts` [MODIFY]
  - `src/entrypoints/sidepanel/App.tsx` [MODIFY]
  - `src/entrypoints/sidepanel/styles.css` [MODIFY]
  - `src/entrypoints/automation/index.html` [NEW]
  - `src/entrypoints/automation/main.ts` [NEW]
  - `tests/automation-engine.spec.ts` [NEW]
- **Restricciones:**
  - Respetar fronteras del monolito modular (`UF-AUTOMATION-002` y `automation.html` consumen `AutomationFacade`), desconectar `MutationObserver` al cancelar o expirar `timeoutMs`.

#### Criterios de Aceptación:
- [x] Vista Lista `Mis procesos` en el SidePanel con acciones directas (`Ejecutar`, `Editar`, `Exportar JSON`, `Eliminar`) y vista separada de Editor con boton `Volver`.
- [x] Panel previo de parametros (`paramKey` precargando `defaultValue`) y confirmacion de navegacion a `startUrl` vs pestana actual antes de iniciar.
- [x] El motor resuelve `paramKey` (con error tipado si falta en `runner-cli` o fallback a `defaultValue` en `dry-run`).
- [x] Espera reactiva con `MutationObserver` hasta `timeoutMs` y despacho de eventos SPA (`focus`, `input`, `change`, `blur`) en `fill`/`select`.
- [x] Progreso en tiempo real por paso en el SidePanel con boton `Detener`.
- [x] Pruebas unitarias (`Vitest` + `wxt/testing`) pasando al 100%.
