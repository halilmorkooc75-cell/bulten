import { describe, expect, it } from "vitest";
import { excerpt } from "../src/pipeline/fallback";

describe("excerpt", () => {
  it("strips HTML and entities", () => {
    expect(excerpt("<p>Hello&nbsp;<b>world</b> &amp; more</p>")).toBe("Hello world & more");
  });

  it("cuts long text at a sentence boundary", () => {
    const text = `${"a".repeat(250)}. ${"b".repeat(300)}.`;
    expect(excerpt(text)).toBe(`${"a".repeat(250)}.`);
  });

  it("cuts at a word boundary when there is no early sentence end", () => {
    const text = `${"word ".repeat(100)}`;
    const out = excerpt(text, 50);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(51);
  });

  it("returns an empty string for missing content", () => {
    expect(excerpt(null)).toBe("");
  });
});
