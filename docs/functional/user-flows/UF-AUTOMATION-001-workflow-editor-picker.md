---
id: UF-AUTOMATION-001
requirement: REQ-DESK-AUTOMATION-001
title: "Editor de Flujos de Automatizacion y Element Picker"
module: "automation"
actor: "Operador Local"
window_target: "SidePanel"
entry_trigger: "Apertura del SidePanel de la extension y seleccion de Crear o Editar flujo"
status: Activo
invokes_use_case: "UC-AUTOMATION-001"
shortcut: "Ctrl+S / Cmd+S"
fsm_required: true
window_geometry:
  min_width_px: 360
  min_height_px: 540
  resizable: true
---

# UF-AUTOMATION-001: Editor de Flujos de Automatizacion y Element Picker

## 1. Contexto, Ventana y Precondiciones
- **Modulo:** `automation`
- **Actor Principal:** `Operador Local`
- **Ventana / Vista Destino:** `SidePanel` (`src/entrypoints/sidepanel/`, `min_width_px: 360`, `min_height_px: 540`, `resizable: true`)
- **Disparador de Entrada:** Vista Lista `Mis procesos` en el SidePanel con botones `Nuevo proceso`, `Importar JSON` y acciones por proceso (`Ejecutar`, `Editar`, `Exportar JSON`, `Eliminar`).
- **Atajo Multiplataforma:** `Ctrl+S / Cmd+S` para guardar; `Escape` para cancelar el Element Picker activo.
- **Caso de Uso Delegado:** `UC-AUTOMATION-001`
- **Precondiciones de Interfaz:**
  - El SidePanel esta abierto junto a una pestana web activa (para captura visual con Element Picker).
  - La UI no accede directamente a `chrome.storage` ni manipula el DOM de la pagina objetivo; delega en `AutomationFacade` (`UC-AUTOMATION-001`).

---

## 2. Diagrama del Flujo de Interaccion y FSM (Mermaid)
```mermaid
stateDiagram-v2
    [*] --> Empty
    Empty --> Idle : Flujos cargados o usuario inicia nuevo borrador
    Idle --> PickingElement : Usuario activa Element Picker en un paso
    PickingElement --> Dirty : Content script captura selector y lo inserta en el paso
    PickingElement --> Idle : Usuario pulsa Escape o cancela seleccion [FocusRestoration]
    Idle --> Dirty : Usuario edita nombre, URL, pasos, selectores o modo fijo/param
    Dirty --> Submitting : Clic Guardar o Ctrl+S / Cmd+S [validacion UI OK]
    Submitting --> Idle : UC-AUTOMATION-001 guarda en wxt/storage [IsDirty = false]
    Submitting --> DirtyError : UC-AUTOMATION-001 retorna error tipado [PreserveDraftOnError]
    DirtyError --> Submitting : Usuario corrige y reintenta
    Dirty --> ConfirmingClose : Cambio de flujo o cierre con cambios sin guardar [GuardUnsavedChangesOnClose]
    ConfirmingClose --> Dirty : Cancelar [FocusRestoration]
    ConfirmingClose --> [*] : Descartar o Guardar OK
```

---

## 3. Entradas de Usuario y Salidas Visuales

### Eventos / Entradas del Usuario:
| Accion / Campo | Tipo | Obligatorio | Validacion UI |
| :--- | :--- | :--- | :--- |
| `workflowNameInput` | Texto simple | Si | No vacio, maximo 100 caracteres |
| `startUrlInput` | URL | Si | Esquema `http://` o `https://` valido |
| `pickElementCommand` | Accion | No | Activa highlighter Shadow DOM en pestana activa; bloqueado si URL es `chrome://` |
| `stepActionSelect` | Selector | Si | `navigate`, `click`, `fill`, `select`, `wait` |
| `stepSelectorInput` | Texto / Lista | Condicional | Obligatorio en `click`, `fill`, `select` y `wait` por elemento; editable manualmente |
| `valueModeToggle` | Switch (`fixed` / `param`) | Condicional | En `fill`, `select`, `navigate`: define valor fijo o `paramKey` (`[a-zA-Z0-9_]+`) + `defaultValue` opcional |
| `saveCommand` | Comando / Atajo | Si | Deshabilitado mientras `state == Submitting` o faltan campos requeridos |
| `exportImportJsonCommand` | Comando | No | Exporta `.workflow.json` o importa JSON validado por `UC-AUTOMATION-001` |

