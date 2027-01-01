import fs from "node:fs";
import path from "node:path";
import { startBridgeServer } from "./bridge-server";
import {
  collectOutputArtifacts,
  launchIsolatedChrome,
  prepareChromeProfile,
  terminateChromeProcess,
} from "./chrome-launcher";
import type { NormalizedRunnerJob, RunnerOutput } from "./types";
import { postWebhookWithRetry } from "./webhook-client";

export function persistJobStatus(jobsBaseDir: string, output: RunnerOutput): void {
  const jobDir = path.join(jobsBaseDir, output.jobId);
  fs.mkdirSync(jobDir, { recursive: true });
  const statusPath = path.join(jobDir, "status.json");
  fs.writeFileSync(statusPath, JSON.stringify(output, null, 2), "utf-8");
}

export function readJobStatus(jobsBaseDir: string, jobId: string): RunnerOutput | null {
  const safeJobId = path.basename(jobId);
  const statusPath = path.join(path.resolve(jobsBaseDir), safeJobId, "status.json");
  if (!fs.existsSync(statusPath)) return null;
  return JSON.parse(fs.readFileSync(statusPath, "utf-8")) as RunnerOutput;
}

/** Ejecuta un job completo levantando bridge 127.0.0.1, Chrome aislado y webhooks. */
export async function executeRunnerJob(job: NormalizedRunnerJob): Promise<RunnerOutput> {
  const startedAtUtc = new Date().toISOString();
  const jobDir = path.join(job.jobsBaseDir, job.jobId);
  const profileDir = path.join(jobDir, "profile");

  prepareChromeProfile(profileDir, job.outputDir);

  if (job.callbackUrl && job.notifyProgress) {
    void postWebhookWithRetry(
      job.callbackUrl,
      {
        event: "job.started",
        jobId: job.jobId,
        module: job.workflow.id,
        startedAtUtc,
      },
      job.callbackAuth,
    );
  }

  let lastProgressSentAt = 0;
  const bridge = await startBridgeServer({
    jobId: job.jobId,
    workflow: job.workflow,
    params: job.params,
    onProgress: (event) => {
      if (!job.callbackUrl || !job.notifyProgress) return;
      const now = Date.now();
      if (now - lastProgressSentAt < 250 && event.status === "running") return;
      lastProgressSentAt = now;
      void postWebhookWithRetry(
        job.callbackUrl,
        { event: "job.progress", ...event },
        job.callbackAuth,
        2,
        150,
      );
    },
  });

  let chromeProc = null;
  let output: RunnerOutput;

  try {
    chromeProc = launchIsolatedChrome({
      profileDir,
      extensionDir: job.extensionDir,
      extensionId: job.extensionId,
      bridgePort: bridge.port,
      bridgeToken: bridge.token,
      headless: job.headless,
    });

    const result = await bridge.waitForCompletion(job.timeoutMs);
    const finishedAtUtc = new Date().toISOString();
    const artifacts = collectOutputArtifacts(job.outputDir);
    const isOk = result.status === "completed";

    output = {
      ok: isOk,
      event: `job.${result.status}`,
      jobId: job.jobId,
      module: job.workflow.id,
      status: result.status,
      startedAtUtc,
      finishedAtUtc,
      summary: {
        totalSteps: result.totalSteps,
        stepsCompleted: result.stepsCompleted,
      },
      artifacts,
      error: result.error
        ? { code: result.error.code, message: result.error.message }
        : null,
    };
  } catch (error) {
    const finishedAtUtc = new Date().toISOString();
    const message = error instanceof Error ? error.message : String(error);
    const isTimeout = message.toLowerCase().includes("timeout");

    output = {
      ok: false,
      event: isTimeout ? "job.timeout" : "job.failed",
      jobId: job.jobId,
      module: job.workflow.id,
      status: isTimeout ? "timeout" : "failed",
      startedAtUtc,
      finishedAtUtc,
      artifacts: collectOutputArtifacts(job.outputDir),
      error: {
        code: isTimeout ? "EX-02" : "RUNNER_ERROR",
        message,
      },
    };
  } finally {
    terminateChromeProcess(chromeProc);
    await bridge.close();
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // Ignorar si Chrome aun libera algun handle
    }
  }

  persistJobStatus(job.jobsBaseDir, output);

  if (job.callbackUrl) {
    await postWebhookWithRetry(job.callbackUrl, output, job.callbackAuth);
  }

  return output;
}

if (process.argv.includes("--worker-stdin")) {
  const chunks: Buffer[] = [];
  process.stdin.on("data", (c: Buffer) => chunks.push(c));
  process.stdin.on("end", async () => {
    try {
      const job = JSON.parse(Buffer.concat(chunks).toString("utf-8")) as NormalizedRunnerJob;
      await executeRunnerJob(job);
      process.exit(0);
    } catch (err) {
      process.stderr.write(`[worker] ${String(err)}\n`);
      process.exit(1);
    }
  });
}
