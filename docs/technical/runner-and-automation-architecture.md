---
artifact_type: technical-architecture
ecosystem: "electron"
---

# Arquitectura de Automatizacion Web (Runner CLI + Extension WXT MV3)

## 1. Vision y Principio de Desacoplamiento

La plataforma ejecuta automatizaciones web sobre Chrome/Chromium de forma desacoplada y agnostica del orquestador (Workato OPA, n8n, scripts propios o CI):

1. **Orquestador Externo (opcional):** Invoca el comando del Runner CLI con un JSON de entrada y recibe el resultado por `stdout` (modo `sync`) o mediante notificaciones HTTP a un `callbackUrl` (modo `async`).
2. **Runner CLI (`Node.js / TypeScript`, sin Playwright):** Valida el payload, aisla el perfil de Chrome por `jobId`, levanta Chrome directamente con `--load-extension`, coordina la ejecucion mediante un servidor local efimero en `127.0.0.1`, recopila artefactos descargados y gestiona webhooks/estado.
3. **Extension Chrome MV3 (`WXT`):** Encapsula la logica especializada por portal web en modulos de dominio (`src/modules/`), con acceso directo al DOM, `MutationObserver`, manejo de sesion y UI manual/operativa en `src/entrypoints/`.

---

## 2. Arquitectura y Flujo de Ejecucion (Sincrono vs. Asincrono)

```mermaid
flowchart LR
    Orch["Orquestador / CLI Caller"] -->|"Comando CLI + JSON input"| Runner["Runner CLI (Node.js / TS)"]
    Runner -->|"spawn chrome (--user-data-dir, --load-extension)"| Chrome["Chrome + Extension WXT MV3"]
    Chrome <-->|"HTTP local 127.0.0.1 (token efimero)"| Runner
    Chrome -->|"Descargas directas"| OutDir["outputDir por jobId"]
    Runner -->|"stdout JSON (sync o accepted)"| Orch
    Runner -.->|"POST webhook (async: progress / terminal)"| Webhook["callbackUrl (Webhook Generico)"]
```

### Flujo Sincrono vs. Asincrono (Sin Dependencia de Orquestador Especifico)

```mermaid
sequenceDiagram
    autonumber
    participant C as "Caller (OPA / Script / Backend)"
    participant R as "Runner CLI (Proceso Padre)"
    participant W as "Worker Desacoplado"
    participant E as "Extension WXT MV3"
    participant H as "Webhook (callbackUrl)"

    C->>R: Ejecuta CLI (--input JSON)
    alt Modo Sincrono (mode = sync)
        R->>E: Lanza Chrome aislado + abre automation.html
        E-->>R: Reporta progreso y resultado via 127.0.0.1
        R-->>C: Imprime JSON final en stdout y termina
    else Modo Asincrono (mode = async)
        R->>W: Spawn proceso worker (detached: true)
        R-->>C: Imprime JSON { ok: true, jobId, status: "accepted" } y sale (exit 0)
        W->>E: Lanza Chrome aislado + abre automation.html
        loop Avances (opcional si notifyProgress = true)
            E-->>W: Evento de progreso via 127.0.0.1
            W->>H: POST job.progress (con throttling y auth)
        end
        E-->>W: Finalizacion + resumen
        W->>W: Verifica archivos en outputDir y persiste status.json
        W->>H: POST evento terminal (con reintentos y backoff)
    end
```

---

## 3. Puente Runner <-> Extension (Sin Playwright)

Para coordinar Chrome desde Node.js sin depender de Playwright ni de Native Messaging (evitando registros de SO):

1. **ID fijo de la extension (`manifest.key`):**
   `wxt.config.ts` define la propiedad `key` en el manifiesto para garantizar que `chrome-extension://<EXTENSION_ID>` sea deterministico en cualquier maquina al usar `--load-extension`.
2. **Servidor local efimero (`127.0.0.1:0`):**
   Por cada `jobId`, el Runner levanta un servidor HTTP en `127.0.0.1` en un puerto libre y genera un `token` aleatorio de un solo uso.
