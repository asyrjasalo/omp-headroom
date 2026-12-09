import { describe, expect, test } from "bun:test";

import { RETRIEVE_QUERY_MAX_LINES, stringifyRetrieveResult } from "../src/tools.ts";

const original = "alpha one\nbeta two\nALPHA three\ngamma four\n";

describe("headroom_retrieve query filter", () => {
  test("returns only matching lines with 1-based line numbers, case-insensitive", () => {
    const text = stringifyRetrieveResult({ original_content: original }, "abc", false, "alpha");
    expect(text).toContain("hash=abc");
    expect(text.endsWith("1: alpha one\n3: ALPHA three")).toBe(true);
  });

  test("returns the full body when query is missing or blank", () => {
    expect(
      stringifyRetrieveResult({ original_content: original }, "abc", false, undefined),
    ).toEndWith(original);
    expect(stringifyRetrieveResult({ original_content: original }, "abc", false, "  ")).toEndWith(
      original,
    );
  });

  test("reports when nothing matches instead of dumping the original", () => {
    const text = stringifyRetrieveResult({ original_content: original }, "abc", false, "zzz");
    expect(text).toContain('no lines match "zzz" in 5 lines');
    expect(text).not.toContain("alpha one");
  });

  test("caps matching lines and states the true match count", () => {
    const lines = Array.from({ length: RETRIEVE_QUERY_MAX_LINES + 5 }, (_, i) => `hit ${i}`);
    const text = stringifyRetrieveResult(
      { original_content: lines.join("\n") },
      "abc",
      false,
      "hit",
    );
    expect(text).toContain(
      `[showing ${RETRIEVE_QUERY_MAX_LINES} of ${RETRIEVE_QUERY_MAX_LINES + 5} matching lines]`,
    );
    expect(text).toContain(`\n200: hit 199`);
    expect(text).not.toContain("hit 200\n");
  });
});
