export interface SavedTradeCart {
  selectedIds: string[];
  quantities: Record<string, number>;
}

export const BAZAAR_CART_STORAGE_KEY = "bazaar_trade_cart_v1";
export const OTHER_BOOKMARKS_CART_STORAGE_KEY = "other_bookmarks_trade_cart_v1";

/**
 * Parses and reconciles a saved trade cart against current live stock.
 * Drops IDs that are no longer available (tradeQuantity <= 0 or missing)
 * and clamps quantities to [1, availableQuantity].
 */
export function reconcileTradeCart(
  saved: SavedTradeCart | null | undefined,
  inventory: Array<{ id: string; tradeQuantity?: number | null }>
): SavedTradeCart {
  if (!saved || !Array.isArray(saved.selectedIds)) {
    return { selectedIds: [], quantities: {} };
  }

  const stockMap = new Map<string, number>();
  for (const item of inventory) {
    stockMap.set(item.id, Math.max(0, Number(item.tradeQuantity ?? 0)));
  }

  const seen = new Set<string>();
  const selectedIds: string[] = [];
  const quantities: Record<string, number> = {};

  for (const id of saved.selectedIds) {
    if (typeof id !== "string" || seen.has(id)) continue;
    const available = stockMap.get(id) ?? 0;
    if (available <= 0) continue;

    seen.add(id);
    selectedIds.push(id);
    const rawQty = Number(saved.quantities?.[id] ?? 1);
    const clampedQty = Math.min(Math.max(1, Number.isFinite(rawQty) ? Math.floor(rawQty) : 1), available);
    quantities[id] = clampedQty;
  }

  return { selectedIds, quantities };
}

export function loadTradeCart(
  storageKey: string,
  inventory: Array<{ id: string; tradeQuantity?: number | null }>
): SavedTradeCart {
  if (typeof window === "undefined") {
    return { selectedIds: [], quantities: {} };
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { selectedIds: [], quantities: {} };
    const parsed = JSON.parse(raw) as SavedTradeCart;
    return reconcileTradeCart(parsed, inventory);
  } catch {
    return { selectedIds: [], quantities: {} };
  }
}

export function saveTradeCart(storageKey: string, cart: SavedTradeCart): void {
  if (typeof window === "undefined") return;
  try {
    if (cart.selectedIds.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(cart));
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function clearTradeCart(storageKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage errors
  }
}
