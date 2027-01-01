import { WorkflowEngine, type WorkflowTransport } from "./workflow.engine";
import { WorkflowRepository } from "./workflow.repository";
import type {
  ExecuteWorkflowInputDTO,
  ExecutionResultDTO,
  SaveWorkflowInputDTO,
  StepProgressEvent,
  WorkflowDefinition,
  WorkflowSummaryDTO,
} from "./workflow.types";
import { extractParamKeys } from "./workflow.validation";

export type AutomationDomainEvent =
  | { type: "Automation.WorkflowSaved"; id: string; updatedAtUtc: string }
  | { type: "Automation.WorkflowDeleted"; id: string }
  | { type: "Automation.ExecutionFinished"; workflowId: string; status: ExecutionResultDTO["status"] };

type EventListener = (event: AutomationDomainEvent) => void;

export class AutomationFacade {
  private readonly repository: WorkflowRepository;
  private readonly engine: WorkflowEngine;
  private readonly listeners = new Set<EventListener>();

  constructor(repository = new WorkflowRepository(), engine = new WorkflowEngine()) {
    this.repository = repository;
    this.engine = engine;
  }

  subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private publish(event: AutomationDomainEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Aislamiento por suscriptor segun modular-architecture.md
      }
    }
  }

  async listWorkflows(): Promise<WorkflowDefinition[]> {
    return this.repository.list();
  }

  async listSummaries(): Promise<WorkflowSummaryDTO[]> {
    const items = await this.repository.list();
    return items.map((w) => ({
      id: w.id,
      name: w.name,
      startUrl: w.startUrl,
      stepCount: w.steps.length,
      paramKeys: extractParamKeys(w),
      updatedAtUtc: w.updatedAtUtc,
    }));
  }

  async getWorkflow(id: string): Promise<WorkflowDefinition | null> {
    return this.repository.getById(id);
  }

  async saveWorkflow(input: SaveWorkflowInputDTO): Promise<WorkflowDefinition> {
    const saved = await this.repository.save(input);
    this.publish({
      type: "Automation.WorkflowSaved",
      id: saved.id,
      updatedAtUtc: saved.updatedAtUtc,
    });
    return saved;
  }

  async deleteWorkflow(id: string): Promise<boolean> {
    const deleted = await this.repository.delete(id);
    if (deleted) {
      this.publish({ type: "Automation.WorkflowDeleted", id });
    }
    return deleted;
  }

  exportWorkflowJson(workflow: WorkflowDefinition): string {
    return this.repository.exportJson(workflow);
  }

  async importWorkflowJson(rawJson: string): Promise<WorkflowDefinition> {
    const parsed = this.repository.parseImportJson(rawJson);
    return this.saveWorkflow(parsed);
  }

  async executeWorkflow(
    input: ExecuteWorkflowInputDTO,
    transport: WorkflowTransport,
    onProgress?: (event: StepProgressEvent) => void,
    signal?: AbortSignal,
  ): Promise<ExecutionResultDTO> {
    const result = await this.engine.execute(input, transport, onProgress, signal);
    this.publish({
      type: "Automation.ExecutionFinished",
      workflowId: input.workflow.id,
      status: result.status,
    });
    return result;
  }
}

export const automationFacade = new AutomationFacade();
