---
trigger: always_on
description: "Adaptacion de desktop-spec para extension de Chrome con WXT (Manifest V3, Vite, TypeScript)."
---

# Reglas de Adaptacion — WXT (Chrome Extension MV3)

Estas reglas complementan a `.agents/rules/desktop-spec.md` y prevalecen en los aspectos propios de **WXT (Web Extension Tools)** sobre las convenciones genericas del perfil `electron` en `.spec/config.yaml`.

## 1. Stack Real y Estructura (`srcDir: "src"`)
- **Framework:** WXT (`wxt.config.ts` con `srcDir: "src"`), Manifest V3, Vite y TypeScript.
- **Entrypoints (`src/entrypoints/`):** `popup/`, `sidepanel/`, `options/`, `automation.html` (puente dedicado para ejecucion por comando CLI), `background.ts` (service worker MV3) y `content.ts` (content scripts / Shadow DOM UI).
- **Modulos de dominio (`src/modules/`):** Bounded Contexts puros (automatizacion DOM, reglas de flujo, mensajeria tipada y almacenamiento).
- **Runner CLI (sin Playwright):** Ejecuta Chrome directamente con `child_process` (`--user-data-dir`, `--load-extension`), coordina via servidor HTTP efimero en `127.0.0.1` usando `manifest.key` fijo, y soporta modo `async` con proceso `detached` y notificaciones a `callbackUrl` generico (llamadas siempre desde el Runner, nunca desde la extension).
- **Pruebas (`tests/`):** `Vitest` con `wxt/testing` (`fakeBrowser`) para logica de dominio, mensajeria y contratos del Runner.

## 2. Mapeo de Frontera `UF-*` vs `UC-*`
- **`UF-*` (User Flows):** Describe flujos en `popup`, `sidepanel`, `options` o UI inyectada (`content` Shadow DOM), sus estados UI (`Idle`, `Busy`, `Empty`, `Error`, `Dirty`) e invariantes (`NoDoubleSubmit`, `PreserveDraftOnError`, `FocusRestoration`). La UI nunca accede directamente a `chrome.storage` ni ejecuta logica de automatizacion; delega en `UC-*` mediante fachadas o mensajeria tipada.
- **`UC-*` (Use Cases):** Gobierna DTOs, reglas de negocio `[BR-XX]`, coordinacion entre `popup`/`content` y `background` service worker, y persistencia local sin mencionar componentes visuales.

## 3. Persistencia, Seguridad y Empaquetado (MV3)
- **Persistencia local:** Usa `wxt/utils/storage` (`storage.defineItem` sobre `chrome.storage.local` / `sync` / `session`) o `IndexedDB` en lugar de SQLite/WAL.
- **Seguridad y permisos:** Aplica principio de minimo privilegio en `permissions` y `host_permissions` dentro de `wxt.config.ts`. Nunca guardes tokens o secretos en `localStorage` ni en el codigo; usa `chrome.storage.session` o `chrome.identity` cuando aplique.
- **Empaquetado y release:** Usa `wxt build` y `wxt zip` (salida en `.output/`) para distribucion en Chrome Web Store, en lugar de instaladores nativos de escritorio.

## 4. Convencion de Backlog (`--per-file` + `pending.md` como indice de milestone)
- **Creacion de requerimientos:** Usa siempre `dspec req:new ... --per-file` para generar cada requerimiento como archivo independiente en `docs/backlog/items/REQ-DESK-*.md`.
- **Actualizacion de `docs/backlog/pending.md`:** Cada vez que se cree o resuelva un `REQ-DESK-*`, actualiza la tabla de referencias en `docs/backlog/pending.md` bajo `## Milestone vX.Y.Z` (version objetivo + enlace `./items/REQ-DESK-*.md`), sin duplicar bloques `### [REQ-DESK-*]`.
