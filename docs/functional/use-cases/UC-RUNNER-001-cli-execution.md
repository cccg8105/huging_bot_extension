---
id: UC-RUNNER-001
requirement: REQ-DESK-RUNNER-001
title: "Ejecutar Flujos por Comando CLI en Modo Sincrono o Asincrono"
module: "runner"
actor: "Orquestador Externo / Operador CLI"
status: Activo
ocl_applied: true
trigger: "Invocacion del binario CLI con --input JSON o --status <jobId>"
---

# UC-RUNNER-001: Ejecutar Flujos por Comando CLI en Modo Sincrono o Asincrono

## 1. Contexto, Actores y Precondiciones
- **Modulo:** `runner` (`runner/`)
- **Actor Principal:** `Orquestador Externo / Operador CLI`
- **Disparador (Trigger):** Ejecucion de `cli.ts` (`--input` o `--status`).
- **Precondiciones:**
  - La extension WXT esta compilada en `.output/chrome-mv3` con `manifest.key` deterministico.
  - Chrome/Chromium esta disponible en el sistema o via `CHROME_PATH`.

---

## 2. Diagrama del Proceso de Negocio (Mermaid)
```mermaid
flowchart TD
    Start(["Inicio: CLI --input JSON"]) --> Validate{"Input y rutas validas?"}
    Validate -- No --> ErrVal["stdout validation_error (exit 1)"] --> End(["Fin"])
    Validate -- Si --> Mode{"mode == async?"}
    Mode -- Si --> SpawnDet["Spawn worker detached + stdout accepted (exit 0)"] --> End
    Mode -- No --> RunBridge["Levantar bridge 127.0.0.1 + Chrome aislado"]
    RunBridge --> WaitResult{"Resultado o timeoutMs?"}
    WaitResult -- Timeout --> KillChrome["Terminar Chrome + status timeout"] --> OutFinal["stdout JSON / POST callbackUrl"]
    WaitResult -- Completado --> OutFinal
```

---

## 3. Contrato de Entrada y Salida (Agnostico de UI)

### Inputs Requeridos (`RunnerInput`):
| Campo | Tipo | Obligatorio | Validaciones / Restricciones |
| :--- | :--- | :--- | :--- |
| `jobId` | String | No | Si se omite, se genera automaticamente (`job_<timestamp>`) |
| `workflow` \| `workflowPath` | Objeto \| Ruta | Si | Definicion valida `schemaVersion == 1` |
| `params` | `Record<string, string>` | No | Parametros inyectados al flujo (default `{}`) |
| `mode` | Enum | No | `sync` (default) \| `async` |
| `timeoutMs` | Number | No | Entre `5000` y `1800000` ms (default `300000`) |
| `outputDir` | Ruta | No | Canonizada contra directorio de trabajo o ruta absoluta valida |
| `callbackUrl` | URL | Condicional | Obligatorio si `mode == 'async'`; esquema `http:` o `https:` |

### Output Esperado (`RunnerOutput`):
| Campo | Tipo | Descripcion |
| :--- | :--- | :--- |
| `ok` | Boolean | `true` si `status` es `accepted`, `completed` o `completed_with_errors` |
| `jobId` | String | Identificador unico del job |
| `status` | Enum | `accepted` \| `completed` \| `failed` \| `timeout` \| `validation_error` \| `cancelled` |
| `artifacts` | `ArtifactInfo[]` | Archivos generados en `outputDir` (excluyendo `.crdownload`) |

---

## 4. Reglas de Negocio Asociadas

- **[BR-01] Seguridad de Red Local y Webhooks:**
  - **Descripcion:** El servidor puente escucha unicamente en `127.0.0.1` con token efimero; los webhooks a `callbackUrl` son ejecutados exclusivamente por el Runner.
  - **Contrato Formal OCL:**
    ```ocl
    context BridgeServer
    inv LoopbackOnly:
        self.bindHost = '127.0.0.1' and self.authToken.size() >= 16
    ```

- **[BR-02] Canonizacion de Rutas:**
  - **Descripcion:** Todo `workflowPath` y `outputDir` se normaliza con `path.resolve` antes de operar en disco.

---

## 5. Efectos Secundarios Locales
- **Archivos Locales (`local_files`):** Creacion de perfil temporal (`--user-data-dir`), `Default/Preferences` y persistencia de `jobs/<jobId>/status.json`.

---

## 6. Flujos Alternativos y Excepciones de Dominio
- **[EX-01] `RunnerValidationError`:** JSON malformado, `mode=async` sin `callbackUrl` o `workflow` invalido.
- **[EX-02] `RunnerTimeoutError`:** Exceso de `timeoutMs`; el worker mata el proceso de Chrome y notifica `timeout`.

---

## Historial de Revisiones (Ultimos Cambios)

| Version | Fecha | Requerimiento | Resumen del Cambio |
| :--- | :--- | :--- | :--- |
| `v0.3.0` | 2027-01-01 | `REQ-DESK-RUNNER-001` | Especificacion del Runner CLI sync/async con puente 127.0.0.1 y webhooks. |

> *Nota: Esta tabla mantiene una ventana deslizante de los ultimos 3 cambios. Para el historial completo, consultar [`docs/backlog/changelog.md`](../../backlog/changelog.md).*
