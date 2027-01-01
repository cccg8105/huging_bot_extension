import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { startBridgeServer } from "../runner/bridge-server";
import {
  collectOutputArtifacts,
  prepareChromeProfile,
} from "../runner/chrome-launcher";
import { RunnerValidationError } from "../runner/types";
import { normalizeRunnerInput } from "../runner/validation";
import { postWebhookWithRetry } from "../runner/webhook-client";
import type { WorkflowDefinition } from "../src/modules/automation/workflow.types";

function makeSampleWorkflow(): WorkflowDefinition {
  return {
    id: "wf-cli-001",
    name: "CLI Test",
    startUrl: "https://example.com",
    schemaVersion: 1,
    updatedAtUtc: "2027-01-01T00:00:00.000Z",
    steps: [
      {
        id: "s1",
        action: "click",
        selectors: [{ strategy: "id", value: "#btn" }],
        timeoutMs: 5000,
        delayAfterMs: 0,
      },
    ],
  };
}

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("UC-RUNNER-001: Runner CLI Bridge, Validation, Profile & Webhooks", () => {
  it("validates RunnerInput and requires callbackUrl in async mode", () => {
    const wf = makeSampleWorkflow();
    expect(() =>
      normalizeRunnerInput({
        workflow: wf,
        mode: "async",
      }),
    ).toThrow(RunnerValidationError);

    const normalized = normalizeRunnerInput({
      jobId: "job-123",
      workflow: wf,
      mode: "async",
      callbackUrl: "https://webhook.example.com/hook",
      params: { ruc: "20100047218" },
    });
    expect(normalized.jobId).toBe("job-123");
    expect(normalized.mode).toBe("async");
    expect(path.isAbsolute(normalized.outputDir)).toBe(true);
  });

  it("serves /job, /event, /complete on 127.0.0.1 and rejects unauthorized requests", async () => {
    const wf = makeSampleWorkflow();
    const events: string[] = [];
    const bridge = await startBridgeServer({
      jobId: "job-bridge",
      workflow: wf,
      params: { ruc: "123" },
      onProgress: (e) => events.push(e.status),
    });

    try {
      const base = `http://127.0.0.1:${bridge.port}`;
      const unauth = await fetch(`${base}/job`);
      expect(unauth.status).toBe(401);

      const jobRes = await fetch(`${base}/job`, {
        headers: { Authorization: `Bearer ${bridge.token}` },
      });
      expect(jobRes.status).toBe(200);
      const jobJson = (await jobRes.json()) as { jobId: string; params: Record<string, string> };
      expect(jobJson.jobId).toBe("job-bridge");
      expect(jobJson.params.ruc).toBe("123");

      await fetch(`${base}/event`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${bridge.token}`,
        },
        body: JSON.stringify({ jobId: "job-bridge", stepIndex: 0, stepId: "s1", status: "running" }),
      });

      const completionPromise = bridge.waitForCompletion(5000);
      await fetch(`${base}/complete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${bridge.token}`,
        },
        body: JSON.stringify({
          jobId: "job-bridge",
          result: {
            status: "completed",
            stepsCompleted: 1,
            totalSteps: 1,
            failedStepIndex: null,
            error: null,
          },
        }),
      });

      const result = await completionPromise;
      expect(result.status).toBe("completed");
      expect(events).toEqual(["running"]);
    } finally {
      await bridge.close();
    }
  });

  it("prepares Default/Preferences with outputDir and ignores .crdownload artifacts", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "runner-test-"));
    tempDirs.push(tmp);
    const profileDir = path.join(tmp, "profile");
    const outputDir = path.join(tmp, "outputs");

    prepareChromeProfile(profileDir, outputDir);
    const prefs = JSON.parse(
      fs.readFileSync(path.join(profileDir, "Default", "Preferences"), "utf-8"),
    ) as { download: { default_directory: string; prompt_for_download: boolean } };

    expect(prefs.download.default_directory).toBe(outputDir);
    expect(prefs.download.prompt_for_download).toBe(false);

    fs.writeFileSync(path.join(outputDir, "report.xlsx"), "ok");
    fs.writeFileSync(path.join(outputDir, "partial.xlsx.crdownload"), "tmp");
    const artifacts = collectOutputArtifacts(outputDir);
    expect(artifacts).toHaveLength(1);
    expect(artifacts[0].filename).toBe("report.xlsx");
  });

  it("retries webhook delivery on 500 and sends Authorization header", async () => {
    let attempts = 0;
    let receivedAuth = "";

    const server = http.createServer((req, res) => {
      attempts += 1;
      receivedAuth = req.headers.authorization ?? "";
      if (attempts === 1) {
        res.writeHead(500);
        res.end("retry");
        return;
      }
      res.writeHead(200);
      res.end("ok");
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address() as { port: number };

    try {
      const ok = await postWebhookWithRetry(
        `http://127.0.0.1:${addr.port}/hook`,
        { status: "completed" },
        { type: "bearer", token: "secret-123" },
        3,
        10,
      );
      expect(ok).toBe(true);
      expect(attempts).toBe(2);
      expect(receivedAuth).toBe("Bearer secret-123");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
