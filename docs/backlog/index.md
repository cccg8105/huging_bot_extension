# Indice del Backlog Desktop y Ciclo de Versiones — huging_bot_extension

> **Instruccion para el Agente de IA:**
> Consulta este tablero antes de iniciar cualquier trabajo nuevo en el monolito modular desktop.
> - Busca en [`pending.md`](./pending.md) la tarea de mayor prioridad (`P1`) del milestone en curso.
> - Para cambios `MAJOR` o `MINOR`, verifica la frontera dual funcional (`UF-*` / `UC-*`) según `scope` y las referencias técnicas antes de editar código.
> - Para fixes `PATCH` (*Fast-Track*), sigue el protocolo `/diagnose` y verifica el test de regresión en [`pending.md`](./pending.md).
> - Nunca implementes deuda de [`audit-proposals.md`](./audit-proposals.md) directamente sin promoverla antes a [`pending.md`](./pending.md).

---

## Estado Operativo del Proyecto

- **Version Actual:** `v0.1.0`
- **Milestone Activo:** `v0.2.0`
- **Esquema de Versionamiento Activo:** `SemVer 2.0.0` (ver [`versioning-strategy.md`](./versioning-strategy.md))

---

## Accesos Rapidos

| Documento | Descripcion |
| :--- | :--- |
| [pending.md](./pending.md) | **Requerimientos Pendientes:** Lista priorizada de tareas `REQ-DESK-*` delimitadas por módulos, artefactos y criterios de aceptación. |
| [audit-proposals.md](./audit-proposals.md) | **Auditoria y Mejoras (Solo Lectura):** Buzón de deuda técnica, fugas de frontera modular, *doc drift* y hallazgos Brownfield. |
| [changelog.md](./changelog.md) | **Historial de Releases:** Registro cronológico e inmutable de requerimientos resueltos por versión. |
| [versioning-strategy.md](./versioning-strategy.md) | **Gobernanza:** Protocolo de Dos Velocidades (`MAJOR`/`MINOR` vs. `PATCH` Fast-Track) y sincronización de manifiesto. |

---

## Resumen del Milestone Activo (`v0.2.0`)

<!-- SYNC:BACKLOG_TABLE:START -->
| ID Requerimiento | Titulo | Version | Impacto | Prioridad | Estado | Ref. Funcional | Ref. Tecnica |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [`REQ-DESK-AUTOMATION-001`](./items/REQ-DESK-AUTOMATION-001.md) | Editor de Flujos de Automatizacion y Element Picker | `v0.2.0` | `MINOR` | `P1` | Pendiente | `docs/functional/user-flows/UF-AUTOMATION-001-workflow-editor-picker.md`, `docs/functional/use-cases/UC-AUTOMATION-001-manage-workflows.md` | `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md`, `docs/technical/local-persistence.md`, `docs/technical/runner-and-automation-architecture.md` |
| [`REQ-DESK-AUTOMATION-002`](./items/REQ-DESK-AUTOMATION-002.md) | Motor de Ejecucion DOM y Prueba en Vivo | `v0.2.0` | `MINOR` | `P1` | Pendiente | `docs/functional/user-flows/UF-AUTOMATION-002-live-dry-run.md`, `docs/functional/use-cases/UC-AUTOMATION-002-execute-workflow.md` | `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md`, `docs/technical/local-persistence.md`, `docs/technical/runner-and-automation-architecture.md` |
| [`REQ-DESK-AUTOMATION-003`](./items/REQ-DESK-AUTOMATION-003.md) | Corregir permiso tabs y deteccion de pestana activa en SidePanel | `v0.2.0` | `PATCH` | `P1` | Completado | `N/A` | `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md` |
| [`REQ-DESK-CORE-001`](./items/REQ-DESK-CORE-001.md) | Migrar harness Antigravity de .gemini a .agents | `v0.2.0` | `PATCH` | `P2` | Completado | `N/A` | `docs/design/tokens-and-themes.md`, `docs/technical/modular-architecture.md` |
<!-- SYNC:BACKLOG_TABLE:END -->
