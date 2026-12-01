/**
 * Safely parses `tradePhotos` (stored as a JSON string array in DB or passed as string[])
 * into a clean array of non-empty image URLs.
 */
export function parseTradePhotos(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((u): u is string => typeof u === "string" && u.trim().length > 0);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((u): u is string => typeof u === "string" && u.trim().length > 0);
      }
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Serializes a list of trade photo URLs to a nullable JSON string for database storage.
 */
export function serializeTradePhotos(raw?: string | string[] | null): string | null {
  const cleaned = parseTradePhotos(raw);
  return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
}
