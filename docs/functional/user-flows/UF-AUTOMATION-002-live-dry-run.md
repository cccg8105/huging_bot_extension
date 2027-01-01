---
id: UF-AUTOMATION-002
requirement: REQ-DESK-AUTOMATION-002
title: "Prueba en Vivo de Flujo de Automatizacion"
module: "automation"
actor: "Operador Local"
window_target: "SidePanel"
entry_trigger: "Clic en Probar flujo sobre un proceso abierto en el SidePanel"
status: Activo
invokes_use_case: "UC-AUTOMATION-002"
shortcut: "Ctrl+Enter / Cmd+Enter"
fsm_required: true
window_geometry:
  min_width_px: 360
  min_height_px: 540
  resizable: true
---

# UF-AUTOMATION-002: Prueba en Vivo de Flujo de Automatizacion

## 1. Contexto, Ventana y Precondiciones
- **Modulo:** `automation`
- **Actor Principal:** `Operador Local`
- **Ventana / Vista Destino:** `SidePanel` (`src/entrypoints/sidepanel/`, `min_width_px: 360`, `min_height_px: 540`, `resizable: true`)
- **Disparador de Entrada:** Boton `Ejecutar` en la Vista Lista (`Mis procesos`) o boton `Probar flujo` (`Ctrl+Enter / Cmd+Enter`) en la Vista Editor.
- **Atajo Multiplataforma:** `Ctrl+Enter / Cmd+Enter` para iniciar prueba; `Escape` para detener ejecucion en curso.
- **Caso de Uso Delegado:** `UC-AUTOMATION-002`
- **Precondiciones de Interfaz:**
  - El flujo tiene al menos 1 paso valido.
  - Si existen pasos con `valueMode == 'param'`, se muestra un panel previo para ingresar valores (precargando `defaultValue` cuando exista).
  - Si la URL de la pestana activa no coincide con `startUrl`, se ofrece navegar a `startUrl` o ejecutar en la pestana actual.

---

## 2. Diagrama del Flujo de Interaccion y FSM (Mermaid)
```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> RunningDryRun : Clic Probar flujo [parametros de prueba validos]
    RunningDryRun --> RunningDryRun : Evento step.progress (pending -> running -> completed)
    RunningDryRun --> DryRunCompleted : UC-AUTOMATION-002 finaliza todos los pasos OK
    RunningDryRun --> DryRunFailed : Paso falla por selector/timeout o usuario cancela [PreserveDraftOnError]
    DryRunCompleted --> Idle : Usuario cierra resumen o edita flujo
    DryRunFailed --> Idle : Usuario inspecciona paso fallido y ajusta selector/timeout
```

---

## 3. Entradas de Usuario y Salidas Visuales

### Eventos / Entradas del Usuario:
| Accion / Campo | Tipo | Obligatorio | Validacion UI |
| :--- | :--- | :--- | :--- |
| `testParamsInputs` | Mapa clave-valor | Condicional | Obligatorio para cada `paramKey` sin `defaultValue` |
| `runDryRunCommand` | Comando / Atajo | Si | Deshabilitado mientras `state == RunningDryRun` |
| `stopDryRunCommand` | Comando / Atajo | No | Habilitado unicamente cuando `state == RunningDryRun` |

### Salidas Visuales y Efectos:
| Elemento / Canal | Condicion | Comportamiento Esperado |
| :--- | :--- | :--- |
| `StepStatusBadge` | `state == RunningDryRun` | Muestra estado por paso (`pending`, `running`, `completed`, `error`) en tiempo real |
| `ErrorBanner` | `state == DryRunFailed` | Indica indice del paso fallido, selector probado y causa (`SelectorNotFound`, `Timeout`, `Cancelled`) |
| `StatusBar` | `state == DryRunCompleted` | Muestra tiempo total de ejecucion y cantidad de pasos completados |

---

## 4. Matriz de Estados de Interfaz y Casos Borde

| Estado UI | Condicion de Disparo | Que ve el usuario | Accion / Recuperacion |
| :--- | :--- | :--- | :--- |
| **RunningDryRun** | Ejecucion activa de `UC-AUTOMATION-002` | Boton `Probar flujo` bloqueado, boton `Detener` activo, indicador paso a paso | Pulsar `Detener` o `Esc` cancela la ejecucion |
| **DryRunFailed** | Timeout de `MutationObserver` o pestana cerrada | Paso marcado en rojo con detalle del error; borrador del flujo intacto | Ajustar selector/timeout y reintentar |
| **DryRunCompleted** | Todos los pasos ejecutados sin errores | Todos los pasos en verde y resumen de duracion | Guardar flujo o continuar editando |

---

## 5. Invariantes de UI / Contratos (`ocl-ui`)

```ocl-ui
context UF_AUTOMATION_002
inv NoDoubleSubmit:
    self.state = UIState::RunningDryRun implies self.runDryRunCommand.canExecute = false
inv PreserveDraftOnError:
    self.state = UIState::DryRunFailed implies self.workflowDraft = self.workflowDraft@pre
inv NoMainThreadBlock:
    self.state = UIState::RunningDryRun implies self.isWorkerRunningOffUiThread = true
```

---

## 6. Accesibilidad Nativa y Geometria
- **Foco Inicial y Teclado:** Al iniciar la prueba, el foco pasa al boton `Detener` o region de estado (`aria-live="polite"`).
- **Roles de Accesibilidad:** Cada indicador de paso anuncia su estado textual (`Pendiente`, `Ejecutando`, `Completado`, `Error`) ademas de color/icono.
- **Navegacion por Teclado:** Orden logico con `Tab` / `Shift+Tab`, `Ctrl+Enter / Cmd+Enter` para iniciar la prueba en vivo y `Escape` para detener la ejecucion y restaurar foco en el boton disparador.

---

## Historial de Revisiones (Ultimos Cambios)

| Version | Fecha | Requerimiento | Resumen del Cambio |
| :--- | :--- | :--- | :--- |
| `v0.2.0` | 2027-01-01 | `REQ-DESK-AUTOMATION-002` | Inclusion de panel previo de parametros (`defaultValue`), verificacion de `startUrl` y disparo desde Vista Lista. |
| `v0.2.0` | 2027-01-01 | `REQ-DESK-AUTOMATION-002` | Especificacion de prueba en vivo desde el SidePanel. |

> *Nota: Esta tabla mantiene una ventana deslizante de los ultimos 3 cambios. Para el historial completo, consultar [`docs/backlog/changelog.md`](../../backlog/changelog.md).*
