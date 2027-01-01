# huging_bot_extension

Plataforma de automatizacion web compuesta por una **extension de Chrome (Manifest V3 con WXT)** y un **Runner CLI en Node.js / TypeScript**, disenada para crear flujos de interaccion sobre paginas web y ejecutarlos de forma manual o desatendida por comando.

---

## Caracteristicas Principales

- **Editor Visual de Flujos (SidePanel):** Creacion, edicion y reordenamiento de pasos (`navigate`, `click`, `fill`, `select`, `wait`) en un panel lateral junto a la pagina objetivo.
- **Selector Visual de Elementos (Element Picker):** Captura interactiva de botones, enlaces y campos directamente sobre la pagina web, generando una cascada de selectores editable (`data-testid`, `id`, `name`, `aria-label`, CSS y XPath).
- **Valores Fijos o Parametrizables:** Configuracion por campo para usar valores fijos o parametros inyectables por comando (`paramKey`, con valor por defecto opcional).
- **Prueba en Vivo:** Ejecucion paso a paso desde el SidePanel con espera reactiva ante cambios dinamicos del DOM (`MutationObserver`) e indicador de estado en tiempo real.
- **Portabilidad JSON:** Almacenamiento local en el navegador (`chrome.storage.local`) y exportacion/importacion en formato `.workflow.json`.
- **Ejecucion por Comando y Webhooks:** Runner CLI capaz de lanzar instancias aisladas de Chrome con la extension en modo sincrono (`stdout` JSON) o asincrono (notificaciones de avance y cierre mediante `callbackUrl`).

---

## Arquitectura de la Aplicacion

```mermaid
flowchart LR
    Caller["Orquestador / CLI Caller"] -->|"--input JSON"| Runner["Runner CLI (Node.js / TS)"]
    Runner -->|"Lanza Chrome aislado con extension"| Chrome["Chrome + Extension WXT MV3"]
    Chrome <-->|"Canal local 127.0.0.1"| Runner
    Chrome -->|"Descargas"| OutDir["Carpeta de salida por jobId"]
    Runner -->|"stdout JSON (sync / accepted)"| Caller
    Runner -.->|"POST callbackUrl (async)"| Webhook["Webhook de notificaciones"]
```

### Componentes
- **Extension Chrome MV3 (`src/entrypoints/`, `src/modules/`):**
  - `sidepanel/`: interfaz de creacion, edicion y prueba en vivo de flujos.
  - `content.ts`: selector visual de elementos (Shadow DOM) y ejecutor de acciones sobre el DOM.
  - `background.ts`: coordinacion de pestanas, mensajeria y almacenamiento local.
  - `automation/`: punto de entrada dedicado para ejecuciones lanzadas desde el Runner CLI.
- **Runner CLI:** ejecucion aislada por `jobId` (`--user-data-dir` y `outputDir`), control de timeouts, estados terminales estandar y envio de eventos a webhooks.

---

## Documentacion

### Especificacion Funcional
- [Indice de Documentacion Funcional](docs/functional/index.md)
- [Editor de Flujos de Automatizacion y Element Picker](docs/functional/user-flows/UF-AUTOMATION-001-workflow-editor-picker.md)
- [Prueba en Vivo de Flujo de Automatizacion](docs/functional/user-flows/UF-AUTOMATION-002-live-dry-run.md)
- [Gestion de Definiciones de Flujos y Captura de Selectores](docs/functional/use-cases/UC-AUTOMATION-001-manage-workflows.md)
- [Ejecucion de Flujos DOM con Resolucion de Parametros](docs/functional/use-cases/UC-AUTOMATION-002-execute-workflow.md)

### Documentacion Tecnica
- [Indice de Documentacion Tecnica](docs/technical/index.md)
- [Arquitectura de Automatizacion Web (Runner CLI + Extension WXT MV3)](docs/technical/runner-and-automation-architecture.md)
- [Arquitectura Modular y Fronteras](docs/technical/modular-architecture.md)
- [Persistencia Local y Formato `.workflow.json`](docs/technical/local-persistence.md)
- [Stack Tecnologico y Politicas de Seguridad](docs/technical/tech-stack.md)
