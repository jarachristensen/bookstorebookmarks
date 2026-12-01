export const US_STATES: ReadonlyArray<{ code: string; name: string }> = [
  { code: "AL", name: "Alabama" },
  { code: "AK", name: "Alaska" },
  { code: "AZ", name: "Arizona" },
  { code: "AR", name: "Arkansas" },
  { code: "CA", name: "California" },
  { code: "CO", name: "Colorado" },
  { code: "CT", name: "Connecticut" },
  { code: "DE", name: "Delaware" },
  { code: "FL", name: "Florida" },
  { code: "GA", name: "Georgia" },
  { code: "HI", name: "Hawaii" },
  { code: "ID", name: "Idaho" },
  { code: "IL", name: "Illinois" },
  { code: "IN", name: "Indiana" },
  { code: "IA", name: "Iowa" },
  { code: "KS", name: "Kansas" },
  { code: "KY", name: "Kentucky" },
  { code: "LA", name: "Louisiana" },
  { code: "ME", name: "Maine" },
  { code: "MD", name: "Maryland" },
  { code: "MA", name: "Massachusetts" },
  { code: "MI", name: "Michigan" },
  { code: "MN", name: "Minnesota" },
  { code: "MS", name: "Mississippi" },
  { code: "MO", name: "Missouri" },
  { code: "MT", name: "Montana" },
  { code: "NE", name: "Nebraska" },
  { code: "NV", name: "Nevada" },
  { code: "NH", name: "New Hampshire" },
  { code: "NJ", name: "New Jersey" },
  { code: "NM", name: "New Mexico" },
  { code: "NY", name: "New York" },
  { code: "NC", name: "North Carolina" },
  { code: "ND", name: "North Dakota" },
  { code: "OH", name: "Ohio" },
  { code: "OK", name: "Oklahoma" },
  { code: "OR", name: "Oregon" },
  { code: "PA", name: "Pennsylvania" },
  { code: "RI", name: "Rhode Island" },
  { code: "SC", name: "South Carolina" },
  { code: "SD", name: "South Dakota" },
  { code: "TN", name: "Tennessee" },
  { code: "TX", name: "Texas" },
  { code: "UT", name: "Utah" },
  { code: "VT", name: "Vermont" },
  { code: "VA", name: "Virginia" },
  { code: "WA", name: "Washington" },
  { code: "WV", name: "West Virginia" },
  { code: "WI", name: "Wisconsin" },
  { code: "WY", name: "Wyoming" },
];

const STATE_LOOKUP = new Map<string, string>();
for (const state of US_STATES) {
  STATE_LOOKUP.set(state.code.toLowerCase(), state.name);
  STATE_LOOKUP.set(state.name.toLowerCase(), state.name);
}

/**
 * Normalizes a US state name or 2-letter postal abbreviation (e.g. "CA", "ca.", "California")
 * to its canonical full state name, or returns null if it is not one of the 50 US states.
 */
export function normalizeUSState(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (!cleaned) return null;
  return STATE_LOOKUP.get(cleaned) ?? null;
}

export interface MissingUSStatesResult {
  representedStates: string[];
  missingStates: string[];
  totalStates: number;
}

/**
 * Given a list of raw stateProvince values from US bookstores that have at least
 * one bookmark in the archive, returns sorted lists of represented and missing US states.
 */
export function computeMissingUSStates(
  rawStateValues: Array<string | null | undefined>
): MissingUSStatesResult {
  const representedSet = new Set<string>();
  for (const raw of rawStateValues) {
    const canonical = normalizeUSState(raw);
    if (canonical) {
      representedSet.add(canonical);
    }
  }

  const allStateNames = US_STATES.map((s) => s.name);
  const representedStates = allStateNames.filter((name) => representedSet.has(name));
  const missingStates = allStateNames.filter((name) => !representedSet.has(name));

  return {
    representedStates,
    missingStates,
    totalStates: US_STATES.length,
  };
}
