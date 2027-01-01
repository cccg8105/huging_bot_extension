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

export class DomainValidationError extends Error {
  readonly code = "EX-01";
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "DomainValidationError";
    this.field = field;
  }
}

export class StorageQuotaError extends Error {
  readonly code = "EX-02";

  constructor(message: string) {
    super(message);
    this.name = "StorageQuotaError";
  }
}
