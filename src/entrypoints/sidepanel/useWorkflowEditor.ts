import { useCallback, useEffect, useRef, useState } from "react";
import { automationFacade } from "../../modules/automation/automation.facade";
import type {
  PickerMessage,
  SaveWorkflowInputDTO,
  SelectorCandidate,
  StepAction,
  WorkflowDefinition,
  WorkflowStep,
} from "../../modules/automation/workflow.types";

export type EditorUIState =
  | "Empty"
  | "Idle"
  | "PickingElement"
  | "Dirty"
  | "Submitting"
  | "DirtyError"
  | "ConfirmingClose";

function createBlankStep(): WorkflowStep {
  return {
    id: crypto.randomUUID(),
    action: "click",
    selectors: [],
    timeoutMs: 10000,
    delayAfterMs: 0,
  };
}

function createBlankDraft(): SaveWorkflowInputDTO {
  return {
    id: crypto.randomUUID(),
    name: "",
    startUrl: "https://",
    schemaVersion: 1,
    steps: [createBlankStep()],
  };
}

export function useWorkflowEditor() {
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [uiState, setUiState] = useState<EditorUIState>("Empty");
  const [draft, setDraft] = useState<SaveWorkflowInputDTO>(createBlankDraft);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pickingStepId, setPickingStepId] = useState<string | null>(null);
  const [pendingSelectId, setPendingSelectId] = useState<string | null>(null);

  const pickerTriggerRef = useRef<HTMLButtonElement | null>(null);

  const reloadWorkflows = useCallback(async (selectId?: string) => {
    const list = await automationFacade.listWorkflows();
    setWorkflows(list);
    if (list.length === 0 && !selectId) {
      setUiState("Empty");
      setDraft(createBlankDraft());
      return;
    }
    const target = (selectId ? list.find((w) => w.id === selectId) : list[0]) ?? list[0];
    if (target) {
      setDraft({
        id: target.id,
        name: target.name,
        startUrl: target.startUrl,
        schemaVersion: 1,
        steps: target.steps,
      });
      setUiState("Idle");
    }
  }, []);

  useEffect(() => {
    void reloadWorkflows();
  }, [reloadWorkflows]);

  useEffect(() => {
    const handler = (message: PickerMessage) => {
      if (message?.type === "ELEMENT_PICKED" && pickingStepId) {
        setDraft((prev) => ({
          ...prev,
          steps: prev.steps.map((s) =>
            s.id === pickingStepId ? { ...s, selectors: message.selectors } : s,
          ),
        }));
        setPickingStepId(null);
        setUiState("Dirty");
        setStatusMessage(`Selector capturado (${message.tagName}).`);
        pickerTriggerRef.current?.focus();
      } else if (message?.type === "ELEMENT_PICKER_CANCELLED") {
        setPickingStepId(null);
        setUiState("Dirty");
        pickerTriggerRef.current?.focus();
      }
    };

    browser.runtime?.onMessage?.addListener(handler);
    return () => {
      browser.runtime?.onMessage?.removeListener(handler);
    };
  }, [pickingStepId]);

  const updateDraft = useCallback((updater: (prev: SaveWorkflowInputDTO) => SaveWorkflowInputDTO) => {
    setDraft((prev) => updater(prev));
    setErrorMessage(null);
    setStatusMessage(null);
    setUiState("Dirty");
  }, []);

  const startNewWorkflow = useCallback(() => {
    if (uiState === "Dirty" || uiState === "DirtyError") {
      setPendingSelectId("__NEW__");
      setUiState("ConfirmingClose");
      return;
    }
    setDraft(createBlankDraft());
    setErrorMessage(null);
    setStatusMessage(null);
    setUiState("Dirty");
  }, [uiState]);

  const selectWorkflow = useCallback(
    (id: string) => {
      if (id === draft.id) return;
      if (uiState === "Dirty" || uiState === "DirtyError") {
        setPendingSelectId(id);
        setUiState("ConfirmingClose");
        return;
      }
      const found = workflows.find((w) => w.id === id);
      if (found) {
        setDraft({
          id: found.id,
          name: found.name,
          startUrl: found.startUrl,
          schemaVersion: 1,
          steps: found.steps,
        });
        setErrorMessage(null);
        setStatusMessage(null);
        setUiState("Idle");
      }
    },
    [draft.id, uiState, workflows],
  );

  const save = useCallback(async (): Promise<boolean> => {
    if (uiState === "Submitting") return false;
    setUiState("Submitting");
    setErrorMessage(null);
    try {
      const saved = await automationFacade.saveWorkflow(draft);
      await reloadWorkflows(saved.id);
      setStatusMessage(`Flujo "${saved.name}" guardado.`);
      return true;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setUiState("DirtyError");
      return false;
    }
  }, [draft, reloadWorkflows, uiState]);

  const resolveConfirmClose = useCallback(
    async (choice: "save" | "discard" | "cancel") => {
      if (choice === "cancel") {
        setPendingSelectId(null);
        setUiState("Dirty");
        return;
      }
      if (choice === "save") {
        const ok = await save();
        if (!ok) return;
      }
      const nextTarget = pendingSelectId;
      setPendingSelectId(null);
      if (nextTarget === "__NEW__") {
        setDraft(createBlankDraft());
        setUiState("Dirty");
      } else if (nextTarget) {
        const found = workflows.find((w) => w.id === nextTarget);
        if (found) {
          setDraft({
            id: found.id,
            name: found.name,
            startUrl: found.startUrl,
            schemaVersion: 1,
            steps: found.steps,
          });
          setUiState("Idle");
        }
      }
    },
    [pendingSelectId, save, workflows],
  );

  const deleteCurrent = useCallback(async () => {
    await automationFacade.deleteWorkflow(draft.id);
    setStatusMessage("Flujo eliminado.");
    await reloadWorkflows();
  }, [draft.id, reloadWorkflows]);

  const addStep = useCallback(() => {
    updateDraft((prev) => ({
      ...prev,
      steps: [...prev.steps, createBlankStep()],
    }));
  }, [updateDraft]);

  const removeStep = useCallback(
    (stepId: string) => {
      updateDraft((prev) => ({
        ...prev,
        steps: prev.steps.filter((s) => s.id !== stepId),
      }));
    },
    [updateDraft],
  );

  const moveStep = useCallback(
    (index: number, direction: -1 | 1) => {
      updateDraft((prev) => {
        const target = index + direction;
        if (target < 0 || target >= prev.steps.length) return prev;
        const copy = [...prev.steps];
        const [item] = copy.splice(index, 1);
        copy.splice(target, 0, item);
        return { ...prev, steps: copy };
      });
    },
    [updateDraft],
  );

  const updateStepAction = useCallback(
    (stepId: string, action: StepAction) => {
      updateDraft((prev) => ({
        ...prev,
        steps: prev.steps.map((s) =>
          s.id === stepId
            ? {
                ...s,
                action,
                valueMode:
                  action === "fill" || action === "select" || action === "navigate"
                    ? s.valueMode ?? "fixed"
                    : undefined,
                fixedValue:
                  action === "fill" || action === "select" || action === "navigate"
                    ? s.fixedValue ?? ""
                    : undefined,
              }
            : s,
        ),
      }));
    },
    [updateDraft],
  );

  const updateStepField = useCallback(
    <K extends keyof WorkflowStep>(stepId: string, key: K, value: WorkflowStep[K]) => {
      updateDraft((prev) => ({
        ...prev,
        steps: prev.steps.map((s) => (s.id === stepId ? { ...s, [key]: value } : s)),
      }));
    },
    [updateDraft],
  );

  const updateStepPrimarySelector = useCallback(
    (stepId: string, selectorValue: string) => {
      updateDraft((prev) => ({
        ...prev,
        steps: prev.steps.map((s) => {
          if (s.id !== stepId) return s;
          const rest = s.selectors.slice(1);
          const primary: SelectorCandidate = {
            strategy: s.selectors[0]?.strategy ?? "css",
            value: selectorValue,
          };
          return {
            ...s,
            selectors: selectorValue.trim() ? [primary, ...rest] : rest,
          };
        }),
      }));
    },
    [updateDraft],
  );

  const startPicker = useCallback(
    async (stepId: string, triggerButton: HTMLButtonElement | null) => {
      pickerTriggerRef.current = triggerButton;
      setPickingStepId(stepId);
      setErrorMessage(null);

      try {
        const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
        const restrictedPrefixes = [
          "chrome://",
          "edge://",
          "about:",
          "chrome-extension://",
          "devtools://",
        ];
        if (!tab?.id || (tab.url && restrictedPrefixes.some((p) => tab.url!.startsWith(p)))) {
          setPickingStepId(null);
          setErrorMessage("Abre una pestana http:// o https:// para usar el Element Picker.");
          setUiState("DirtyError");
          return;
        }
        setUiState("PickingElement");
        const msg: PickerMessage = { type: "START_ELEMENT_PICKER" };
        await browser.tabs.sendMessage(tab.id, msg);
      } catch (error) {
        setPickingStepId(null);
        setErrorMessage(
          `No se pudo conectar con la pestana activa (recarga la pagina): ${String(error)}`,
        );
        setUiState("DirtyError");
      }
    },
    [],
  );

  const cancelPicker = useCallback(async () => {
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        const msg: PickerMessage = { type: "STOP_ELEMENT_PICKER" };
        await browser.tabs.sendMessage(tab.id, msg);
      }
    } catch {
      // Ignorar si la pestana ya no existe
    }
    setPickingStepId(null);
    setUiState("Dirty");
    pickerTriggerRef.current?.focus();
  }, []);

  const exportCurrentJson = useCallback(() => {
    try {
      const json = automationFacade.exportWorkflowJson({
        ...draft,
        updatedAtUtc: new Date().toISOString(),
      });
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${draft.name.trim().toLowerCase().replace(/\s+/g, "-") || "workflow"}.workflow.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage("Archivo .workflow.json exportado.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setUiState("DirtyError");
    }
  }, [draft]);

  const importFromJsonText = useCallback(
    async (rawJson: string) => {
      try {
        const imported = await automationFacade.importWorkflowJson(rawJson);
        await reloadWorkflows(imported.id);
        setStatusMessage(`Flujo "${imported.name}" importado.`);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : String(error));
        setUiState("DirtyError");
      }
    },
    [reloadWorkflows],
  );

  return {
    workflows,
    uiState,
    draft,
    errorMessage,
    statusMessage,
    pickingStepId,
    updateDraft,
    startNewWorkflow,
    selectWorkflow,
    save,
    resolveConfirmClose,
    deleteCurrent,
    addStep,
    removeStep,
    moveStep,
    updateStepAction,
    updateStepField,
    updateStepPrimarySelector,
    startPicker,
    cancelPicker,
    exportCurrentJson,
    importFromJsonText,
  };
}