### Salidas Visuales y Efectos:
| Elemento / Canal | Condicion | Comportamiento Esperado |
| :--- | :--- | :--- |
| `PickerBanner` | `state == PickingElement` | Indica que el selector visual esta activo en la pestana y muestra boton `Cancelar (Esc)` |
| `BusyIndicator` | `state == Submitting` | Deshabilita `saveCommand` durante guardado/importacion sin congelar la UI |
| `ErrorBanner` | Error de `UC-AUTOMATION-001` | Muestra causa accionable en una linea conservando el borrador intacto |
| `StatusBar` | Operacion exitosa | Confirma guardado/exportacion y limpia indicador de cambios sin guardar |

---

## 4. Matriz de Estados de Interfaz y Casos Borde

| Estado UI | Condicion de Disparo | Que ve el usuario | Accion / Recuperacion |
| :--- | :--- | :--- | :--- |
| **Empty** | Sin flujos guardados en `chrome.storage.local` | Mensaje directo con botones `Crear primer flujo` e `Importar JSON` | Crear o importar flujo |
| **PickingElement** | Usuario pulsa `Seleccionar en pagina` | Resaltado visual (Shadow DOM) bajo el cursor sin disparar clics reales en la web | Clic captura cascada de selectores; `Esc` cancela |
| **Error de Dominio / Local** | `UC-AUTOMATION-001` retorna `[EX-01]` o `[EX-02]` | Banner legible con el campo/paso invalido; borrador preservado | Corregir campo y reintentar |
| **Dirty / ConfirmingClose** | Cambio de flujo con `hasUnsavedChanges == true` | Dialogo de confirmacion: *Guardar*, *Descartar*, *Cancelar* | *Cancelar* conserva el borrador y restaura el foco |

---

## 5. Invariantes de UI / Contratos (`ocl-ui`)

```ocl-ui
context UF_AUTOMATION_001
inv NoDoubleSubmit:
    self.state = UIState::Submitting implies self.saveCommand.canExecute = false
inv PreserveDraftOnError:
    self.state = UIState::DirtyError implies self.formDraft = self.formDraft@pre
inv NoMainThreadBlock:
    self.state = UIState::Submitting implies self.isWorkerRunningOffUiThread = true
inv GuardUnsavedChangesOnClose:
    (self.hasUnsavedChanges = true and self.closeRequested = true) implies self.unsavedPromptVisible = true
```

---

## 6. Accesibilidad Nativa y Geometria
- **Foco Inicial y Teclado:** Al abrir el editor, el foco recae en `workflowNameInput`; al cancelar el Element Picker con `Escape`, `FocusRestoration` devuelve el foco al boton disparador del paso.
- **Roles de Accesibilidad:** Todos los inputs, botones de reordenamiento, toggles `fixed`/`param` y alertas usan atributos semanticos HTML/ARIA (`aria-label`, `role="status"`, `role="alert"`).
- **Navegacion por Teclado:** Orden logico con `Tab` / `Shift+Tab`, `Ctrl+S / Cmd+S` para guardar y `Escape` para cancelar el picker.

---

## Historial de Revisiones (Ultimos Cambios)

| Version | Fecha | Requerimiento | Resumen del Cambio |
| :--- | :--- | :--- | :--- |
| `v0.2.0` | 2027-01-01 | `REQ-DESK-AUTOMATION-002` | Separacion de Vista Lista (`Mis procesos` con Ejecutar/Editar/Exportar/Eliminar) y Vista Editor (`Volver`). |
| `v0.2.0` | 2027-01-01 | `REQ-DESK-AUTOMATION-001` | Especificacion completa del editor en SidePanel y Element Picker. |

> *Nota: Esta tabla mantiene una ventana deslizante de los ultimos 3 cambios. Para el historial completo, consultar [`docs/backlog/changelog.md`](../../backlog/changelog.md).*
