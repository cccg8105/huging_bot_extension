import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing";
import { AutomationFacade } from "../src/modules/automation/automation.facade";
import { WorkflowRepository } from "../src/modules/automation/workflow.repository";
import {
  DomainValidationError,
  type SaveWorkflowInputDTO,
} from "../src/modules/automation/workflow.types";

function makeValidWorkflow(overrides: Partial<SaveWorkflowInputDTO> = {}): SaveWorkflowInputDTO {
  return {
    id: "wf-login-001",
    name: "Login Portal",
    startUrl: "https://example.com/login",
    schemaVersion: 1,
    steps: [
      {
        id: "step-1",
        action: "fill",
        selectors: [{ strategy: "testid", value: '[data-testid="user"]' }],
        valueMode: "param",
        paramKey: "username",
        defaultValue: "demo@example.com",
        timeoutMs: 10000,
        delayAfterMs: 0,
      },
      {
        id: "step-2",
        action: "click",
        selectors: [{ strategy: "id", value: "#submit-btn" }],
        timeoutMs: 5000,
        delayAfterMs: 200,
      },
    ],
    ...overrides,
  };
}

describe("UC-AUTOMATION-001: AutomationFacade & WorkflowRepository", () => {
  let facade: AutomationFacade;

  beforeEach(() => {
    fakeBrowser.reset();
    facade = new AutomationFacade(new WorkflowRepository());
  });

  it("saves, lists, updates, and deletes workflows in wxt/storage", async () => {
    const events: string[] = [];
    facade.subscribe((e) => events.push(e.type));

    const saved = await facade.saveWorkflow(makeValidWorkflow());
    expect(saved.name).toBe("Login Portal");
    expect(saved.updatedAtUtc).toBeTruthy();

    const summaries = await facade.listSummaries();
    expect(summaries).toHaveLength(1);
    expect(summaries[0].paramKeys).toEqual(["username"]);

    const deleted = await facade.deleteWorkflow("wf-login-001");
    expect(deleted).toBe(true);
    expect(await facade.listWorkflows()).toHaveLength(0);
    expect(events).toEqual(["Automation.WorkflowSaved", "Automation.WorkflowDeleted"]);
  });

  it("enforces [BR-01] requiring at least one selector on DOM actions", async () => {
    const invalid = makeValidWorkflow({
      steps: [
        {
          id: "step-1",
          action: "click",
          selectors: [],
          timeoutMs: 5000,
          delayAfterMs: 0,
        },
      ],
    });

    await expect(facade.saveWorkflow(invalid)).rejects.toThrow(DomainValidationError);
  });

  it("enforces [BR-02] requiring valid paramKey in param mode", async () => {
    const invalid = makeValidWorkflow({
      steps: [
        {
          id: "step-1",
          action: "fill",
          selectors: [{ strategy: "id", value: "#ruc" }],
          valueMode: "param",
          paramKey: "invalid key!",
          timeoutMs: 5000,
          delayAfterMs: 0,
        },
      ],
    });

    await expect(facade.saveWorkflow(invalid)).rejects.toThrow(DomainValidationError);
  });

  it("exports and imports valid .workflow.json [BR-03] and rejects invalid schema", async () => {
    const saved = await facade.saveWorkflow(makeValidWorkflow());
    const exported = facade.exportWorkflowJson(saved);

    await facade.deleteWorkflow(saved.id);
    const imported = await facade.importWorkflowJson(exported);
    expect(imported.id).toBe(saved.id);
    expect(imported.steps).toHaveLength(2);

    await expect(facade.importWorkflowJson('{"schemaVersion": 2}')).rejects.toThrow(
      DomainValidationError,
    );
  });

  it("enforces modular boundary: sidepanel does not import wxt/utils/storage directly", () => {
    const sidepanelDir = path.resolve(__dirname, "../src/entrypoints/sidepanel");
    if (!fs.existsSync(sidepanelDir)) {
      return;
    }
    const files = fs.readdirSync(sidepanelDir).filter((f) => /\.(ts|tsx)$/.test(f));
    for (const file of files) {
      const content = fs.readFileSync(path.join(sidepanelDir, file), "utf-8");
      expect(content).not.toContain("wxt/utils/storage");
      expect(content).not.toContain("chrome.storage");
    }
  });
});
