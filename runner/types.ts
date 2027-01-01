import type {
  ExecutionResultDTO,
  StepProgressEvent,
  WorkflowDefinition,
} from "../src/modules/automation/workflow.types";

export type RunnerMode = "sync" | "async";

export interface CallbackAuthConfig {
  type: "bearer" | "header";
  token?: string;
  headerName?: string;
  headerValue?: string;
}

export interface RunnerInput {
  jobId?: string;
  workflow?: WorkflowDefinition;
  workflowPath?: string;
  params?: Record<string, string>;
  mode?: RunnerMode;
  timeoutMs?: number;
  headless?: boolean;
  outputDir?: string;
  callbackUrl?: string;
  callbackAuth?: CallbackAuthConfig;
  notifyProgress?: boolean;
  extensionDir?: string;
  extensionId?: string;
  jobsBaseDir?: string;
}

export interface NormalizedRunnerJob {
  jobId: string;
  workflow: WorkflowDefinition;
  params: Record<string, string>;
  mode: RunnerMode;
  timeoutMs: number;
  headless: boolean;
  outputDir: string;
  callbackUrl?: string;
  callbackAuth?: CallbackAuthConfig;
  notifyProgress: boolean;
  extensionDir: string;
  extensionId: string;
  jobsBaseDir: string;
}

export interface ArtifactInfo {
  filename: string;
  path: string;
  sizeBytes: number;
}

export type RunnerTerminalStatus =
  | "accepted"
  | "completed"
  | "completed_with_errors"
  | "blocked_challenge"
  | "timeout"
  | "validation_error"
  | "failed"
  | "cancelled";

export interface RunnerOutput {
  ok: boolean;
  event?: string;
  jobId: string;
  module: string;
  status: RunnerTerminalStatus;
  startedAtUtc?: string;
  finishedAtUtc?: string;
  summary?: {
    totalSteps: number;
    stepsCompleted: number;
  };
  artifacts?: ArtifactInfo[];
  error: { code: string; message: string } | null;
}

export interface BridgeProgressPayload extends StepProgressEvent {
  jobId: string;
}

export interface BridgeCompletePayload {
  jobId: string;
  result: ExecutionResultDTO;
}

export class RunnerValidationError extends Error {
  readonly code = "EX-01";

  constructor(message: string) {
    super(message);
    this.name = "RunnerValidationError";
  }
}
