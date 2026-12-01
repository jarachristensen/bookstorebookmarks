import { describe, it, expect, beforeEach } from "vitest";
import {
  reconcileTradeCart,
  loadTradeCart,
  saveTradeCart,
  clearTradeCart,
  BAZAAR_CART_STORAGE_KEY,
  OTHER_BOOKMARKS_CART_STORAGE_KEY,
} from "@/lib/utils/trade-cart";

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

describe("Persistent Trade Cart Utility", () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    window.localStorage.clear();
  });

  it("reconciles saved selections against live stock, dropping sold-out items and clamping quantities", () => {
    const inventory = [
      { id: "bm-1", tradeQuantity: 3 },
      { id: "bm-2", tradeQuantity: 0 }, // sold out
      { id: "bm-3", tradeQuantity: 2 },
    ];

    const reconciled = reconcileTradeCart(
      {
        selectedIds: ["bm-1", "bm-2", "bm-3", "bm-deleted", "bm-1"],
        quantities: { "bm-1": 2, "bm-2": 1, "bm-3": 5 },
      },
      inventory
    );

    expect(reconciled.selectedIds).toEqual(["bm-1", "bm-3"]);
    expect(reconciled.quantities).toEqual({ "bm-1": 2, "bm-3": 2 });
  });

  it("saves, loads, and clears separate carts for Bazaar and Other Bookmarks", () => {
    const bazaarInventory = [
      { id: "store-bm-1", tradeQuantity: 4 },
      { id: "store-bm-2", tradeQuantity: 1 },
    ];
    const otherInventory = [
      { id: "other-bm-1", tradeQuantity: 3 },
    ];

    saveTradeCart(BAZAAR_CART_STORAGE_KEY, {
      selectedIds: ["store-bm-1"],
      quantities: { "store-bm-1": 3 },
    });
    saveTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY, {
      selectedIds: ["other-bm-1"],
      quantities: { "other-bm-1": 2 },
    });

    expect(loadTradeCart(BAZAAR_CART_STORAGE_KEY, bazaarInventory)).toEqual({
      selectedIds: ["store-bm-1"],
      quantities: { "store-bm-1": 3 },
    });
    expect(loadTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY, otherInventory)).toEqual({
      selectedIds: ["other-bm-1"],
      quantities: { "other-bm-1": 2 },
    });

    clearTradeCart(BAZAAR_CART_STORAGE_KEY);
    expect(loadTradeCart(BAZAAR_CART_STORAGE_KEY, bazaarInventory)).toEqual({
      selectedIds: [],
      quantities: {},
    });
    // Other bookmarks cart stays intact
    expect(loadTradeCart(OTHER_BOOKMARKS_CART_STORAGE_KEY, otherInventory)).toEqual({
      selectedIds: ["other-bm-1"],
      quantities: { "other-bm-1": 2 },
    });
  });
});
