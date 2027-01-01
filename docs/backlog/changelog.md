# Historial de Requerimientos y Releases (Changelog) — huging_bot_extension

> Este documento contiene el registro inmutable de requerimientos `REQ-DESK-*` completados y liberados en cada versión del proyecto.
> Se actualiza automáticamente mediante `desktop-spec resolve <REQ-ID> [--bump]` (o `dspec resolve <REQ-ID> [--bump]`).

---

## Release v0.1.0 - Linea Base de Especificaciones
*Fecha de inicializacion: 2026-12-31*

- **`[INIT]` Adopción de `desktop-spec` v1.2.0**
  - Configuración inicial de contratos funcionales duales (`UF-*` / `UC-*`), sistema de diseño nativo, pilares técnicos del monolito modular (`Electron (Node.js + Chromium)`) y gobernanza de backlog (`SemVer 2.0.0`).

---

## Release v0.2.0 (Actualizado: 2027-01-01)

### [REQ-DESK-CORE-001] Migrar harness Antigravity de .gemini a .agents
- **Fecha de Resolución:** `2027-01-01`
- **Prioridad:** P2
- **Tipo:** Hotfix / Fix (PATCH - Fast-Track)
- **Alcance (Scope):** `packaging-infra`
- **Versión Objetivo:** `v0.2.0`
- **Flujos UX (`UF-*`):** `N/A (PATCH / Fast-Track)`
- **Casos de Uso (`UC-*`):** `N/A (PATCH / Fast-Track)`
- **Referencias Técnicas:** `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md`
- **Módulos Afectados:** `core`
- **Tokens Consumidos:** `color-surface`, `color-primary`, `color-text-main`

#### Fronteras y Artefactos:
- **Artefactos a Modificar / Crear:**
  - `.agents/hooks.json` [NEW]
  - `.agents/hooks/spec_backlog_guard.py` [NEW]
  - `.agents/hooks/spec_stop_check.py` [NEW]
  - `.agents/rules/desktop-spec.md` [NEW]
  - `.agents/rules/wxt-extension.md` [NEW]
  - `.agents/skills/desktop-release/SKILL.md` [NEW]
  - `.agents/skills/desktop-spec/SKILL.md` [NEW]
  - `.agents/skills/desktop-spec-bootstrap/SKILL.md` [NEW]
  - `.agents/skills/desktop-testing/SKILL.md` [NEW]
- **Restricciones:**
  - Carril Fast-Track (`PATCH`): mantener intactos los bloques `DESKTOP-SPEC:START/END` y validar integridad con `dspec check`.

#### Criterios de Aceptación:
- [x] Actualizar `desktop-spec` desde GitHub y ejecutar `dspec update --harness antigravity`.
- [x] Migrar `.gemini/rules/wxt-extension.md` hacia `.agents/rules/wxt-extension.md` y eliminar `.gemini/`.
- [x] Validar integridad completa con `dspec check`.


### [REQ-DESK-AUTOMATION-003] Corregir permiso tabs y deteccion de pestana activa en SidePanel
- **Fecha de Resolución:** `2027-01-01`
- **Prioridad:** P1
- **Tipo:** Hotfix / Fix (PATCH - Fast-Track)
- **Alcance (Scope):** `full-module`
- **Versión Objetivo:** `v0.2.0`
- **Flujos UX (`UF-*`):** `N/A (PATCH / Fast-Track)`
- **Casos de Uso (`UC-*`):** `N/A (PATCH / Fast-Track)`
- **Referencias Técnicas:** `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md`
- **Módulos Afectados:** `automation`
- **Tokens Consumidos:** `color-surface`, `color-primary`, `color-text-main`

#### Fronteras y Artefactos:
- **Artefactos a Modificar / Crear:**
  - `wxt.config.ts` [MODIFY]
  - `src/entrypoints/sidepanel/useWorkflowEditor.ts` [MODIFY]
- **Restricciones:**
  - Carril Fast-Track (`PATCH`): prohibido romper fachadas de modulo, contratos de ventana, migraciones destructivas o quemar colores hex fuera de tokens.

#### Criterios de Aceptación:
- [x] Agregar permiso `tabs` en `wxt.config.ts` para disponer de `tab.url` desde el SidePanel al cambiar de pestana.
- [x] Consultar `lastFocusedWindow: true` en `useWorkflowEditor.ts` y restringir unicamente esquemas del navegador (`chrome://`, `edge://`, `about:`, `chrome-extension://`, `devtools://`).
- [x] Verificar `pnpm run typecheck`, `pnpm test` (`7/7`) y `pnpm run build` al 100%.


### [REQ-DESK-AUTOMATION-002] Motor de Ejecucion DOM y Prueba en Vivo
- **Fecha de Resolución:** `2027-01-01`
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


