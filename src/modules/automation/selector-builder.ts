import type { SelectorCandidate } from "./workflow.types";

function escapeCssAttr(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function escapeCssIdent(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/([^\w-])/g, "\\$1");
}

function isUniqueSelector(doc: Document, selector: string): boolean {
  try {
    return doc.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
}

function buildUniqueCssPath(element: Element, doc: Document): string {
  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current.nodeType === 1 && current !== doc.documentElement) {
    const tag = current.tagName.toLowerCase();
    if (current !== element && current.id) {
      const byId = `#${escapeCssIdent(current.id)}`;
      if (isUniqueSelector(doc, byId)) {
        parts.unshift(byId);
        break;
      }
    }

    const parent: Element | null = current.parentElement;
    if (!parent) {
      parts.unshift(tag);
      break;
    }

    const sameTagSiblings = Array.from(parent.children).filter(
      (child) => child.tagName === current?.tagName,
    );
    const segment =
      sameTagSiblings.length > 1
        ? `${tag}:nth-of-type(${sameTagSiblings.indexOf(current) + 1})`
        : tag;
    parts.unshift(segment);

    const candidate = parts.join(" > ");
    if (isUniqueSelector(doc, candidate)) {
      return candidate;
    }
    current = parent;
  }

  return parts.join(" > ");
}

function buildXPath(element: Element, doc: Document): string {
  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current.nodeType === 1) {
    const tag = current.tagName.toLowerCase();
    const parent: Element | null = current.parentElement;
    if (!parent) {
      parts.unshift(`/${tag}`);
      break;
    }
    const sameTagSiblings = Array.from(parent.children).filter(
      (child) => child.tagName === current?.tagName,
    );
    const idx =
      sameTagSiblings.length > 1
        ? `[${sameTagSiblings.indexOf(current) + 1}]`
        : "";
    parts.unshift(`/${tag}${idx}`);
    if (current === doc.documentElement) {
      break;
    }
    current = parent;
  }

  return parts.join("");
}

/**
 * Genera una cascada ordenada de selectores para un nodo DOM:
 * data-testid -> id -> name -> aria-label -> CSS unico -> XPath.
 */
export function generateSelectorCascade(
  element: Element,
  doc: Document = element.ownerDocument,
): SelectorCandidate[] {
  const candidates: SelectorCandidate[] = [];
  const tag = element.tagName.toLowerCase();

  const testId = element.getAttribute("data-testid");
  if (testId) {
    const sel = `[data-testid="${escapeCssAttr(testId)}"]`;
    if (isUniqueSelector(doc, sel)) {
      candidates.push({ strategy: "testid", value: sel });
    }
  }

  if (element.id) {
    const sel = `#${escapeCssIdent(element.id)}`;
    if (isUniqueSelector(doc, sel)) {
      candidates.push({ strategy: "id", value: sel });
    }
  }

  const nameAttr = element.getAttribute("name");
  if (nameAttr) {
    const sel = `${tag}[name="${escapeCssAttr(nameAttr)}"]`;
    if (isUniqueSelector(doc, sel)) {
      candidates.push({ strategy: "name", value: sel });
    }
  }

  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel) {
    const sel = `${tag}[aria-label="${escapeCssAttr(ariaLabel)}"]`;
    if (isUniqueSelector(doc, sel)) {
      candidates.push({ strategy: "aria", value: sel });
    }
  }

  const cssPath = buildUniqueCssPath(element, doc);
  if (cssPath && !candidates.some((c) => c.value === cssPath)) {
    candidates.push({ strategy: "css", value: cssPath });
  }

  const xpath = buildXPath(element, doc);
  if (xpath) {
    candidates.push({ strategy: "xpath", value: xpath });
  }

  return candidates;
}
