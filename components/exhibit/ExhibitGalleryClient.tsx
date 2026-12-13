"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { BookmarkWithDetails } from "@/lib/db/queries";
import { RisographHero } from "@/components/home/RisographHero";
import { BookmarkPaperSpread } from "@/components/home/BookmarkPaperSpread";
import { BookmarkInspector } from "./BookmarkInspector";
import { BookstoreDossier } from "./BookstoreDossier";
import { normalizeStoreType } from "@/lib/utils/store-type";
import { motion, AnimatePresence } from "framer-motion";

export interface FilterOptions {
  cities: string[];
  states?: string[];
  countries?: string[];
  eras: { label: string; value: string }[];
  specialties: string[];
}

export interface ExhibitGalleryClientProps {
  initialBookmarks: BookmarkWithDetails[];
  filterOptions: FilterOptions;
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function ExhibitGalleryClient({
  initialBookmarks,
  filterOptions,
}: ExhibitGalleryClientProps) {
  // Randomize bookmark order on initial page refresh in browser
  const [shuffledBookmarks, setShuffledBookmarks] = useState<BookmarkWithDetails[]>(() =>
    process.env.NODE_ENV === "test" ? initialBookmarks : shuffleArray(initialBookmarks)
  );

  useEffect(() => {
    if (process.env.NODE_ENV !== "test") {
      setShuffledBookmarks(shuffleArray(initialBookmarks));
    }
  }, [initialBookmarks]);

  // Filter States
  const [storeTypeFilter, setStoreTypeFilter] = useState<"independent" | "chain" | "online" | "all">("independent");
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("all");
  const [state, setState] = useState("all");
  const [city, setCity] = useState("all");
  const [era, setEra] = useState("all");
  const [status, setStatus] = useState<"all" | "open" | "historic">("all");

  // Counts by Store Type for one-click pill bar
  const storeTypeCounts = useMemo(() => {
    let independent = 0;
    let chain = 0;
    let online = 0;
    for (const bm of initialBookmarks) {
      const t = normalizeStoreType(bm.bookstore?.storeType);
      if (t === "chain") chain++;
      else if (t === "online") online++;
      else independent++;
    }
    return {
      independent,
      chain,
      online,
      all: initialBookmarks.length,
    };
  }, [initialBookmarks]);

  const isSearching = search.trim() !== "";

  // Modal / Selection States
  const [inspectingBookmark, setInspectingBookmark] = useState<BookmarkWithDetails | null>(null);
  const [dossierBookmark, setDossierBookmark] = useState<BookmarkWithDetails | null>(null);

  // Manual Shuffle / Randomize
  const handleShuffle = useCallback(() => {
    setShuffledBookmarks(shuffleArray(initialBookmarks));
  }, [initialBookmarks]);

  // Unique bookstores count (primary + additionally linked stores)
  const totalBookstores = useMemo(() => {
    const storeIds = new Set<string>();
    for (const b of initialBookmarks) {
      if (b.bookstoreId) storeIds.add(b.bookstoreId);
      for (const extra of b.additionalBookstores || []) {
        if (extra?.id) storeIds.add(extra.id);
      }
    }
    return storeIds.size;
  }, [initialBookmarks]);

  // Dynamic available states based on selected country
  const availableStates = useMemo(() => {
    const set = new Set<string>();
    initialBookmarks.forEach((bm) => {
      const linkedStores = [bm.bookstore, ...(bm.additionalBookstores || [])].filter(Boolean);
      for (const s of linkedStores) {
        const matchCountry =
          country === "all" || s?.country?.toLowerCase() === country.toLowerCase();
        if (matchCountry && s?.stateProvince) {
          set.add(s.stateProvince);
        }
      }
    });
    if (set.size === 0 && filterOptions.states) {
      filterOptions.states.forEach((s) => set.add(s));
    }
    return Array.from(set).sort();
  }, [initialBookmarks, filterOptions.states, country]);

  // Dynamic available cities based on selected country and state
  const availableCities = useMemo(() => {
    const set = new Set<string>();
    initialBookmarks.forEach((bm) => {
      const linkedStores = [bm.bookstore, ...(bm.additionalBookstores || [])].filter(Boolean);
      for (const s of linkedStores) {
        const matchCountry =
          country === "all" || s?.country?.toLowerCase() === country.toLowerCase();
        const matchState =
          state === "all" || s?.stateProvince?.toLowerCase() === state.toLowerCase();
        if (matchCountry && matchState && s?.city) {
          set.add(s.city);
        }
      }
    });
    return Array.from(set).sort();
  }, [initialBookmarks, country, state]);

  // Filter Logic (Evaluated against the randomized collection)
  const filteredBookmarks = useMemo(() => {
    const searching = search.trim() !== "";
    return shuffledBookmarks.filter((bm) => {
      const linkedStores = [bm.bookstore, ...(bm.additionalBookstores || [])].filter(Boolean);

      // 0. Store Type filter (automatically bypassed during search so all store types are searchable)
      if (!searching && storeTypeFilter !== "all") {
        const matchesType = linkedStores.some(
          (s) => normalizeStoreType(s?.storeType) === storeTypeFilter
        );
        if (!matchesType) {
          return false;
        }
      }

      // 1. Search query across title, bookstore name, former names, and location (excluding provenance notes & story blurbs)
      if (searching) {
        const q = search.toLowerCase().trim();
        const matchTitle = bm.title.toLowerCase().includes(q);
        const matchAnyStore = linkedStores.some(
          (s) =>
            s?.name.toLowerCase().includes(q) ||
            s?.formerNames?.toLowerCase().includes(q) ||
            s?.city?.toLowerCase().includes(q) ||
            s?.stateProvince?.toLowerCase().includes(q) ||
            s?.country?.toLowerCase().includes(q)
        );

        if (!matchTitle && !matchAnyStore) {
          return false;
        }
      }

      // 2. Country filter
      if (
        country !== "all" &&
        !linkedStores.some((s) => s?.country?.toLowerCase() === country.toLowerCase())
      ) {
        return false;
      }

      // 3. State filter
      if (
        state !== "all" &&
        !linkedStores.some((s) => s?.stateProvince?.toLowerCase() === state.toLowerCase())
      ) {
        return false;
      }

      // 4. City filter
      if (city !== "all" && !linkedStores.some((s) => s?.city === city)) {
        return false;
      }

      // 5. Status filter (open vs historic/closed)
      if (status === "open" && !linkedStores.some((s) => s?.isStillOperating)) {
        return false;
      }
      if (status === "historic" && !linkedStores.some((s) => !s?.isStillOperating)) {
        return false;
      }

      // 6. Era filter
      if (era !== "all" && bm.yearProduced) {
        const yr = bm.yearProduced;
        if (era === "pre-1970" && yr >= 1970) return false;
        if (era === "1970s" && (yr < 1970 || yr > 1979)) return false;
        if (era === "1980s" && (yr < 1980 || yr > 1989)) return false;
        if (era === "1990s" && (yr < 1990 || yr > 1999)) return false;
        if (era === "2000s" && (yr < 2000 || yr > 2009)) return false;
        if (era === "2010s-present" && yr < 2010) return false;
      }

      return true;
    });
  }, [shuffledBookmarks, storeTypeFilter, search, country, state, city, era, status]);

  // Handlers for filter controls
  const handleSearchChange = (val: string) => setSearch(val);
  const handleCountryChange = (val: string) => {
    setCountry(val);
    setState("all");
    setCity("all");
  };
  const handleStateChange = (val: string) => {
    setState(val);
    setCity("all");
  };
  const handleCityChange = (val: string) => setCity(val);
  const handleEraChange = (val: string) => setEra(val);
  const handleStatusChange = (val: "all" | "open" | "historic") => setStatus(val);

  const handleResetFilters = () => {
    setStoreTypeFilter("independent");
    setSearch("");
    setCountry("all");
    setState("all");
    setCity("all");
    setEra("all");
    setStatus("all");
  };

  // Lock body scroll when modal or drawer is open
  useEffect(() => {
    if (inspectingBookmark || dossierBookmark) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [inspectingBookmark, dossierBookmark]);

  return (
    <div className="space-y-1 sm:space-y-2">
      {/* Risograph Split 2-Column Hero Masthead */}
      <RisographHero
        totalBookstores={totalBookstores}
        totalBookmarks={initialBookmarks.length}
        search={search}
        onSearchChange={handleSearchChange}
        country={country}
        onCountryChange={handleCountryChange}
        countries={filterOptions.countries || []}
        state={state}
        onStateChange={handleStateChange}
        states={availableStates}
        city={city}
        onCityChange={handleCityChange}
        cities={availableCities}
        era={era}
        onEraChange={handleEraChange}
        eras={filterOptions.eras}
        status={status}
        onStatusChange={handleStatusChange}
        onShuffle={handleShuffle}
      />

      {/* Store Type Filter Pills (Independent default; bypassed when searching) */}
      <div
        role="tablist"
        aria-label="Filter bookmarks by bookstore type"
        className="flex flex-wrap items-center justify-between gap-2 px-1 py-2"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "independent", label: "Independent", count: storeTypeCounts.independent },
              { id: "chain", label: "National Chains", count: storeTypeCounts.chain },
              { id: "online", label: "Online-Only", count: storeTypeCounts.online },
              { id: "all", label: "All", count: storeTypeCounts.all },
            ] as const
          ).map((pill) => {
            const isActive = !isSearching && storeTypeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setStoreTypeFilter(pill.id);
                  if (isSearching) setSearch("");
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-serif font-semibold transition-all cursor-pointer border ${
                  isActive
                    ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                    : "bg-white text-stone-700 border-[#E8E2D5] hover:border-stone-400 hover:bg-[#FAF8F5]"
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? "bg-white/20 text-amber-200"
                      : "bg-[#FAF8F5] text-stone-500 border border-[#E8E2D5]"
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        {isSearching && (
          <span className="text-[11px] font-mono text-[#2563EB] bg-[#2563EB]/10 border border-[#2563EB]/25 px-2.5 py-1 rounded-full">
            Searching all store types
          </span>
        )}
      </div>

      {/* Dense Minimalist Bookmark Paper Spread Grid */}
      <BookmarkPaperSpread
        bookmarks={filteredBookmarks}
        onInspectBookmark={(bm) => setInspectingBookmark(bm)}
        onResetFilters={handleResetFilters}
      />

      {/* Modal Inspector View with 3D Flip (Mobile & Desktop Responsive) */}
      <AnimatePresence>
        {inspectingBookmark && (
          <div
            data-testid="bookmark-inspector-backdrop"
            onClick={() => setInspectingBookmark(null)}
            className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-md p-2 sm:p-6 lg:p-8 flex items-start sm:items-center justify-center min-h-screen cursor-pointer"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-full max-w-5xl my-auto py-4"
            >
              <BookmarkInspector
                bookmark={inspectingBookmark}
                onClose={() => setInspectingBookmark(null)}
                onOpenDossier={() => {
                  const target = inspectingBookmark;
                  setInspectingBookmark(null);
                  setDossierBookmark(target);
                }}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Slide-over Bookstore Dossier */}
      <AnimatePresence>
        {dossierBookmark && (
          <BookstoreDossier
            bookmark={dossierBookmark}
            allBookmarks={initialBookmarks}
            onClose={() => setDossierBookmark(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
