import type { WorkflowTransport } from "./workflow.engine";
import {
  StepTimeoutError,
  type DomStepMessage,
  type DomStepResponse,
  type WorkflowStep,
} from "./workflow.types";

function waitForTabComplete(
  tabId: number,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Ejecucion cancelada.", "AbortError"));
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new StepTimeoutError(`Timeout esperando carga de pestana (${timeoutMs}ms).`));
    }, timeoutMs);

    const onUpdated = (updatedTabId: number, changeInfo: { status?: string }) => {
      if (updatedTabId === tabId && changeInfo.status === "complete" && !settled) {
        settled = true;
        cleanup();
        resolve();
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException("Ejecucion cancelada.", "AbortError"));
    };

    const cleanup = () => {
      clearTimeout(timer);
      browser.tabs.onUpdated.removeListener(onUpdated);
      signal?.removeEventListener("abort", onAbort);
    };

    browser.tabs.onUpdated.addListener(onUpdated);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Crea un WorkflowTransport sobre una pestana real de Chrome mediante browser.tabs. */
export function createBrowserTabTransport(tabId: number): WorkflowTransport {
  return {
    async navigate(url: string, timeoutMs: number, signal?: AbortSignal): Promise<void> {
      const waitPromise = waitForTabComplete(tabId, timeoutMs, signal);
      await browser.tabs.update(tabId, { url });
      await waitPromise;
    },

    async runDomStep(
      step: WorkflowStep,
      resolvedValue: string | undefined,
      signal?: AbortSignal,
    ): Promise<void> {
      if (signal?.aborted) {
        throw new DOMException("Ejecucion cancelada.", "AbortError");
      }
      const message: DomStepMessage = {
        type: "EXECUTE_DOM_STEP",
        step,
        resolvedValue,
      };
      const response = (await browser.tabs.sendMessage(tabId, message)) as
        | DomStepResponse
        | undefined;
      if (!response) {
        throw new Error("El content script no respondio; recarga la pestana objetivo.");
      }
      if (!response.ok) {
        if (response.code === "EX-02") {
          throw new StepTimeoutError(response.message ?? "Timeout en paso DOM.");
        }
        throw new Error(response.message ?? "Error ejecutando paso DOM.");
      }
    },
  };
}
