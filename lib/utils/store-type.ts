export type StoreType = "independent" | "chain" | "online";

export const STORE_TYPE_OPTIONS: ReadonlyArray<{
  value: StoreType;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: "independent",
    label: "Independent",
    shortLabel: "Independent",
    description: "Brick-and-mortar indie or local/regional multi-branch bookshop",
  },
  {
    value: "chain",
    label: "National Chain",
    shortLabel: "National Chains",
    description: "Major/corporate chain (e.g. Barnes & Noble, B. Dalton, Waldenbooks)",
  },
  {
    value: "online",
    label: "Online-Only",
    shortLabel: "Online-Only",
    description: "Online retailer with no physical storefront (e.g. Bookshop.org)",
  },
];

export function normalizeStoreType(raw?: string | null): StoreType {
  if (raw === "chain" || raw === "online" || raw === "independent") {
    return raw;
  }
  return "independent";
}

export function formatBookstoreLocation(store: {
  storeType?: string | null;
  city?: string | null;
  stateProvince?: string | null;
  country?: string | null;
}): string {
  const type = normalizeStoreType(store.storeType);
  if (type === "online") {
    return "Online Only";
  }

  const cleanCity = (store.city || "").trim();
  const cleanState = (store.stateProvince || "").trim();
  const cleanCountry = (store.country || "").trim();

  if (type === "chain" && !cleanCity && !cleanState) {
    return cleanCountry && cleanCountry !== "United States"
      ? `National Chain (${cleanCountry})`
      : "National / Brand-Wide";
  }

  const parts = [cleanCity, cleanState, cleanCountry].filter(Boolean);
  if (parts.length > 0) {
    return parts.join(", ");
  }

  return type === "chain" ? "National / Brand-Wide" : "Location Unknown";
}

export function shouldShowStoreMap(store: {
  storeType?: string | null;
  city?: string | null;
  streetAddress?: string | null;
  locations?: string | null;
}): boolean {
  const type = normalizeStoreType(store.storeType);
  if (type === "online") return false;

  if (type === "chain") {
    const hasCity = Boolean(store.city && store.city.trim());
    const hasStreet = Boolean(store.streetAddress && store.streetAddress.trim());
    let hasLocations = false;
    if (store.locations) {
      try {
        const parsed = JSON.parse(store.locations);
        if (
          Array.isArray(parsed) &&
          parsed.some((l: any) => l?.streetAddress?.trim() || l?.city?.trim())
        ) {
          hasLocations = true;
        }
      } catch {}
    }
    return hasCity || hasStreet || hasLocations;
  }

  return true;
}
