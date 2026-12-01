import { describe, it, expect } from "vitest";
import {
  US_STATES,
  normalizeUSState,
  computeMissingUSStates,
} from "@/lib/utils/us-states";

describe("US States Normalization & Missing States", () => {
  it("contains all 50 US states", () => {
    expect(US_STATES).toHaveLength(50);
  });

  it("normalizes full names and 2-letter postal abbreviations", () => {
    expect(normalizeUSState("CA")).toBe("California");
    expect(normalizeUSState("ca.")).toBe("California");
    expect(normalizeUSState("  new york ")).toBe("New York");
    expect(normalizeUSState("OR")).toBe("Oregon");
    expect(normalizeUSState("PA")).toBe("Pennsylvania");
    expect(normalizeUSState("Ontario")).toBeNull();
    expect(normalizeUSState("DC")).toBeNull();
    expect(normalizeUSState("")).toBeNull();
    expect(normalizeUSState(null)).toBeNull();
  });

  it("computes missing and represented states accurately", () => {
    const result = computeMissingUSStates([
      "CA",
      "California", // duplicate
      "Oregon",
      "ny",
      "Ontario", // non-US
      null,
    ]);

    expect(result.totalStates).toBe(50);
    expect(result.representedStates).toEqual(["California", "New York", "Oregon"]);
    expect(result.missingStates).toHaveLength(47);
    expect(result.missingStates).not.toContain("California");
    expect(result.missingStates).not.toContain("New York");
    expect(result.missingStates).not.toContain("Oregon");
    expect(result.missingStates).toContain("Alaska");
    expect(result.missingStates).toContain("Wyoming");
  });

  it("returns 0 missing states when all 50 states are represented", () => {
    const allCodes = US_STATES.map((s) => s.code);
    const result = computeMissingUSStates(allCodes);
    expect(result.missingStates).toHaveLength(0);
    expect(result.representedStates).toHaveLength(50);
  });
});
