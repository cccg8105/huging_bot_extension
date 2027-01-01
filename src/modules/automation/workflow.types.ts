export type StepAction = "navigate" | "click" | "fill" | "select" | "wait";

export type SelectorStrategy =
  | "testid"
  | "id"
  | "name"
  | "aria"
  | "css"
  | "xpath";

export interface SelectorCandidate {
  strategy: SelectorStrategy;
  value: string;
}

export type ValueMode = "fixed" | "param";

export interface WorkflowStep {
  id: string;
  action: StepAction;
  selectors: SelectorCandidate[];
  valueMode?: ValueMode;
  fixedValue?: string;
  paramKey?: string;
  defaultValue?: string;
  timeoutMs: number;
  delayAfterMs: number;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  startUrl: string;
  schemaVersion: 1;
  steps: WorkflowStep[];
  updatedAtUtc: string;
}

export interface SaveWorkflowInputDTO {
  id: string;
  name: string;
  startUrl: string;
  schemaVersion: 1;
  steps: WorkflowStep[];
}

export interface WorkflowSummaryDTO {
  id: string;
  name: string;
  startUrl: string;
  stepCount: number;
  paramKeys: string[];
  updatedAtUtc: string;
}

export type PickerMessage =
  | { type: "START_ELEMENT_PICKER" }
  | { type: "STOP_ELEMENT_PICKER" }
  | { type: "ELEMENT_PICKED"; selectors: SelectorCandidate[]; tagName: string }
  | { type: "ELEMENT_PICKER_CANCELLED" };

export type ExecutionSource = "dry-run" | "runner-cli";

export type StepProgressStatus = "pending" | "running" | "completed" | "error";

export interface StepProgressEvent {
  stepIndex: number;
  stepId: string;
  status: StepProgressStatus;
  message?: string;
}

export interface ExecuteWorkflowInputDTO {
  workflow: WorkflowDefinition;
  params: Record<string, string>;
  source: ExecutionSource;
  tabId?: number;
}

export interface ExecutionErrorDTO {
  code: string;
  message: string;
  stepIndex?: number;
}

export interface ExecutionResultDTO {
  status: "completed" | "failed" | "timeout" | "validation_error" | "cancelled";
  stepsCompleted: number;
  totalSteps: number;
  failedStepIndex: number | null;
  error: ExecutionErrorDTO | null;
}

export interface DomStepMessage {
  type: "EXECUTE_DOM_STEP";
  step: WorkflowStep;
  resolvedValue?: string;
}

export interface DomStepResponse {
  ok: boolean;
  code?: string;
  message?: string;
}

export class DomainValidationError extends Error {
  readonly code = "EX-01";
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "DomainValidationError";
    this.field = field;
  }
}

export class MissingParamValidationError extends Error {
  readonly code = "EX-01";
  readonly paramKey: string;

  constructor(paramKey: string) {
    super(`Falta el parametro requerido "${paramKey}".`);
    this.name = "MissingParamValidationError";
    this.paramKey = paramKey;
  }
}

export class StepTimeoutError extends Error {
  readonly code = "EX-02";

  constructor(message: string) {
    super(message);
    this.name = "StepTimeoutError";
  }
}

export class StorageQuotaError extends Error {
  readonly code = "EX-02";

  constructor(message: string) {
    super(message);
    this.name = "StorageQuotaError";
  }
}
