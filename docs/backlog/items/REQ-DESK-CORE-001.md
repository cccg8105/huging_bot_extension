### [REQ-DESK-CORE-001] Migrar harness Antigravity de .gemini a .agents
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
