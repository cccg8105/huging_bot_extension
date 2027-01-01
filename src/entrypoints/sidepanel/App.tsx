import React, { useEffect, useRef } from "react";
import type { StepAction, StepProgressStatus } from "../../modules/automation/workflow.types";
import { extractParamKeys } from "../../modules/automation/workflow.validation";
import { useWorkflowEditor } from "./useWorkflowEditor";

const ACTION_OPTIONS: { value: StepAction; label: string }[] = [
  { value: "navigate", label: "Navegar (URL)" },
  { value: "click", label: "Click" },
  { value: "fill", label: "Llenar Input" },
  { value: "select", label: "Seleccionar Opcion" },
  { value: "wait", label: "Esperar" },
];

const STATUS_LABELS: Record<StepProgressStatus, string> = {
  pending: "Pendiente",
  running: "Ejecutando",
  completed: "Completado",
  error: "Error",
};

export function App() {
  const editor = useWorkflowEditor();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        editor.view === "editor" &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "s"
      ) {
        event.preventDefault();
        void editor.save();
      } else if (editor.view === "runner" && event.key === "Escape") {
        editor.stopRun();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await editor.importFromJsonText(text);
    event.target.value = "";
  };

  const isBusy = editor.uiState === "Submitting" || editor.uiState === "RunningDryRun";

  return (
    <main className="sp-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      {editor.errorMessage && (
        <div className="sp-banner sp-banner-error" role="alert">
          {editor.errorMessage}
        </div>
      )}

      {editor.statusMessage && (
        <div className="sp-banner sp-banner-success" role="status">
          {editor.statusMessage}
        </div>
      )}

      {/* VISTA 1: LISTA DE PROCESOS */}
      {editor.view === "list" && (
        <>
          <header className="sp-header sp-row" style={{ justifyContent: "space-between" }}>
            <strong>Mis procesos ({editor.workflows.length})</strong>
            <div className="sp-row">
              <button type="button" className="sp-btn" onClick={() => fileInputRef.current?.click()}>
                Importar
              </button>
              <button
                type="button"
                className="sp-btn sp-btn-primary"
                onClick={editor.openNewWorkflow}
              >
                + Nuevo proceso
              </button>
            </div>
          </header>

          {editor.workflows.length === 0 ? (
            <section className="sp-card sp-col">
              <span className="sp-label">Aun no hay procesos guardados.</span>
              <div className="sp-row">
                <button
                  type="button"
                  className="sp-btn sp-btn-primary"
                  onClick={editor.openNewWorkflow}
                >
                  Crear primer proceso
                </button>
                <button
                  type="button"
                  className="sp-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Importar JSON
                </button>
              </div>
            </section>
          ) : (
            <section className="sp-col">
              {editor.workflows.map((wf) => {
                const params = extractParamKeys(wf);
                return (
                  <article key={wf.id} className="sp-card sp-col">
                    <div className="sp-row" style={{ justifyContent: "space-between" }}>
                      <strong>{wf.name}</strong>
                      <span className="sp-label">{wf.steps.length} pasos</span>
                    </div>
                    <span className="sp-label sp-mono">{wf.startUrl}</span>
                    {params.length > 0 && (
                      <span className="sp-label sp-mono">
                        Parametros: {params.join(", ")}
                      </span>
                    )}
                    <div className="sp-row">
                      <button
                        type="button"
                        className="sp-btn sp-btn-primary"
                        onClick={() => void editor.prepareExecution(wf)}
                      >
                        Ejecutar
                      </button>
                      <button
                        type="button"
                        className="sp-btn"
                        onClick={() => editor.openEditWorkflow(wf)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="sp-btn"
                        onClick={() => editor.exportWorkflowJson(wf)}
                      >
                        Exportar
                      </button>
                      <button
                        type="button"
                        className="sp-btn sp-btn-danger"
                        onClick={() => void editor.deleteWorkflowById(wf.id)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}

      {/* VISTA 2: EDITOR DE FLUJO */}
      {editor.view === "editor" && (
        <>
          <header className="sp-header sp-row" style={{ justifyContent: "space-between" }}>
            <button type="button" className="sp-btn" onClick={editor.goBackToList} disabled={isBusy}>
              Volver
            </button>
            <strong>Editor de proceso</strong>
            <button
              type="button"
              className="sp-btn"
              disabled={isBusy}
              onClick={async () => {
                const saved = await editor.save();
                if (saved) void editor.prepareExecution(saved);
              }}
            >
              Probar flujo
            </button>
          </header>

          {editor.uiState === "PickingElement" && (
            <div className="sp-banner sp-banner-info sp-row" role="status">
              <span style={{ flex: 1 }}>Haz clic en un elemento de la pagina o pulsa Esc.</span>
              <button type="button" className="sp-btn" onClick={() => void editor.cancelPicker()}>
                Cancelar
              </button>
            </div>
          )}

          {editor.uiState === "ConfirmingClose" && (
            <div className="sp-card sp-col" role="dialog" aria-label="Cambios sin guardar">
              <strong>Tienes cambios sin guardar en el flujo actual.</strong>
              <div className="sp-row">
                <button
                  type="button"
                  className="sp-btn sp-btn-primary"
                  onClick={() => void editor.resolveConfirmClose("save")}
                >
                  Guardar
                </button>
                <button
                  type="button"
                  className="sp-btn sp-btn-danger"
                  onClick={() => void editor.resolveConfirmClose("discard")}
                >
                  Descartar
                </button>
                <button
                  type="button"
                  className="sp-btn"
                  onClick={() => void editor.resolveConfirmClose("cancel")}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <section className="sp-card sp-col">
            <label className="sp-col">
              <span className="sp-label">Nombre del proceso</span>
              <input
                type="text"
                className="sp-input"
                placeholder="Ej. Consulta de RUC"
                value={editor.draft.name}
                onChange={(e) => editor.updateDraft((p) => ({ ...p, name: e.target.value }))}
              />
            </label>
            <label className="sp-col">
              <span className="sp-label">URL inicial</span>
              <input
                type="url"
                className="sp-input sp-mono"
                placeholder="https://..."
                value={editor.draft.startUrl}
                onChange={(e) => editor.updateDraft((p) => ({ ...p, startUrl: e.target.value }))}
              />
            </label>
          </section>

          <section className="sp-card sp-col">
            <div className="sp-row" style={{ justifyContent: "space-between" }}>
              <span className="sp-label">Pasos ({editor.draft.steps.length})</span>
              <button type="button" className="sp-btn" onClick={editor.addStep} disabled={isBusy}>
                + Agregar paso
              </button>
            </div>

            {editor.draft.steps.map((step, index) => {
              const needsSelector = step.action !== "navigate";
              const needsValue =
                step.action === "fill" || step.action === "select" || step.action === "navigate";
              const mode = step.valueMode ?? "fixed";

              return (
                <div key={step.id} className="sp-step">
                  <div className="sp-row" style={{ justifyContent: "space-between" }}>
                    <strong>Paso {index + 1}</strong>
                    <div className="sp-row">
                      <button
                        type="button"
                        className="sp-btn"
                        aria-label={`Subir paso ${index + 1}`}
                        onClick={() => editor.moveStep(index, -1)}
                        disabled={index === 0 || isBusy}
                      >
                        Subir
                      </button>
                      <button
                        type="button"
                        className="sp-btn"
                        aria-label={`Bajar paso ${index + 1}`}
                        onClick={() => editor.moveStep(index, 1)}
                        disabled={index === editor.draft.steps.length - 1 || isBusy}
                      >
                        Bajar
                      </button>
                      <button
                        type="button"
                        className="sp-btn sp-btn-danger"
                        aria-label={`Eliminar paso ${index + 1}`}
                        onClick={() => editor.removeStep(step.id)}
                        disabled={editor.draft.steps.length <= 1 || isBusy}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>

                  <select
                    aria-label={`Accion del paso ${index + 1}`}
                    className="sp-select"
                    value={step.action}
                    onChange={(e) => editor.updateStepAction(step.id, e.target.value as StepAction)}
                  >
                    {ACTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {needsSelector && (
                    <div className="sp-col">
                      <div className="sp-row">
                        <input
                          type="text"
                          className="sp-input sp-mono"
                          style={{ flex: 1 }}
                          placeholder="Selector CSS / XPath"
                          aria-label={`Selector del paso ${index + 1}`}
                          value={step.selectors[0]?.value ?? ""}
                          onChange={(e) =>
                            editor.updateStepPrimarySelector(step.id, e.target.value)
                          }
                        />
                        <button
                          type="button"
                          className="sp-btn"
                          onClick={(e) => void editor.startPicker(step.id, e.currentTarget)}
                          disabled={isBusy}
                        >
                          Seleccionar
                        </button>
                      </div>
                      {step.selectors.length > 1 && (
                        <span className="sp-label sp-mono">
                          Respaldos: {step.selectors.slice(1).map((s) => s.strategy).join(", ")}
                        </span>
                      )}
                    </div>
                  )}

                  {needsValue && (
                    <div className="sp-col">
                      <div className="sp-row">
                        <span className="sp-label">Origen de valor:</span>
                        <select
                          aria-label={`Modo de valor del paso ${index + 1}`}
                          className="sp-select"
                          style={{ width: "auto" }}
                          value={mode}
                          onChange={(e) =>
                            editor.updateStepField(
                              step.id,
                              "valueMode",
                              e.target.value as "fixed" | "param",
                            )
                          }
                        >
                          <option value="fixed">Valor fijo</option>
                          <option value="param">Parametro de comando</option>
                        </select>
                      </div>

                      {mode === "fixed" ? (
                        <input
                          type="text"
                          className="sp-input"
                          placeholder="Valor fijo"
                          aria-label={`Valor fijo del paso ${index + 1}`}
                          value={step.fixedValue ?? ""}
                          onChange={(e) =>
                            editor.updateStepField(step.id, "fixedValue", e.target.value)
                          }
                        />
                      ) : (
                        <div className="sp-row">
                          <input
                            type="text"
                            className="sp-input sp-mono"
                            style={{ flex: 1 }}
                            placeholder="paramKey (ej. ruc)"
                            aria-label={`Parametro del paso ${index + 1}`}
                            value={step.paramKey ?? ""}
                            onChange={(e) =>
                              editor.updateStepField(step.id, "paramKey", e.target.value)
                            }
                          />
                          <input
                            type="text"
                            className="sp-input"
                            style={{ flex: 1 }}
                            placeholder="Default opcional"
                            aria-label={`Valor por defecto del paso ${index + 1}`}
                            value={step.defaultValue ?? ""}
                            onChange={(e) =>
                              editor.updateStepField(step.id, "defaultValue", e.target.value)
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="sp-row">
                    <label className="sp-col" style={{ flex: 1 }}>
                      <span className="sp-label">Timeout (ms)</span>
                      <input
                        type="number"
                        className="sp-input sp-mono"
                        min={500}
                        max={120000}
                        value={step.timeoutMs}
                        onChange={(e) =>
                          editor.updateStepField(step.id, "timeoutMs", Number(e.target.value))
                        }
                      />
                    </label>
                    <label className="sp-col" style={{ flex: 1 }}>
                      <span className="sp-label">Delay (ms)</span>
                      <input
                        type="number"
                        className="sp-input sp-mono"
                        min={0}
                        max={30000}
                        value={step.delayAfterMs}
                        onChange={(e) =>
                          editor.updateStepField(step.id, "delayAfterMs", Number(e.target.value))
                        }
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </section>

          <footer className="sp-header sp-row" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className="sp-btn sp-btn-primary"
              onClick={() => void editor.save()}
              disabled={isBusy}
            >
              {editor.uiState === "Submitting" ? "Guardando..." : "Guardar"}
            </button>
            <button
              type="button"
              className="sp-btn"
              onClick={() =>
                editor.exportWorkflowJson({
                  ...editor.draft,
                  updatedAtUtc: new Date().toISOString(),
                })
              }
              disabled={isBusy}
            >
              Exportar JSON
            </button>
          </footer>
        </>
      )}

      {/* VISTA 3: EJECUCION EN VIVO */}
      {editor.view === "runner" && editor.activeRunWorkflow && (
        <>
          <header className="sp-header sp-row" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className="sp-btn"
              onClick={editor.goBackToList}
              disabled={editor.uiState === "RunningDryRun"}
            >
              Volver
            </button>
            <strong>Ejecutar: {editor.activeRunWorkflow.name}</strong>
            {editor.uiState === "RunningDryRun" ? (
              <button
                type="button"
                className="sp-btn sp-btn-danger"
                onClick={editor.stopRun}
              >
                Detener
              </button>
            ) : (
              <button
                type="button"
                className="sp-btn"
                onClick={() => editor.openEditWorkflow(editor.activeRunWorkflow!)}
              >
                Editar
              </button>
            )}
          </header>

          {(editor.needsParamInput || editor.needsUrlDecision) && (
            <section className="sp-card sp-col">
              {editor.needsParamInput && (
                <div className="sp-col">
                  <strong>Parametros requeridos</strong>
                  {extractParamKeys(editor.activeRunWorkflow).map((key) => (
                    <label key={key} className="sp-col">
                      <span className="sp-label sp-mono">{key}</span>
                      <input
                        type="text"
                        className="sp-input"
                        value={editor.paramValues[key] ?? ""}
                        onChange={(e) =>
                          editor.setParamValues((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
              )}

              {editor.needsUrlDecision && (
                <div className="sp-col">
                  <span className="sp-label">
                    La pestana actual ({editor.currentTabUrl ?? "desconocida"}) no coincide con{" "}
                    <span className="sp-mono">{editor.activeRunWorkflow.startUrl}</span>.
                  </span>
                </div>
              )}

              <div className="sp-row">
                {editor.needsUrlDecision ? (
                  <>
                    <button
                      type="button"
                      className="sp-btn sp-btn-primary"
                      onClick={() =>
                        void editor.executeOnTab(
                          editor.activeRunWorkflow!,
                          editor.paramValues,
                          true,
                        )
                      }
                    >
                      Navegar a URL inicial y ejecutar
                    </button>
                    <button
                      type="button"
                      className="sp-btn"
                      onClick={() =>
                        void editor.executeOnTab(
                          editor.activeRunWorkflow!,
                          editor.paramValues,
                          false,
                        )
                      }
                    >
                      Ejecutar en pestana actual
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="sp-btn sp-btn-primary"
                    onClick={() =>
                      void editor.executeOnTab(
                        editor.activeRunWorkflow!,
                        editor.paramValues,
                        false,
                      )
                    }
                  >
                    Iniciar ejecucion
                  </button>
                )}
              </div>
            </section>
          )}

          <section className="sp-card sp-col" aria-live="polite">
            <span className="sp-label">Progreso de pasos</span>
            {editor.activeRunWorkflow.steps.map((step, index) => {
              const status = editor.stepStatuses[step.id] ?? "pending";
              return (
                <div key={step.id} className="sp-step">
                  <div className="sp-row" style={{ justifyContent: "space-between" }}>
                    <span>
                      <strong>Paso {index + 1}:</strong> {step.action}
                    </span>
                    <span className={`sp-badge sp-badge-${status}`}>
                      {STATUS_LABELS[status]}
                    </span>
                  </div>
                  {step.selectors[0]?.value && (
                    <span className="sp-label sp-mono">{step.selectors[0].value}</span>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
    </main>
  );
}
