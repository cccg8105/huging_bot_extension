import { describe, expect, it } from "vitest";
import { generateSelectorCascade } from "../src/modules/automation/selector-builder";

describe("selector-builder (generateSelectorCascade)", () => {
  it("prioritizes data-testid, id, name, aria-label, css, and xpath in order", () => {
    document.body.innerHTML = `
      <form id="login-form">
        <input
          data-testid="email-input"
          id="email"
          name="user_email"
          aria-label="Correo electronico"
          type="email"
        />
      </form>
    `;

    const input = document.querySelector("input")!;
    const cascade = generateSelectorCascade(input, document);

    expect(cascade.map((c) => c.strategy)).toEqual([
      "testid",
      "id",
      "name",
      "aria",
      "css",
      "xpath",
    ]);
    expect(cascade[0].value).toBe('[data-testid="email-input"]');
    expect(cascade[1].value).toBe("#email");
    expect(cascade[2].value).toBe('input[name="user_email"]');
    expect(cascade[3].value).toBe('input[aria-label="Correo electronico"]');
  });

  it("skips duplicate id/name/aria and still builds unique css and xpath", () => {
    document.body.innerHTML = `
      <div class="list">
        <button name="row-action">Uno</button>
        <button name="row-action">Dos</button>
      </div>
    `;

    const secondButton = document.querySelectorAll("button")[1];
    const cascade = generateSelectorCascade(secondButton, document);

    expect(cascade.some((c) => c.strategy === "name")).toBe(false);
    const css = cascade.find((c) => c.strategy === "css");
    const xpath = cascade.find((c) => c.strategy === "xpath");
    expect(css).toBeDefined();
    expect(document.querySelectorAll(css!.value)).toHaveLength(1);
    expect(document.querySelector(css!.value)?.textContent).toBe("Dos");
    expect(xpath?.value).toContain("/button[2]");
  });
});
