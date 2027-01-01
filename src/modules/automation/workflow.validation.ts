import {
  DomainValidationError,
  type SaveWorkflowInputDTO,
  type StepAction,
  type WorkflowDefinition,
  type WorkflowStep,
} from "./workflow.types";

const VALID_ACTIONS = new Set<StepAction>([
  "navigate",
  "click",
  "fill",
  "select",
  "wait",
]);

const DOM_SELECTOR_ACTIONS = new Set<StepAction>(["click", "fill", "select"]);
const VALUE_ACTIONS = new Set<StepAction>(["fill", "select", "navigate"]);
const PARAM_KEY_PATTERN = /^[a-zA-Z0-9_]+$/;

function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function validateStep(step: WorkflowStep, index: number): void {
  const prefix = `steps[${index}]`;
  if (!step || typeof step !== "object") {
    throw new DomainValidationError(`El paso ${index + 1} es invalido.`, prefix);
  }
  if (!step.id?.trim()) {
    throw new DomainValidationError(`El paso ${index + 1} requiere un id.`, `${prefix}.id`);
  }
  if (!VALID_ACTIONS.has(step.action)) {
    throw new DomainValidationError(`Accion no soportada en paso ${index + 1}.`, `${prefix}.action`);
  }

  const nonEmptySelectors = (step.selectors ?? []).filter(
    (s) => s && typeof s.value === "string" && s.value.trim().length > 0,
  );

  // [BR-01] Selectores obligatorios para acciones sobre el DOM
  if (DOM_SELECTOR_ACTIONS.has(step.action) && nonEmptySelectors.length === 0) {
    throw new DomainValidationError(
      `El paso ${index + 1} (${step.action}) requiere al menos un selector valido.`,
      `${prefix}.selectors`,
    );
  }

  // [BR-02] Integridad de valor fijo vs parametro
  if (VALUE_ACTIONS.has(step.action)) {
    const mode = step.valueMode ?? "fixed";
    if (mode === "param") {
      if (!step.paramKey || !PARAM_KEY_PATTERN.test(step.paramKey)) {
        throw new DomainValidationError(
          `El paso ${index + 1} requiere un paramKey alfanumerico valido.`,
          `${prefix}.paramKey`,
        );
      }
    } else if (step.fixedValue === undefined) {
      throw new DomainValidationError(
        `El paso ${index + 1} en modo fijo requiere definir fixedValue.`,
        `${prefix}.fixedValue`,
      );
    }
  }

  if (!Number.isFinite(step.timeoutMs) || step.timeoutMs < 500 || step.timeoutMs > 120000) {
    throw new DomainValidationError(
      `El timeoutMs del paso ${index + 1} debe estar entre 500 y 120000 ms.`,
      `${prefix}.timeoutMs`,
    );
  }

  const delay = step.delayAfterMs ?? 0;
  if (!Number.isFinite(delay) || delay < 0 || delay > 30000) {
    throw new DomainValidationError(
      `El delayAfterMs del paso ${index + 1} debe estar entre 0 y 30000 ms.`,
      `${prefix}.delayAfterMs`,
    );
  }
}

/** Valida invariantes de entrada y reglas de negocio [BR-01..03] para un flujo. */
export function validateWorkflowInput(input: SaveWorkflowInputDTO): void {
  if (!input || typeof input !== "object") {
    throw new DomainValidationError("La definicion del flujo es requerida.");
  }
  if (!input.id?.trim()) {
    throw new DomainValidationError("El id del flujo es obligatorio.", "id");
  }
  const trimmedName = input.name?.trim() ?? "";
  if (!trimmedName || trimmedName.length > 100) {
    throw new DomainValidationError(
      "El nombre del flujo debe tener entre 1 y 100 caracteres.",
      "name",
    );
  }
  if (!isValidHttpUrl(input.startUrl)) {
    throw new DomainValidationError(
      "La URL inicial debe ser un enlace http:// o https:// valido.",
      "startUrl",
    );
  }
  if (input.schemaVersion !== 1) {
    throw new DomainValidationError(
      "schemaVersion incompatible; se requiere version 1.",
      "schemaVersion",
    );
  }
  if (!Array.isArray(input.steps) || input.steps.length === 0) {
    throw new DomainValidationError(
      "El flujo debe contener al menos un paso.",
      "steps",
    );
  }
  input.steps.forEach((step, idx) => validateStep(step, idx));
}

/** Extrae la lista deduplicada de paramKeys requeridos por el flujo. */
export function extractParamKeys(workflow: Pick<WorkflowDefinition, "steps">): string[] {
  const keys = new Set<string>();
  for (const step of workflow.steps) {
    if (step.valueMode === "param" && step.paramKey) {
      keys.add(step.paramKey);
    }
  }
  return Array.from(keys);
}
