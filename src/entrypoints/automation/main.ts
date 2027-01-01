import { automationFacade } from "../../modules/automation/automation.facade";
import { createBrowserTabTransport } from "../../modules/automation/tab-transport";
import type { WorkflowDefinition } from "../../modules/automation/workflow.types";

interface RunnerJobPayload {
  jobId: string;
  workflow: WorkflowDefinition;
  params: Record<string, string>;
}

function parseBridgeHash(): { port: string; token: string } | null {
  const raw = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(raw);
  const port = params.get("port");
  const token = params.get("token");
  if (!port || !token) return null;
  return { port, token };
}

async function postToRunner(
  baseUrl: string,
  token: string,
  endpoint: string,
  body: unknown,
): Promise<void> {
  await fetch(`${baseUrl}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

async function runBridge(): Promise<void> {
  const statusEl = document.getElementById("status");
  const cfg = parseBridgeHash();
  if (!cfg) {
    if (statusEl) statusEl.textContent = "Parametros #port y #token ausentes.";
    return;
  }

  const baseUrl = `http://127.0.0.1:${cfg.port}`;
  try {
    const res = await fetch(`${baseUrl}/job`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} al obtener el job.`);
    }
    const payload = (await res.json()) as RunnerJobPayload;
    if (statusEl) statusEl.textContent = `Ejecutando job ${payload.jobId}...`;

    const tab = await browser.tabs.create({ url: payload.workflow.startUrl, active: true });
    if (!tab.id) {
      throw new Error("No se pudo abrir la pestana de trabajo.");
    }

    const transport = createBrowserTabTransport(tab.id);
    const result = await automationFacade.executeWorkflow(
      {
        workflow: payload.workflow,
        params: payload.params ?? {},
        source: "runner-cli",
        tabId: tab.id,
      },
      transport,
      (event) => {
        void postToRunner(baseUrl, cfg.token, "/event", {
          jobId: payload.jobId,
          ...event,
        });
      },
    );

    await postToRunner(baseUrl, cfg.token, "/complete", {
      jobId: payload.jobId,
      result,
    });
    if (statusEl) statusEl.textContent = `Job ${payload.jobId} finalizado: ${result.status}`;
  } catch (error) {
    await postToRunner(baseUrl, cfg.token, "/complete", {
      jobId: "unknown",
      result: {
        status: "failed",
        stepsCompleted: 0,
        totalSteps: 0,
        failedStepIndex: null,
        error: {
          code: "BRIDGE_ERROR",
          message: error instanceof Error ? error.message : String(error),
        },
      },
    }).catch(() => {});
    if (statusEl) statusEl.textContent = `Error en bridge: ${String(error)}`;
  }
}

void runBridge();
