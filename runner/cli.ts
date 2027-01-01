import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { RunnerInput, RunnerOutput } from "./types";
import { RunnerValidationError } from "./types";
import { normalizeRunnerInput } from "./validation";
import { executeRunnerJob, persistJobStatus, readJobStatus } from "./worker";

function printJson(payload: RunnerOutput): void {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function getArgValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

async function readRawInput(args: string[]): Promise<string> {
  const inputArg = getArgValue(args, "--input");
  if (inputArg) {
    const trimmed = inputArg.trim();
    if (trimmed.startsWith("{")) {
      return trimmed;
    }
    return fs.readFileSync(path.resolve(trimmed), "utf-8");
  }

  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf-8");
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const statusJobId = getArgValue(args, "--status");

  if (statusJobId) {
    const jobsDir = getArgValue(args, "--jobs-dir") ?? path.join(process.cwd(), ".runner-jobs");
    const status = readJobStatus(jobsDir, statusJobId);
    if (!status) {
      printJson({
        ok: false,
        jobId: statusJobId,
        module: "unknown",
        status: "validation_error",
        error: { code: "NOT_FOUND", message: `No se encontro estado para job ${statusJobId}.` },
      });
      process.exit(1);
    }
    printJson(status);
    process.exit(status.ok ? 0 : 1);
  }

  try {
    const raw = await readRawInput(args);
    if (!raw.trim()) {
      throw new RunnerValidationError("No se recibio JSON de entrada (--input o stdin).");
    }
    const parsed = JSON.parse(raw) as RunnerInput;
    const job = normalizeRunnerInput(parsed);

    if (job.mode === "async") {
      const accepted: RunnerOutput = {
        ok: true,
        jobId: job.jobId,
        module: job.workflow.id,
        status: "accepted",
        error: null,
      };
      persistJobStatus(job.jobsBaseDir, accepted);

      const selfFile = fileURLToPath(import.meta.url);
      const workerScript = path.join(
        path.dirname(selfFile),
        selfFile.endsWith(".ts") ? "worker.ts" : "worker.js",
      );
      const child = spawn(process.execPath, [workerScript, "--worker-stdin"], {
        detached: true,
        stdio: ["pipe", "ignore", "ignore"],
      });
      child.stdin.write(JSON.stringify(job));
      child.stdin.end();
      child.unref();

      printJson(accepted);
      process.exit(0);
    }

    const result = await executeRunnerJob(job);
    printJson(result);
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isValidation =
      error instanceof RunnerValidationError ||
      (error as { code?: string })?.code === "EX-01" ||
      error instanceof SyntaxError;

    printJson({
      ok: false,
      jobId: "unknown",
      module: "unknown",
      status: isValidation ? "validation_error" : "failed",
      error: {
        code: isValidation ? "EX-01" : "RUNNER_ERROR",
        message,
      },
    });
    process.exit(1);
  }
}

void main();