### [REQ-DESK-AUTOMATION-001] Editor de Flujos de Automatizacion y Element Picker
- **Fecha de Resolución:** `2027-01-01`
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
- [x] El usuario puede crear, editar, reordenar y eliminar flujos con pasos `navigate`, `click`, `fill`, `select`, `wait` desde el SidePanel.
- [x] El Element Picker resalta elementos en la pestana activa (Shadow DOM) y genera cascada de selectores editable.
- [x] Cada campo de entrada permite alternar entre valor fijo y parametro de comando (`paramKey` + `defaultValue` opcional).
- [x] Persistencia en `wxt/storage` (`local:workflows:v1`) y exportacion/importacion JSON validada por esquema (`schemaVersion: 1`).
- [x] Pruebas unitarias (`Vitest` + `wxt/testing`) pasando al 100%.

---

## Release v0.3.0 (Actualizado: 2027-01-01)

### [REQ-DESK-CORE-002] Remediacion de 19 alertas Dependabot (tinypool, shell-quote, adm-zip, domutils, vitest)
- **Fecha de Resolución:** `2027-01-01`
- **Prioridad:** P1
- **Tipo:** Hotfix / Fix (PATCH - Fast-Track + escalado MAJOR para vitest 4.x)
- **Alcance (Scope):** `packaging-infra`
- **Versión Objetivo:** `v0.3.0`
- **Flujos UX (`UF-*`):** `N/A (PATCH / Fast-Track)`
- **Casos de Uso (`UC-*`):** `N/A (PATCH / Fast-Track)`
- **Referencias Técnicas:** `docs/technical/tech-stack.md`, `docs/technical/modular-architecture.md`
- **Módulos Afectados:** `core`
- **Tokens Consumidos:** `N/A`

#### Diagnostico Dependabot (`gh api repos/cccg8105/huging_bot_extension/dependabot/alerts?state=open`)
- **Criticas (3):**
  - `tinypool` (`<= 2.1.0` / `< 2.1.2` -> `2.1.2`, Prototype Pollution / RCE; alertas #17, #18).
  - `shell-quote` (`>= 1.1.0, <= 1.8.3` -> `1.8.4` / `1.9.0`, escape de saltos de linea en `.op`; alerta #4).
- **Altas (6):**
  - `domutils` (`<= 4.0.2` -> `4.1.0`, CPU excesivo en `removeSubsets()`; alerta #25).
  - `adm-zip` (`< 0.6.1` -> `0.6.1`, SUID/SGID, DoS por asignacion de memoria; alertas #6, #11, #12).
  - `shell-quote` (`<= 1.8.4` -> `1.9.0`, ReDoS en `parse()`; alerta #7).
  - `tmp` (`< 0.2.6` -> `0.2.6`, Path Traversal en prefix/postfix; alerta #3).
- **Medias / Bajas (10):**
  - `vitest` y `@vitest/mocker` (`< 4.1.12` -> `4.1.12`, Path Traversal / Code Injection; alertas #1, #8, #9, #19; PR abierto #4 `vitest 3.2.7 -> 4.1.11` es upgrade `MAJOR`).
  - `adm-zip` (`<= 0.6.0` -> `0.6.1`, symlinks y entradas duplicadas; alertas #10, #16).
  - `domutils` (`<= 4.0.2` -> `4.1.0`, tiempo cuadratico; alertas #21, #24).
  - `uuid` (`< 11.1.1` -> `11.1.1`; alerta #2).
  - `esbuild` (`< 0.28.1` -> `0.28.1`, lectura arbitraria en dev server Windows; alerta #5).

#### Fronteras y Artefactos:
- **Artefactos a Modificar / Crear:**
  - `package.json` [MODIFY]
  - `pnpm-workspace.yaml` [NEW]
  - `pnpm-lock.yaml` [MODIFY]
  - `vitest.config.ts` [MODIFY]
- **Restricciones:**
  - Aplicar `pnpm.overrides` para parches transitivos compatibles (`tinypool`, `shell-quote`, `adm-zip`, `domutils`, `tmp`, `uuid`, `esbuild`) y evaluar via `/plan` el upgrade `MAJOR` de `vitest` (`3.2.7 -> >= 4.1.12`) con `wxt/testing`.

#### Criterios de Aceptación:
- [x] Aplicar parches compatibles (`pnpm.overrides` / `pnpm update`) sin romper `wxt build` ni `vitest run`.
- [x] Evaluar y resolver el upgrade de `vitest` (`>= 4.1.12`) o mitigacion equivalente para cerrar alertas de `@vitest/mocker` / `tinypool`.
- [x] Verificar `pnpm audit`, `pnpm test` (`15/15`), `pnpm run build` y `dspec check --security` con `0` alertas criticas/altas abiertas.
