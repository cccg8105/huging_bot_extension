import React, { useEffect, useRef } from "react";
import type { StepAction } from "../../modules/automation/workflow.types";
import { useWorkflowEditor } from "./useWorkflowEditor";

const ACTION_OPTIONS: { value: StepAction; label: string }[] = [
  { value: "navigate", label: "Navegar (URL)" },
  { value: "click", label: "Click" },
  { value: "fill", label: "Llenar Input" },
  { value: "select", label: "Seleccionar Opcion" },
  { value: "wait", label: "Esperar" },
];

export function App() {
  const editor = useWorkflowEditor();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void editor.save();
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

  const isBusy = editor.uiState === "Submitting";

  return (
    <main className="sp-shell">
      <header className="sp-header sp-col">
        <div className="sp-row">
          <select
            aria-label="Seleccionar flujo guardado"
            className="sp-select"
            style={{ flex: 1 }}
            value={editor.workflows.some((w) => w.id === editor.draft.id) ? editor.draft.id : ""}
            onChange={(e) => editor.selectWorkflow(e.target.value)}
            disabled={isBusy}
          >
            <option value="" disabled>
              {editor.workflows.length === 0 ? "Sin flujos guardados" : "Borrador actual"}
            </option>
            {editor.workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.steps.length} pasos)
              </option>
            ))}
          </select>
          <button type="button" className="sp-btn" onClick={editor.startNewWorkflow} disabled={isBusy}>
            Nuevo
          </button>
          <button
            type="button"
            className="sp-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
          >
            Importar
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
        </div>
      </header>

      {editor.uiState === "PickingElement" && (
        <div className="sp-banner sp-banner-info sp-row" role="status">
          <span style={{ flex: 1 }}>Haz clic en un elemento de la pagina o pulsa Esc.</span>
          <button type="button" className="sp-btn" onClick={() => void editor.cancelPicker()}>
            Cancelar
          </button>
        </div>
      )}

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
                      onChange={(e) => editor.updateStepPrimarySelector(step.id, e.target.value)}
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
        <div className="sp-row">
          <button
            type="button"
            className="sp-btn sp-btn-primary"
            onClick={() => void editor.save()}
            disabled={isBusy}
          >
            {isBusy ? "Guardando..." : "Guardar"}
          </button>
          <button
            type="button"
            className="sp-btn"
            onClick={editor.exportCurrentJson}
            disabled={isBusy}
          >
            Exportar JSON
          </button>
        </div>
        {editor.workflows.some((w) => w.id === editor.draft.id) && (
          <button
            type="button"
            className="sp-btn sp-btn-danger"
            onClick={() => void editor.deleteCurrent()}
            disabled={isBusy}
          >
            Eliminar
          </button>
        )}
      </footer>
    </main>
  );
}
