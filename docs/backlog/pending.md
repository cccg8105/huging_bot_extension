# Backlog de Requerimientos Pendientes — huging_bot_extension

> **Instruccion para el Agente de IA:**
> Los requerimientos están organizados por milestones de versión y ordenados por prioridad (`P1` Alta, `P2` Media, `P3` Baja).
> 1. Modifica **unicamente** los módulos y archivos declarados en **Fronteras y Artefactos** (`[NEW]`, `[MODIFY]`, `[DELETE]`).
> 2. Respeta las restricciones de frontera (`UF-*` -> `UC-*` unidireccional, sin SQL en UI ni lógica UI en dominio) y verifica todos los criterios de aceptación (`[x]`) con `Vitest / Jest` y `Playwright (Electron)`.
> 3. Para bugs o ajustes internos sin cambio de contrato (`PATCH`), utiliza el carril compacto *Fast-Track* con `N/A (PATCH / Fast-Track)` en `Flujos UX` y `Casos de Uso`.
> 4. Formato estricto de cada entrada (parseado por `desktop-spec check` / `dspec check`):

```markdown
### [REQ-DESK-DOMINIO-001] Titulo
- **Prioridad:** P1 | P2 | P3
- **Tipo:** Feature (MAJOR|MINOR) | Hotfix / Fix (PATCH - Fast-Track)
- **Alcance (Scope):** ui-only | domain-only | full-module | packaging-infra
- **Versión Objetivo:** `v...`
- **Flujos UX (`UF-*`):** `ruta` (o `N/A`)
- **Casos de Uso (`UC-*`):** `ruta` (o `N/A`)
- **Referencias Técnicas:** `ruta1`, `ruta2`
#### Fronteras y Artefactos:
- **Módulos Afectados:** `core`
- **Artefactos a Modificar / Crear:**
  - `ruta/archivo` [NEW|MODIFY|DELETE]
- **Restricciones:**
#### Criterios de Aceptación:
- [ ] ...
```

---

## Milestone v0.2.0

> **Version objetivo:** `v0.2.0` (SemVer `MINOR` respecto a `v0.1.0`).
> Los detalles completos de cada requerimiento residen en `docs/backlog/items/REQ-DESK-*.md` (`--per-file`).

| ID | Titulo | Impacto | Prioridad | Archivo |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-DESK-AUTOMATION-001` | Editor de Flujos de Automatizacion y Element Picker | `MINOR` | `P1` | [REQ-DESK-AUTOMATION-001.md](./items/REQ-DESK-AUTOMATION-001.md) |
| `REQ-DESK-AUTOMATION-002` | Motor de Ejecucion DOM y Prueba en Vivo | `MINOR` | `P1` | [REQ-DESK-AUTOMATION-002.md](./items/REQ-DESK-AUTOMATION-002.md) |
| `REQ-DESK-AUTOMATION-003` | Corregir permiso tabs y deteccion de pestana activa en SidePanel | `PATCH` | `P1` | [REQ-DESK-AUTOMATION-003.md](./items/REQ-DESK-AUTOMATION-003.md) |
| `REQ-DESK-CORE-001` | Migrar harness Antigravity de .gemini a .agents | `PATCH` | `P2` | [REQ-DESK-CORE-001.md](./items/REQ-DESK-CORE-001.md) |
