import { storage } from "wxt/utils/storage";
import {
  DomainValidationError,
  StorageQuotaError,
  type SaveWorkflowInputDTO,
  type WorkflowDefinition,
} from "./workflow.types";
import { validateWorkflowInput } from "./workflow.validation";

const workflowsStorage = storage.defineItem<WorkflowDefinition[]>("local:workflows:v1", {
  fallback: [],
});

export class WorkflowRepository {
  async list(): Promise<WorkflowDefinition[]> {
    try {
      const items = await workflowsStorage.getValue();
      return Array.isArray(items) ? items : [];
    } catch (error) {
      throw new StorageQuotaError(
        `No se pudieron leer los flujos locales: ${String(error)}`,
      );
    }
  }

  async getById(id: string): Promise<WorkflowDefinition | null> {
    const items = await this.list();
    return items.find((w) => w.id === id) ?? null;
  }

  async save(input: SaveWorkflowInputDTO): Promise<WorkflowDefinition> {
    validateWorkflowInput(input);
    const items = await this.list();
    const record: WorkflowDefinition = {
      ...input,
      name: input.name.trim(),
      startUrl: input.startUrl.trim(),
      updatedAtUtc: new Date().toISOString(),
    };

    const existingIndex = items.findIndex((w) => w.id === record.id);
    const next = [...items];
    if (existingIndex >= 0) {
      next[existingIndex] = record;
    } else {
      next.push(record);
    }

    try {
      await workflowsStorage.setValue(next);
      return record;
    } catch (error) {
      throw new StorageQuotaError(
        `Error al persistir el flujo en chrome.storage.local: ${String(error)}`,
      );
    }
  }

  async delete(id: string): Promise<boolean> {
    const items = await this.list();
    const next = items.filter((w) => w.id !== id);
    if (next.length === items.length) {
      return false;
    }
    try {
      await workflowsStorage.setValue(next);
      return true;
    } catch (error) {
      throw new StorageQuotaError(
        `Error al eliminar el flujo local: ${String(error)}`,
      );
    }
  }

  exportJson(workflow: WorkflowDefinition): string {
    validateWorkflowInput(workflow);
    return JSON.stringify(workflow, null, 2);
  }

  parseImportJson(rawJson: string): SaveWorkflowInputDTO {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new DomainValidationError("El archivo JSON no tiene un formato valido.");
    }
    const candidate = parsed as SaveWorkflowInputDTO;
    validateWorkflowInput(candidate);
    return {
      id: candidate.id,
      name: candidate.name,
      startUrl: candidate.startUrl,
      schemaVersion: 1,
      steps: candidate.steps,
    };
  }
}
