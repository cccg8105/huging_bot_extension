import {
  StepTimeoutError,
  type SelectorCandidate,
  type WorkflowStep,
} from "./workflow.types";

function querySingleCandidate(candidate: SelectorCandidate, doc: Document): Element | null {
  try {
    if (candidate.strategy === "xpath") {
      const result = doc.evaluate(
        candidate.value,
        doc,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      );
      return result.singleNodeValue instanceof Element ? result.singleNodeValue : null;
    }
    return doc.querySelector(candidate.value);
  } catch {
    return null;
  }
}

/** Busca el primer elemento coincidente siguiendo la cascada de selectores. */
export function findElementByCascade(
  selectors: SelectorCandidate[],
  doc: Document = document,
): Element | null {
  for (const candidate of selectors) {
    if (!candidate.value.trim()) continue;
    const found = querySingleCandidate(candidate, doc);
    if (found) return found;
  }
  return null;
}

function isElementInteractable(el: Element): boolean {
  if (!el.isConnected) return false;
  if ((el as HTMLButtonElement | HTMLInputElement).disabled) return false;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (style && (style.display === "none" || style.visibility === "hidden")) {
    return false;
  }
  return true;
}

/** Espera con MutationObserver hasta que un selector de la cascada sea interactuable. */
export function waitForInteractableElement(
  selectors: SelectorCandidate[],
  timeoutMs: number,
  signal?: AbortSignal,
  doc: Document = document,
): Promise<Element> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Ejecucion cancelada.", "AbortError"));
      return;
    }

    const immediate = findElementByCascade(selectors, doc);
    if (immediate && isElementInteractable(immediate)) {
      resolve(immediate);
      return;
    }

    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let observer: MutationObserver | null = null;

    const cleanup = () => {
      if (timer !== null) clearTimeout(timer);
      observer?.disconnect();
      signal?.removeEventListener("abort", onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException("Ejecucion cancelada.", "AbortError"));
    };

    const check = () => {
      if (settled) return;
      const el = findElementByCascade(selectors, doc);
      if (el && isElementInteractable(el)) {
        settled = true;
        cleanup();
        resolve(el);
      }
    };

    signal?.addEventListener("abort", onAbort, { once: true });

    observer = new MutationObserver(() => check());
    observer.observe(doc.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
    });

    timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      const preview = selectors[0]?.value ?? "(sin selector)";
      reject(new StepTimeoutError(`No se encontro elemento interactuable para ${preview} en ${timeoutMs}ms.`));
    }, timeoutMs);
  });
}

function setNativeInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
}

/** Ejecuta un paso DOM (click, fill, select, wait) sobre el documento actual. */
export async function executeDomStep(
  step: WorkflowStep,
  resolvedValue?: string,
  signal?: AbortSignal,
  doc: Document = document,
): Promise<void> {
  if (step.action === "wait" && step.selectors.length === 0) {
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException("Ejecucion cancelada.", "AbortError"));
        return;
      }
      const t = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, step.timeoutMs);
      const onAbort = () => {
        clearTimeout(t);
        reject(new DOMException("Ejecucion cancelada.", "AbortError"));
      };
      signal?.addEventListener("abort", onAbort, { once: true });
    });
    return;
  }

  const target = await waitForInteractableElement(step.selectors, step.timeoutMs, signal, doc);

  if (step.action === "wait") {
    return;
  }

  if (typeof (target as HTMLElement).scrollIntoView === "function") {
    (target as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" });
  }

  if (step.action === "click") {
    (target as HTMLElement).click();
    return;
  }

  if (step.action === "fill") {
    const input = target as HTMLInputElement | HTMLTextAreaElement;
    input.focus?.();
    setNativeInputValue(input, resolvedValue ?? "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.blur?.();
    return;
  }

  if (step.action === "select") {
    const select = target as HTMLSelectElement;
    select.focus?.();
    select.value = resolvedValue ?? "";
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
    select.blur?.();
  }
}
