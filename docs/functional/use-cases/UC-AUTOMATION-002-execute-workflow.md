---
id: UC-AUTOMATION-002
requirement: REQ-DESK-AUTOMATION-002
title: "Ejecutar Flujo de Automatizacion DOM con Resolucion de Parametros"
module: "automation"
actor: "Operador Local / Runner CLI"
status: Activo
ocl_applied: true
trigger: "Invocacion desde SidePanel (Probar flujo) o desde automation.html (Runner CLI)"
---

# UC-AUTOMATION-002: Ejecutar Flujo de Automatizacion DOM con Resolucion de Parametros

## 1. Contexto, Actores y Precondiciones
- **Modulo:** `automation` (`src/modules/automation/`)
- **Actor Principal:** `Operador Local` (vía `UF-AUTOMATION-002`) o `Runner CLI` (vía `automation.html`)
- **Disparador (Trigger):** `AutomationFacade.executeWorkflow(workflow, params, executionMode)`
- **Precondiciones:**
  - `workflow` cumple `UC-AUTOMATION-001` (`schemaVersion == 1`, `steps.length >= 1`).
  - Existe una pestana destino activa o navegable en el navegador.

---

## 2. Diagrama del Proceso de Negocio (Mermaid)
```mermaid
flowchart TD
    Start(["Inicio: executeWorkflow(workflow, params)"]) --> ResolveParams{"Todos los paramKey requeridos resueltos?"}
    ResolveParams -- No --> FailValidation["Retornar validation_error [EX-01]"] --> End(["Fin"])
    ResolveParams -- Si --> LoopSteps["Para cada paso ordenado"]
    LoopSteps --> EmitProgress["Emitir evento step.running"]
    EmitProgress --> WaitDom["Esperar selector en cascada (MutationObserver <= timeoutMs)"]
    WaitDom -- Timeout --> FailStep["Retornar StepTimeoutError [EX-02]"] --> End
    WaitDom -- Encontrado --> ExecAction["Ejecutar navigate / click / fill / select / wait"]
    ExecAction --> Delay["Aplicar delayAfterMs si > 0"]
    Delay --> NextStep{"Quedan pasos?"}
    NextStep -- Si --> LoopSteps
    NextStep -- No --> ReturnOk(["Fin: Retornar ExecutionSummary (completed)"])
```

---

## 3. Contrato de Entrada y Salida (Agnostico de UI)

### Inputs Requeridos (`ExecuteWorkflowInputDTO`):
| Campo | Tipo | Obligatorio | Validaciones / Restricciones |
| :--- | :--- | :--- | :--- |
| `workflow` | `WorkflowDefinition` | Si | Definicion valida (`schemaVersion == 1`) |
| `params` | `Record<string, string>` | Si | Mapa de valores para `paramKey` (puede ser `{}` si todos los pasos son fijos o tienen `defaultValue`) |
| `source` | Enum | Si | `dry-run` \| `runner-cli` |
| `tabId` | Number | No | Pestana objetivo; si se omite en `runner-cli`, crea/usa pestana de trabajo |

### Output Esperado (`ExecutionResultDTO`):
| Campo | Tipo | Descripcion |
| :--- | :--- | :--- |
| `status` | Enum | `completed` \| `failed` \| `timeout` \| `validation_error` \| `cancelled` |
| `stepsCompleted` | Number | Cantidad de pasos ejecutados con exito |
| `totalSteps` | Number | Total de pasos del flujo |
| `failedStepIndex` | Number \| null | Indice del paso donde ocurrio el fallo |
| `error` | `ExecutionError \| null` | Codigo (`[EX-XX]`) y detalle tecnico |

---

## 4. Reglas de Negocio Asociadas

- **[BR-01] Resolucion Estricta de Parametros:**
  - **Descripcion:** En modo `runner-cli`, todo `paramKey` sin `defaultValue` debe estar presente en `params` antes de iniciar el primer paso; en modo `dry-run` se exige valor de prueba o `defaultValue`.
  - **Contrato Formal OCL:**
    ```ocl
    context AutomationEngine::executeWorkflow(input: ExecuteWorkflowInputDTO)
    pre AllRequiredParamsProvided:
        input.workflow.steps->forAll(s |
            s.valueMode = ValueMode::PARAM implies
                (input.params->includesKey(s.paramKey) or s.defaultValue <> null))
    ```

- **[BR-02] Resolucion en Cascada y Eventos SPA:**
  - **Descripcion:** El motor evalua `selectors` en orden de prioridad (`testid` -> `id` -> `name` -> `aria` -> `css` -> `xpath`). Al ejecutar `fill` o `select`, dispara secuencia de eventos DOM (`focus`, `input`, `change`, `blur`) compatible con React/Vue/Angular.

- **[BR-03] Cancelacion Segura:**
  - **Descripcion:** Ante senal de cancelacion (`AbortSignal`), el motor desconecta el `MutationObserver` activo y detiene el bucle sin ejecutar el siguiente paso.

---

## 5. Efectos Secundarios Locales
- **Mensajeria MV3 (`chrome.tabs` / `chrome.runtime`):** Envio de comandos tipados por paso hacia el content script y recepcion de confirmacion.
- **Bus de Eventos Interno (`internal_domain_events`):** Emision de `Automation.StepProgress` y `Automation.ExecutionFinished` (consumidos por `UF-AUTOMATION-002` o por el puente `automation.html` hacia `127.0.0.1`).

---

## 6. Flujos Alternativos y Excepciones de Dominio
- **[EX-01] `MissingParamValidationError`:** Falta un `paramKey` requerido antes de arrancar.
- **[EX-02] `StepTimeoutError`:** Ningun selector candidato aparecio o fue interactuable dentro de `timeoutMs`.
- **[EX-03] `TargetTabClosedError`:** La pestana web objetivo se cerro durante la ejecucion.

---

## Historial de Revisiones (Ultimos Cambios)

| Version | Fecha | Requerimiento | Resumen del Cambio |
| :--- | :--- | :--- | :--- |
| `v0.2.0` | 2027-01-01 | `REQ-DESK-AUTOMATION-002` | Especificacion del motor de ejecucion DOM y resolucion de parametros. |

> *Nota: Esta tabla mantiene una ventana deslizante de los ultimos 3 cambios. Para el historial completo, consultar [`docs/backlog/changelog.md`](../../backlog/changelog.md).*
