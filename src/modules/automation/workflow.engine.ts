import {
  MissingParamValidationError,
  StepTimeoutError,
  type ExecuteWorkflowInputDTO,
  type ExecutionResultDTO,
  type ExecutionSource,
  type StepProgressEvent,
  type WorkflowDefinition,
  type WorkflowStep,
} from "./workflow.types";

export interface WorkflowTransport {
  navigate(url: string, timeoutMs: number, signal?: AbortSignal): Promise<void>;
  runDomStep(
    step: WorkflowStep,
    resolvedValue: string | undefined,
    signal?: AbortSignal,
  ): Promise<void>;
}

/** Resuelve los valores fijos o parametrizados de cada paso [BR-01]. */
export function resolveStepValues(
  workflow: WorkflowDefinition,
  params: Record<string, string>,
  source: ExecutionSource,
): Map<string, string | undefined> {
  const resolved = new Map<string, string | undefined>();
  for (const step of workflow.steps) {
    if (step.action !== "fill" && step.action !== "select" && step.action !== "navigate") {
      resolved.set(step.id, undefined);
      continue;
    }
    if (step.valueMode === "param") {
      const key = step.paramKey ?? "";
      const hasProvided = Object.prototype.hasOwnProperty.call(params, key) && params[key] !== "";
      if (hasProvided) {
        resolved.set(step.id, params[key]);
      } else if (step.defaultValue !== undefined && step.defaultValue !== "") {
        resolved.set(step.id, step.defaultValue);
      } else if (source === "runner-cli" || !hasProvided) {
        throw new MissingParamValidationError(key);
      }
    } else {
      resolved.set(step.id, step.fixedValue ?? "");
    }
  }
  return resolved;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Ejecucion cancelada.", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Ejecucion cancelada.", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export class WorkflowEngine {
  async execute(
    input: ExecuteWorkflowInputDTO,
    transport: WorkflowTransport,
    onProgress?: (event: StepProgressEvent) => void,
    signal?: AbortSignal,
  ): Promise<ExecutionResultDTO> {
    const totalSteps = input.workflow.steps.length;

    let resolvedValues: Map<string, string | undefined>;
    try {
      resolvedValues = resolveStepValues(input.workflow, input.params, input.source);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        status: "validation_error",
        stepsCompleted: 0,
        totalSteps,
        failedStepIndex: null,
        error: { code: "EX-01", message },
      };
    }

    input.workflow.steps.forEach((step, idx) => {
      onProgress?.({ stepIndex: idx, stepId: step.id, status: "pending" });
    });

    let stepsCompleted = 0;

    for (let i = 0; i < totalSteps; i++) {
      if (signal?.aborted) {
        return {
          status: "cancelled",
          stepsCompleted,
          totalSteps,
          failedStepIndex: i,
          error: { code: "CANCELLED", message: "Ejecucion cancelada por el usuario.", stepIndex: i },
        };
      }

      const step = input.workflow.steps[i];
      onProgress?.({ stepIndex: i, stepId: step.id, status: "running" });

      try {
        const val = resolvedValues.get(step.id);
        if (step.action === "navigate") {
          await transport.navigate(val ?? input.workflow.startUrl, step.timeoutMs, signal);
        } else {
          await transport.runDomStep(step, val, signal);
        }
        if (signal?.aborted) {
          throw new DOMException("Ejecucion cancelada.", "AbortError");
        }
        await sleepWithAbort(step.delayAfterMs, signal);
        stepsCompleted += 1;
        onProgress?.({ stepIndex: i, stepId: step.id, status: "completed" });
      } catch (error) {
        if ((error as Error)?.name === "AbortError" || signal?.aborted) {
          onProgress?.({
            stepIndex: i,
            stepId: step.id,
            status: "error",
            message: "Cancelado",
          });
          return {
            status: "cancelled",
            stepsCompleted,
            totalSteps,
            failedStepIndex: i,
            error: { code: "CANCELLED", message: "Ejecucion cancelada.", stepIndex: i },
          };
        }

        const isTimeout = error instanceof StepTimeoutError || (error as { code?: string })?.code === "EX-02";
        const message = error instanceof Error ? error.message : String(error);
        onProgress?.({ stepIndex: i, stepId: step.id, status: "error", message });

        return {
          status: isTimeout ? "timeout" : "failed",
          stepsCompleted,
          totalSteps,
          failedStepIndex: i,
          error: {
            code: isTimeout ? "EX-02" : "EXEC_ERROR",
            message,
            stepIndex: i,
          },
        };
      }
    }

    return {
      status: "completed",
      stepsCompleted,
      totalSteps,
      failedStepIndex: null,
      error: null,
    };
  }
}
