### [REQ-DESK-AUTOMATION-003] Corregir permiso tabs y deteccion de pestana activa en SidePanel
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
