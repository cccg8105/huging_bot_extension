import fs from "node:fs";
import path from "node:path";
import type { WorkflowDefinition } from "../src/modules/automation/workflow.types";
import { validateWorkflowInput } from "../src/modules/automation/workflow.validation";
import {
  RunnerValidationError,
  type NormalizedRunnerJob,
  type RunnerInput,
} from "./types";

// ID deterministico derivado de manifest.key en wxt.config.ts
export const DEFAULT_EXTENSION_ID = "dhlikglekgolhhldnbmaceemonhiplml";

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function loadWorkflowFromInput(input: RunnerInput): WorkflowDefinition {
  if (input.workflow) {
    validateWorkflowInput(input.workflow);
    return input.workflow;
  }
  if (input.workflowPath) {
    const resolvedPath = path.resolve(input.workflowPath);
    if (!fs.existsSync(resolvedPath)) {
      throw new RunnerValidationError(`No existe el archivo workflowPath: ${resolvedPath}`);
    }
    const raw = fs.readFileSync(resolvedPath, "utf-8");
    let parsed: WorkflowDefinition;
    try {
      parsed = JSON.parse(raw) as WorkflowDefinition;
    } catch {
      throw new RunnerValidationError("El archivo workflowPath no contiene JSON valido.");
    }
    validateWorkflowInput(parsed);
    return parsed;
  }
  throw new RunnerValidationError("Debe proporcionar 'workflow' o 'workflowPath'.");
}

/** Valida, normaliza y canoniza rutas de entrada del Runner CLI [BR-02]. */
export function normalizeRunnerInput(input: RunnerInput): NormalizedRunnerJob {
  if (!input || typeof input !== "object") {
    throw new RunnerValidationError("El payload de entrada debe ser un objeto JSON.");
  }

  const mode = input.mode ?? "sync";
  if (mode !== "sync" && mode !== "async") {
    throw new RunnerValidationError("El campo 'mode' debe ser 'sync' o 'async'.");
  }

  if (mode === "async" && (!input.callbackUrl || !isValidHttpUrl(input.callbackUrl))) {
    throw new RunnerValidationError(
      "El modo 'async' requiere un 'callbackUrl' http:// o https:// valido.",
    );
  }
  if (input.callbackUrl && !isValidHttpUrl(input.callbackUrl)) {
    throw new RunnerValidationError("El campo 'callbackUrl' no es una URL valida.");
  }

  const timeoutMs = input.timeoutMs ?? 300000;
  if (!Number.isFinite(timeoutMs) || timeoutMs < 5000 || timeoutMs > 1800000) {
    throw new RunnerValidationError("El campo 'timeoutMs' debe estar entre 5000 y 1800000 ms.");
  }

  const workflow = loadWorkflowFromInput(input);
  const jobId =
    input.jobId?.trim() ||
    `job_${new Date().toISOString().replace(/[:.]/g, "-")}_${Math.random().toString(36).slice(2, 7)}`;

  const jobsBaseDir = path.resolve(input.jobsBaseDir ?? path.join(process.cwd(), ".runner-jobs"));
  const outputDir = path.resolve(input.outputDir ?? path.join(jobsBaseDir, jobId, "outputs"));
  const extensionDir = path.resolve(
    input.extensionDir ?? path.join(process.cwd(), ".output", "chrome-mv3"),
  );

  return {
    jobId,
    workflow,
    params: input.params ?? {},
    mode,
    timeoutMs,
    headless: input.headless ?? false,
    outputDir,
    callbackUrl: input.callbackUrl,
    callbackAuth: input.callbackAuth,
    notifyProgress: input.notifyProgress ?? false,
    extensionDir,
    extensionId: input.extensionId?.trim() || DEFAULT_EXTENSION_ID,
    jobsBaseDir,
  };
}
