---
id: UC-AUTOMATION-001
requirement: REQ-DESK-AUTOMATION-001
title: "Gestionar Definiciones de Flujos y Captura de Selectores"
module: "automation"
actor: "Operador Local"
status: Activo
ocl_applied: true
trigger: "Comandos CRUD, captura de selector o importacion/exportacion desde AutomationFacade"
---

# UC-AUTOMATION-001: Gestionar Definiciones de Flujos y Captura de Selectores

## 1. Contexto, Actores y Precondiciones
- **Modulo:** `automation` (`src/modules/automation/`)
- **Actor Principal:** `Operador Local` (vía `UF-AUTOMATION-001`)
- **Disparador (Trigger):** Comando en `AutomationFacade` (`saveWorkflow`, `deleteWorkflow`, `listWorkflows`, `exportWorkflowJson`, `importWorkflowJson`, `captureSelector`).
- **Precondiciones:**
  - El repositorio `wxt/storage` (`local:workflows:v1`) esta disponible.

---

## 2. Diagrama del Proceso de Negocio (Mermaid)
```mermaid
flowchart TD
    Start(["Inicio: Comando en AutomationFacade"]) --> ValidateInput{"Payload y pasos validos?"}
    ValidateInput -- No --> RejectInput["Retornar DomainValidationError [EX-01]"] --> End(["Fin"])
    ValidateInput -- Si --> CheckBR{"Cumple BR-01, BR-02 y BR-03?"}
    CheckBR -- No --> RejectRule["Abortar con Excepcion de Dominio [EX-01]"] --> End
    CheckBR -- Si --> PersistLocal["Persistir en wxt/storage (local:workflows:v1)"]
    PersistLocal --> EmitEvent["Publicar WorkflowSaved en Event Bus interno"]
    EmitEvent --> ReturnDTO(["Fin: Retornar WorkflowDefinition"])
```

---

## 3. Contrato de Entrada y Salida (Agnostico de UI)

### Inputs Requeridos (`SaveWorkflowInputDTO`):
| Campo | Tipo | Obligatorio | Validaciones / Restricciones |
| :--- | :--- | :--- | :--- |
| `id` | String (UUID / slug) | Si | Identificador unico del flujo |
| `name` | String | Si | No vacio, maximo 100 caracteres |
| `startUrl` | String (URL) | Si | URL valida `http://` o `https://` |
| `schemaVersion` | Number | Si | Valor `1` |
| `steps` | `WorkflowStep[]` | Si | Minimo 1 paso; orden secuencial `0..N-1` |

### Estructura de `WorkflowStep`:
| Campo | Tipo | Obligatorio | Descripcion |
| :--- | :--- | :--- | :--- |
| `id` | String | Si | Identificador del paso |
| `action` | Enum | Si | `navigate` \| `click` \| `fill` \| `select` \| `wait` |
| `selectors` | `SelectorCandidate[]` | Condicional | Cascada (`strategy`: `testid` \| `id` \| `name` \| `aria` \| `css` \| `xpath`, `value`: string). Obligatorio en `click`, `fill`, `select` y `wait` por elemento |
| `valueMode` | Enum | Condicional | `fixed` \| `param` (aplica a `fill`, `select`, `navigate`) |
| `fixedValue` | String | Condicional | Obligatorio si `valueMode == 'fixed'` |
| `paramKey` | String | Condicional | Obligatorio si `valueMode == 'param'`, patron `^[a-zA-Z0-9_]+$` |
| `defaultValue` | String | No | Valor opcional para pruebas en vivo |
| `timeoutMs` | Number | Si | Entre `500` y `120000` ms (default `10000`) |
| `delayAfterMs` | Number | No | Entre `0` y `30000` ms (default `0`) |

### Output Esperado (`WorkflowDefinition`):
| Campo | Tipo | Descripcion |
| :--- | :--- | :--- |
| `id` | String | Identificador persistido |
| `updatedAtUtc` | ISO-8601 | Marca de tiempo UTC de ultima actualizacion |
| `paramKeys` | `string[]` | Lista deduplicada de parametros requeridos por comando |

---

## 4. Reglas de Negocio Asociadas

- **[BR-01] Selectores Obligatorios por Accion:**
  - **Descripcion:** Todo paso de interaccion (`click`, `fill`, `select`) y `wait` basado en elemento debe declarar al menos un selector no vacio.
  - **Contrato Formal OCL:**
    ```ocl
    context WorkflowStep
    inv SelectorRequiredForDomActions:
        Set{'click', 'fill', 'select'}->includes(self.action) implies self.selectors->size() >= 1
    ```

- **[BR-02] Integridad de Valor Fijo vs. Parametro:**
  - **Descripcion:** En pasos con entrada de datos, si `valueMode = 'param'` debe existir `paramKey` valido; si `valueMode = 'fixed'` debe existir `fixedValue`.
  - **Contrato Formal OCL:**
    ```ocl
    context WorkflowStep
    inv ValidValueModeConfiguration:
        (self.valueMode = ValueMode::PARAM implies (self.paramKey <> null and self.paramKey.size() > 0))
        and (self.valueMode = ValueMode::FIXED implies self.fixedValue <> null)
    ```

- **[BR-03] Portabilidad JSON Versionada:**
  - **Descripcion:** Toda importacion/exportacion JSON valida `schemaVersion = 1` y la estructura completa de `steps` antes de sobrescribir almacenamiento local.

---

## 5. Efectos Secundarios Locales
- **Almacenamiento Extension (`wxt/storage`):** Lectura/escritura atomica en `local:workflows:v1` (`chrome.storage.local`).
- **Archivos Portables (`local_files`):** Serializacion/deserializacion de archivo `*.workflow.json` para consumo por el Runner CLI.
- **Bus de Eventos Interno (`internal_domain_events`):** Publicacion de `Automation.WorkflowSaved(id, updatedAtUtc)` y `Automation.WorkflowDeleted(id)`.

---

## 6. Flujos Alternativos y Excepciones de Dominio
- **[EX-01] `DomainValidationError`:** Payload invalido, `schemaVersion` incompatible o violacion de `[BR-01]`/`[BR-02]`.
- **[EX-02] `StorageQuotaError`:** Falla de lectura/escritura en `chrome.storage.local`.

---

## Historial de Revisiones (Ultimos Cambios)

| Version | Fecha | Requerimiento | Resumen del Cambio |
| :--- | :--- | :--- | :--- |
| `v0.2.0` | 2027-01-01 | `REQ-DESK-AUTOMATION-001` | Definicion de modelo WorkflowDefinition, reglas OCL y exportacion JSON. |

> *Nota: Esta tabla mantiene una ventana deslizante de los ultimos 3 cambios. Para el historial completo, consultar [`docs/backlog/changelog.md`](../../backlog/changelog.md).*
