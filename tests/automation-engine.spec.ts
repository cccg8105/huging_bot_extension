import { describe, expect, it, vi } from "vitest";
import { executeDomStep } from "../src/modules/automation/dom-executor";
import {
  WorkflowEngine,
  resolveStepValues,
  type WorkflowTransport,
} from "../src/modules/automation/workflow.engine";
import {
  MissingParamValidationError,
  StepTimeoutError,
  type StepProgressEvent,
  type WorkflowDefinition,
} from "../src/modules/automation/workflow.types";

function makeWorkflow(): WorkflowDefinition {
  return {
    id: "wf-test",
    name: "Flujo de prueba",
    startUrl: "https://example.com",
    schemaVersion: 1,
    updatedAtUtc: "2027-01-01T00:00:00.000Z",
    steps: [
      {
        id: "s1",
        action: "navigate",
        selectors: [],
        valueMode: "fixed",
        fixedValue: "https://example.com/form",
        timeoutMs: 5000,
        delayAfterMs: 0,
      },
      {
        id: "s2",
        action: "fill",
        selectors: [{ strategy: "id", value: "#ruc" }],
        valueMode: "param",
        paramKey: "ruc",
        defaultValue: "20100047218",
        timeoutMs: 5000,
        delayAfterMs: 0,
      },
      {
        id: "s3",
        action: "click",
        selectors: [{ strategy: "id", value: "#submit" }],
        timeoutMs: 5000,
        delayAfterMs: 0,
      },
    ],
  };
}

describe("UC-AUTOMATION-002: WorkflowEngine & DOM Executor", () => {
  it("resolves paramKey with provided value or defaultValue, and fails if missing", () => {
    const wf = makeWorkflow();
    const withDefault = resolveStepValues(wf, {}, "dry-run");
    expect(withDefault.get("s2")).toBe("20100047218");

    const withOverride = resolveStepValues(wf, { ruc: "20999999999" }, "runner-cli");
    expect(withOverride.get("s2")).toBe("20999999999");

    wf.steps[1].defaultValue = undefined;
    expect(() => resolveStepValues(wf, {}, "runner-cli")).toThrow(MissingParamValidationError);
  });

  it("waits for dynamically inserted elements via MutationObserver and dispatches SPA events", async () => {
    document.body.innerHTML = `<div id="app"></div>`;
    const events: string[] = [];

    setTimeout(() => {
      const input = document.createElement("input");
      input.id = "dynamic-input";
      input.addEventListener("input", () => events.push(`input:${input.value}`));
      input.addEventListener("change", () => events.push(`change:${input.value}`));
      document.getElementById("app")!.appendChild(input);
    }, 30);

    await executeDomStep(
      {
        id: "s-fill",
        action: "fill",
        selectors: [{ strategy: "id", value: "#dynamic-input" }],
        timeoutMs: 1000,
        delayAfterMs: 0,
      },
      "hola",
      undefined,
      document,
    );

    expect(events).toEqual(["input:hola", "change:hola"]);
  });

  it("throws StepTimeoutError [EX-02] when element does not appear within timeoutMs", async () => {
    document.body.innerHTML = `<div></div>`;
    await expect(
      executeDomStep(
        {
          id: "s-missing",
          action: "click",
          selectors: [{ strategy: "css", value: "#never-appears" }],
          timeoutMs: 500,
          delayAfterMs: 0,
        },
        undefined,
        undefined,
        document,
      ),
    ).rejects.toThrow(StepTimeoutError);
  });

  it("executes steps sequentially, emits progress events, and supports AbortController", async () => {
    const wf = makeWorkflow();
    const progress: StepProgressEvent[] = [];
    const controller = new AbortController();

    const transport: WorkflowTransport = {
      navigate: vi.fn(async () => {}),
      runDomStep: vi.fn(async (step) => {
        if (step.id === "s2") {
          controller.abort();
        }
      }),
    };

    const engine = new WorkflowEngine();
    const result = await engine.execute(
      { workflow: wf, params: {}, source: "dry-run" },
      transport,
      (e) => progress.push(e),
      controller.signal,
    );

    expect(result.status).toBe("cancelled");
    expect(result.stepsCompleted).toBe(1);
    expect(progress.some((p) => p.stepId === "s1" && p.status === "completed")).toBe(true);
  });
});