3. **Configuracion previa de perfil y descargas:**
   Antes de lanzar Chrome, el Runner crea `--user-data-dir=<jobsDir>/<jobId>/profile` y escribe `Default/Preferences` con:
   - `download.default_directory`: ruta canonica a `outputDir`
   - `download.prompt_for_download`: `false`
4. **Arranque del entrypoint puente (`automation.html`):**
   El Runner lanza Chrome abriendo `chrome-extension://<EXTENSION_ID>/automation.html#port=<port>&token=<token>`.
   - Los `params` de negocio y credenciales **nunca** viajan en la URL; la extension los solicita mediante `GET http://127.0.0.1:<port>/job` enviando el `token` en cabecera.
5. **Reporte y cierre:**
   La extension delega en el modulo `MOD-AUTOMATION-001` (`UC-AUTOMATION-002`, `AutomationFacade.executeWorkflow`) para ejecutar los pasos con `MutationObserver` y resolucion de `params`, envia eventos (`POST /event`) y resultado (`POST /complete`). El Runner cierra Chrome, valida que no queden archivos `.crdownload` y limpia el perfil temporal segun TTL.

---

## 4. Contrato de Entrada, Salida y Webhook

### Entrada (`--input` o `stdin`)
```json
{
  "jobId": "job_20261231_001",
  "module": "seace",
  "mode": "async",
  "timeoutMs": 300000,
  "headless": false,
  "outputDir": "C:\\automation\\outputs\\job_20261231_001",
  "callbackUrl": "https://mi-orquestador.local/webhooks/automation",
  "callbackAuth": {
    "type": "bearer",
    "token": "<SECRET_EN_RUNTIME>"
  },
  "notifyProgress": true,
  "params": {
    "rucs": ["20100047218"],
    "anio": "2026",
    "mes": "05"
  }
}
```

### Salida inmediata en modo `async` (`stdout`)
```json
{
  "ok": true,
  "jobId": "job_20261231_001",
  "module": "seace",
  "status": "accepted"
}
```

### Payload terminal (`stdout` en `sync` o `POST callbackUrl` en `async`)
```json
{
  "ok": true,
  "event": "job.completed",
  "jobId": "job_20261231_001",
  "module": "seace",
  "status": "completed",
  "startedAtUtc": "2026-12-31T20:00:00.000Z",
  "finishedAtUtc": "2026-12-31T20:01:12.000Z",
  "summary": {
    "total": 1,
    "exported": 1,
    "noData": 0,
    "errors": 0
  },
  "artifacts": [
    {
      "filename": "20100047218_2026_05.xlsx",
      "path": "C:\\automation\\outputs\\job_20261231_001\\20100047218_2026_05.xlsx",
      "sizeBytes": 48210
    }
  ],
  "error": null
}
```

### Estados Terminales Estandar

| Estado | Significado |
| :--- | :--- |
| `completed` | Ejecucion exitosa al 100%. |
| `completed_with_errors` | Finalizo con errores parciales en algunos items. |
| `blocked_challenge` | El portal presento CAPTCHA o reto anti-bot. |
| `timeout` | Excedio `timeoutMs`; el Runner termina Chrome y notifica. |
| `validation_error` | Payload de entrada o parametros invalidos. |
| `failed` | Error tecnico inesperado en el Runner o la extension. |

---

## 5. Reglas Operativas y de Seguridad

1. **Webhooks ejecutados exclusivamente por el Runner:** La extension nunca realiza peticiones hacia `callbackUrl`. Esto evita exponer credenciales de webhook en el navegador, elimina problemas de CORS/CSP y asegura notificacion ante `timeout` o caida de Chrome.
2. **Resiliencia y consulta de respaldo:** El worker persiste el estado en `jobs/<jobId>/status.json` para consultas `--status <jobId>` y aplica reintentos con backoff al invocar `callbackUrl`.
3. **Logs vs. `stdout`:** Todo log operativo se escribe en `stderr` o archivo por `jobId` (redactando credenciales); `stdout` queda reservado exclusivamente para el JSON de respuesta.
4. **Control de recursos:** Semaforo de concurrencia maxima (`MAX_CONCURRENT_BROWSERS`), terminacion forzada del arbol de procesos de Chrome al expirar `timeoutMs` y limpieza de perfiles temporales por TTL.
