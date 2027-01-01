### [REQ-DESK-RUNNER-001] Runner CLI para ejecucion desatendida sync/async con webhooks
- **Prioridad:** P1
- **Tipo:** Feature (MINOR)
- **Alcance (Scope):** `domain-only`
- **Versión Objetivo:** `v0.3.0`
- **Flujos UX (`UF-*`):** `N/A`
- **Casos de Uso (`UC-*`):** `docs/functional/use-cases/UC-RUNNER-001-cli-execution.md`
- **Referencias Técnicas:** `docs/technical/runner-and-automation-architecture.md`, `docs/technical/local-persistence.md`
- **Detalle de Cambio:** `docs/backlog/changes/REQ-DESK-RUNNER-001.md`
- **Módulos Afectados:** `runner`
- **Tokens Consumidos:** `N/A`

#### Fronteras y Artefactos:
- **Artefactos a Modificar / Crear:**
  - `wxt.config.ts` [MODIFY]
  - `package.json` [MODIFY]
  - `runner/types.ts` [NEW]
  - `runner/validation.ts` [NEW]
  - `runner/bridge-server.ts` [NEW]
  - `runner/chrome-launcher.ts` [NEW]
  - `runner/webhook-client.ts` [NEW]
  - `runner/worker.ts` [NEW]
  - `runner/cli.ts` [NEW]
  - `tests/runner-bridge.spec.ts` [NEW]
- **Restricciones:**
  - Cero puertos entrantes publicos (servidor local exclusivamente en `127.0.0.1` con token efimero), canonizar rutas contra Path Traversal y ejecutar webhooks siempre desde el Runner.

#### Criterios de Aceptación:
- [ ] `wxt.config.ts` fija `manifest.key` deterministico para `chrome-extension://<ID>/automation.html`.
- [ ] Validacion de `RunnerInput` (`sync` / `async`, `callbackUrl`, `timeoutMs`, canonizacion de `outputDir` y `workflowPath`).
- [ ] Servidor HTTP efimero `127.0.0.1` (`GET /job`, `POST /event`, `POST /complete`) con autenticacion Bearer de un solo uso.
- [ ] Lanzador de Chrome con `--user-data-dir` aislado, `Default/Preferences` para `outputDir`, `--load-extension` y terminacion limpia por `timeoutMs`.
- [ ] Modo `async` con proceso `detached`, persistencia de `status.json` (`--status <jobId>`) y cliente webhook con reintentos/backoff.
- [ ] Pruebas unitarias (`tests/runner-bridge.spec.ts`) pasando al 100%.
