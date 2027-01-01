import { executeDomStep } from "../modules/automation/dom-executor";
import { generateSelectorCascade } from "../modules/automation/selector-builder";
import type {
  DomStepMessage,
  DomStepResponse,
  PickerMessage,
} from "../modules/automation/workflow.types";

export default defineContentScript({
  matches: ["<all_urls>"],
  main() {
    let active = false;
    let host: HTMLDivElement | null = null;
    let highlightBox: HTMLDivElement | null = null;
    let labelBox: HTMLDivElement | null = null;

    function createOverlay(): void {
      if (host) return;
      host = document.createElement("div");
      host.setAttribute("data-huging-bot-picker", "true");
      host.style.position = "fixed";
      host.style.inset = "0";
      host.style.zIndex = "2147483647";
      host.style.pointerEvents = "none";

      const shadow = host.attachShadow({ mode: "open" });
      highlightBox = document.createElement("div");
      highlightBox.style.position = "fixed";
      highlightBox.style.border = "2px solid #0F52BA";
      highlightBox.style.background = "rgba(15, 82, 186, 0.14)";
      highlightBox.style.borderRadius = "3px";
      highlightBox.style.boxSizing = "border-box";
      highlightBox.style.display = "none";

      labelBox = document.createElement("div");
      labelBox.style.position = "fixed";
      labelBox.style.background = "#181B20";
      labelBox.style.color = "#FFFFFF";
      labelBox.style.fontFamily = "monospace";
      labelBox.style.fontSize = "11px";
      labelBox.style.padding = "2px 6px";
      labelBox.style.borderRadius = "3px";
      labelBox.style.display = "none";

      shadow.appendChild(highlightBox);
      shadow.appendChild(labelBox);
      document.documentElement.appendChild(host);
    }

    function destroyOverlay(): void {
      if (host) {
        host.remove();
        host = null;
        highlightBox = null;
        labelBox = null;
      }
    }

    function onMouseMove(event: MouseEvent): void {
      if (!active || !highlightBox || !labelBox) return;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (!target || target === host || host?.contains(target)) {
        highlightBox.style.display = "none";
        labelBox.style.display = "none";
        return;
      }
      const rect = target.getBoundingClientRect();
      highlightBox.style.display = "block";
      highlightBox.style.left = `${rect.left}px`;
      highlightBox.style.top = `${rect.top}px`;
      highlightBox.style.width = `${rect.width}px`;
      highlightBox.style.height = `${rect.height}px`;

      const preview = generateSelectorCascade(target, document)[0]?.value ?? target.tagName.toLowerCase();
      labelBox.textContent = `${target.tagName.toLowerCase()} | ${preview}`;
      labelBox.style.display = "block";
      labelBox.style.left = `${Math.max(4, rect.left)}px`;
      labelBox.style.top = `${Math.max(4, rect.top - 22)}px`;
    }

    function stopPicker(notifyCancel: boolean): void {
      if (!active) return;
      active = false;
      window.removeEventListener("mousemove", onMouseMove, true);
      window.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("keydown", onKeyDown, true);
      destroyOverlay();
      if (notifyCancel) {
        const msg: PickerMessage = { type: "ELEMENT_PICKER_CANCELLED" };
        browser.runtime.sendMessage(msg).catch(() => {});
      }
    }

    function onClickCapture(event: MouseEvent): void {
      if (!active) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      const target = document.elementFromPoint(event.clientX, event.clientY) ?? (event.target as Element | null);
      if (!target) return;

      const selectors = generateSelectorCascade(target, document);
      const tagName = target.tagName.toLowerCase();
      stopPicker(false);

      const msg: PickerMessage = {
        type: "ELEMENT_PICKED",
        selectors,
        tagName,
      };
      browser.runtime.sendMessage(msg).catch(() => {});
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (active && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        stopPicker(true);
      }
    }

    function startPicker(): void {
      if (active) return;
      active = true;
      createOverlay();
      window.addEventListener("mousemove", onMouseMove, true);
      window.addEventListener("click", onClickCapture, true);
      window.addEventListener("keydown", onKeyDown, true);
    }

    browser.runtime.onMessage.addListener(
      (message: PickerMessage | DomStepMessage, _sender, sendResponse) => {
        if (message?.type === "START_ELEMENT_PICKER") {
          startPicker();
        } else if (message?.type === "STOP_ELEMENT_PICKER") {
          stopPicker(false);
        } else if (message?.type === "EXECUTE_DOM_STEP") {
          executeDomStep(message.step, message.resolvedValue, undefined, document)
            .then(() => {
              const okRes: DomStepResponse = { ok: true };
              sendResponse(okRes);
            })
            .catch((error: unknown) => {
              const errRes: DomStepResponse = {
                ok: false,
                code: (error as { code?: string })?.code ?? "EXEC_ERROR",
                message: error instanceof Error ? error.message : String(error),
              };
              sendResponse(errRes);
            });
          return true;
        }
        return false;
      },
    );
  },
});
