import { useCallback, useEffect, useRef, useState } from "react";
import { automationFacade } from "../../modules/automation/automation.facade";
import { createBrowserTabTransport } from "../../modules/automation/tab-transport";
import type {
  ExecutionResultDTO,
  PickerMessage,
  SaveWorkflowInputDTO,
  SelectorCandidate,
  StepAction,
  StepProgressStatus,
  WorkflowDefinition,
  WorkflowStep,
} from "../../modules/automation/workflow.types";
import { extractParamKeys } from "../../modules/automation/workflow.validation";

export type SidePanelView = "list" | "editor" | "runner";

export type EditorUIState =
  | "Empty"
  | "Idle"
  | "PickingElement"
  | "Dirty"
  | "Submitting"
  | "DirtyError"
  | "ConfirmingClose"
  | "RunningDryRun"
  | "DryRunCompleted"
  | "DryRunFailed";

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

function urlsMatchOriginAndPath(currentUrl: string | undefined, startUrl: string): boolean {
  if (!currentUrl) return false;
  try {
    const a = new URL(currentUrl);
    const b = new URL(startUrl);
    return a.origin === b.origin && a.pathname.startsWith(b.pathname);
  } catch {
    return false;
  }
}

export function useWorkflowEditor() {
  const [view, setView] = useState<SidePanelView>("list");
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [uiState, setUiState] = useState<EditorUIState>("Empty");
  const [draft, setDraft] = useState<SaveWorkflowInputDTO>(createBlankDraft);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pickingStepId, setPickingStepId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"back" | "new" | null>(null);

  // Estado de ejecucion / runner
  const [activeRunWorkflow, setActiveRunWorkflow] = useState<WorkflowDefinition | null>(null);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [needsParamInput, setNeedsParamInput] = useState(false);
  const [needsUrlDecision, setNeedsUrlDecision] = useState(false);
  const [currentTabUrl, setCurrentTabUrl] = useState<string | undefined>(undefined);
  const [stepStatuses, setStepStatuses] = useState<Record<string, StepProgressStatus>>({});
  const [executionResult, setExecutionResult] = useState<ExecutionResultDTO | null>(null);

  const pickerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const reloadWorkflows = useCallback(async (selectId?: string) => {
    const list = await automationFacade.listWorkflows();
    setWorkflows(list);
    if (list.length === 0 && !selectId) {
      setUiState("Empty");
      return list;
    }
    if (selectId) {
      const target = list.find((w) => w.id === selectId);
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
    } else {
      setUiState("Idle");
    }
    return list;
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

  const openNewWorkflow = useCallback(() => {
    setDraft(createBlankDraft());
    setErrorMessage(null);
    setStatusMessage(null);
    setUiState("Dirty");
    setView("editor");
  }, []);

  const openEditWorkflow = useCallback((wf: WorkflowDefinition) => {
    setDraft({
      id: wf.id,
      name: wf.name,
      startUrl: wf.startUrl,
      schemaVersion: 1,
      steps: wf.steps,
    });
    setErrorMessage(null);
    setStatusMessage(null);
    setUiState("Idle");
    setView("editor");
  }, []);

  const goBackToList = useCallback(() => {
    if (view === "editor" && (uiState === "Dirty" || uiState === "DirtyError")) {
      setPendingAction("back");
      setUiState("ConfirmingClose");
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setExecutionResult(null);
    setActiveRunWorkflow(null);
    setUiState(workflows.length === 0 ? "Empty" : "Idle");
    setView("list");
  }, [uiState, view, workflows.length]);

  const save = useCallback(async (): Promise<WorkflowDefinition | null> => {
    if (uiState === "Submitting") return null;
    setUiState("Submitting");
    setErrorMessage(null);
    try {
      const saved = await automationFacade.saveWorkflow(draft);
      await reloadWorkflows(saved.id);
      setStatusMessage(`Flujo "${saved.name}" guardado.`);
      return saved;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setUiState("DirtyError");
      return null;
    }
  }, [draft, reloadWorkflows, uiState]);

  const resolveConfirmClose = useCallback(
    async (choice: "save" | "discard" | "cancel") => {
      if (choice === "cancel") {
        setPendingAction(null);
        setUiState("Dirty");
        return;
      }
      if (choice === "save") {
        const saved = await save();
        if (!saved) return;
      }
      const action = pendingAction;
      setPendingAction(null);
      if (action === "new") {
        setDraft(createBlankDraft());
        setUiState("Dirty");
        setView("editor");
      } else {
        setErrorMessage(null);
        setUiState(workflows.length === 0 ? "Empty" : "Idle");
        setView("list");
      }
    },
    [pendingAction, save, workflows.length],
  );

  const deleteWorkflowById = useCallback(
    async (id: string) => {
      await automationFacade.deleteWorkflow(id);
      setStatusMessage("Flujo eliminado.");
      await reloadWorkflows();
      if (view === "editor" && draft.id === id) {
        setView("list");
      }
    },
    [draft.id, reloadWorkflows, view],
  );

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

  const startPicker = useCallback(async (stepId: string, triggerButton: HTMLButtonElement | null) => {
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
  }, []);

  const cancelPicker = useCallback(async () => {
    try {
      const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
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

  const exportWorkflowJson = useCallback((wf: WorkflowDefinition) => {
    try {
      const json = automationFacade.exportWorkflowJson(wf);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${wf.name.trim().toLowerCase().replace(/\s+/g, "-") || "workflow"}.workflow.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage("Archivo .workflow.json exportado.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setUiState("DirtyError");
    }
  }, []);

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

  // --- Ejecucion en vivo (UF-AUTOMATION-002) ---

  const executeOnTab = useCallback(
    async (wf: WorkflowDefinition, params: Record<string, string>, navigateToStart: boolean) => {
      setNeedsParamInput(false);
      setNeedsUrlDecision(false);
      setErrorMessage(null);
      setStatusMessage(null);
      setExecutionResult(null);
      setUiState("RunningDryRun");

      const initialStatuses: Record<string, StepProgressStatus> = {};
      for (const s of wf.steps) {
        initialStatuses[s.id] = "pending";
      }
      setStepStatuses(initialStatuses);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
        if (!tab?.id) {
          throw new Error("No se encontro una pestana activa en el navegador.");
        }
        const transport = createBrowserTabTransport(tab.id);
        if (navigateToStart) {
          await transport.navigate(wf.startUrl, 15000, controller.signal);
        }

        const result = await automationFacade.executeWorkflow(
          {
            workflow: wf,
            params,
            source: "dry-run",
            tabId: tab.id,
          },
          transport,
          (event) => {
            setStepStatuses((prev) => ({
              ...prev,
              [event.stepId]: event.status,
            }));
          },
          controller.signal,
        );

        setExecutionResult(result);
        if (result.status === "completed") {
          setUiState("DryRunCompleted");
          setStatusMessage(`Flujo completado (${result.stepsCompleted}/${result.totalSteps} pasos).`);
        } else {
          setUiState("DryRunFailed");
          setErrorMessage(result.error?.message ?? `Ejecucion finalizada: ${result.status}`);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        setUiState("DryRunFailed");
        setErrorMessage(msg);
      } finally {
        abortControllerRef.current = null;
      }
    },
    [],
  );

  const prepareExecution = useCallback(
    async (wf: WorkflowDefinition) => {
      setActiveRunWorkflow(wf);
      setExecutionResult(null);
      setErrorMessage(null);
      setStatusMessage(null);

      const keys = extractParamKeys(wf);
      const defaults: Record<string, string> = {};
      for (const step of wf.steps) {
        if (step.valueMode === "param" && step.paramKey) {
          defaults[step.paramKey] = step.defaultValue ?? "";
        }
      }
      setParamValues(defaults);

      const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
      setCurrentTabUrl(tab?.url);
      const urlMatches = urlsMatchOriginAndPath(tab?.url, wf.startUrl);

      const initialStatuses: Record<string, StepProgressStatus> = {};
      for (const s of wf.steps) initialStatuses[s.id] = "pending";
      setStepStatuses(initialStatuses);

      setView("runner");
      if (keys.length > 0) {
        setNeedsParamInput(true);
        setNeedsUrlDecision(!urlMatches);
      } else if (!urlMatches) {
        setNeedsParamInput(false);
        setNeedsUrlDecision(true);
      } else {
        void executeOnTab(wf, defaults, false);
      }
    },
    [executeOnTab],
  );

  const stopRun = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return {
    view,
    workflows,
    uiState,
    draft,
    errorMessage,
    statusMessage,
    pickingStepId,
    activeRunWorkflow,
    paramValues,
    setParamValues,
    needsParamInput,
    needsUrlDecision,
    currentTabUrl,
    stepStatuses,
    executionResult,
    updateDraft,
    openNewWorkflow,
    openEditWorkflow,
    goBackToList,
    save,
    resolveConfirmClose,
    deleteWorkflowById,
    addStep,
    removeStep,
    moveStep,
    updateStepAction,
    updateStepField,
    updateStepPrimarySelector,
    startPicker,
    cancelPicker,
    exportWorkflowJson,
    importFromJsonText,
    prepareExecution,
    executeOnTab,
    stopRun,
  };
}
