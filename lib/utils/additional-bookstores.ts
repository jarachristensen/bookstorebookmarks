/**
 * Utilities for storing and querying additional bookstore links on a single bookmark.
 * A bookmark always has one primary `bookstoreId` plus zero or more `additionalBookstoreIds`
 * stored as a JSON stringified array in `bookmarks.additional_bookstore_ids`.
 */

export function parseAdditionalBookstoreIds(
  raw?: string | string[] | null,
  excludePrimaryId?: string | null
): string[] {
  let list: unknown[] = [];

  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    } catch {
      return [];
    }
  } else {
    return [];
  }

  const seen = new Set<string>();
  const primary = excludePrimaryId?.trim() || null;
  const result: string[] = [];

  for (const item of list) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!id || id === primary || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }

  return result;
}

export function serializeAdditionalBookstoreIds(
  raw?: string | string[] | null,
  excludePrimaryId?: string | null
): string | null {
  const clean = parseAdditionalBookstoreIds(raw, excludePrimaryId);
  return clean.length > 0 ? JSON.stringify(clean) : null;
}

export function bookmarkBelongsToStore(
  bm: { bookstoreId: string; additionalBookstoreIds?: string | null },
  storeId: string
): boolean {
  if (bm.bookstoreId === storeId) return true;
  return parseAdditionalBookstoreIds(bm.additionalBookstoreIds, bm.bookstoreId).includes(storeId);
}
