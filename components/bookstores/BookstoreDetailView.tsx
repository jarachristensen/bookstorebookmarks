"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookstoreWithDetails, BookmarkWithDetails } from "@/lib/db/queries";
import { ArchivalMedia, Bookmark } from "@/db/schema";
import { sortMediaByMostRecent } from "@/lib/utils/clipping-parser";
import { BookmarkInspector } from "@/components/exhibit/BookmarkInspector";
import { BookmarkZoomLightbox } from "@/components/exhibit/BookmarkZoomLightbox";
import { BookstoreVerticalTimeline } from "@/components/bookstores/BookstoreVerticalTimeline";
import { BookstoreGoogleMap } from "@/components/bookstores/BookstoreGoogleMap";
import { BookstoreCard } from "@/components/bookstores/BookstoreCard";
import { isBookmarkLandscape } from "@/components/home/BookmarkPaperSpread";
import {
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Building2,
  Globe,
  History,
  Newspaper,
  Camera,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { MarkdownRenderer } from "@/components/exhibit/MarkdownRenderer";
import {
  resolveStorefrontImage,
  DEFAULT_STOREFRONT_IMAGE,
} from "@/lib/utils/storefront";
import {
  formatBookstoreLocation,
  normalizeStoreType,
  shouldShowStoreMap,
} from "@/lib/utils/store-type";
import { cleanHistoricalBlurb } from "@/lib/utils/blurb";

export interface BookstoreDetailViewProps {
  bookstore: BookstoreWithDetails;
  availableStorefronts?: string[];
}

type DetailTab = "story" | "timeline" | "photos" | "map";

/**
 * Filter out raw filenames from display captions.
 */
function getCleanCaption(caption?: string | null): string | null {
  if (!caption) return null;
  const trimmed = caption.trim();
  if (
    /\.(png|jpe?g|webp|gif|svg)$/i.test(trimmed) ||
    trimmed.startsWith("media-") ||
    trimmed.toLowerCase().startsWith("untitled") ||
    trimmed === "Archival Press Clipping" ||
    trimmed === "Historic Photo" ||
    trimmed === "Storefront Photo"
  ) {
    return null;
  }
  return trimmed;
}

export function BookstoreDetailView({
  bookstore,
  availableStorefronts,
}: BookstoreDetailViewProps) {
  const [selectedBookmark, setSelectedBookmark] = useState<BookmarkWithDetails | null>(null);
  const [selectedLightboxMedia, setSelectedLightboxMedia] = useState<ArchivalMedia | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<DetailTab>("timeline");

  // Runtime natural aspect-ratio detection for horizontal vs vertical bookmarks
  const [detectedLandscapeIds, setDetectedLandscapeIds] = useState<Set<string>>(() => new Set());
  const [detectedPortraitIds, setDetectedPortraitIds] = useState<Set<string>>(() => new Set());

  const storeType = normalizeStoreType(bookstore.storeType);
  const showMap = shouldShowStoreMap(bookstore);
  const formattedLocation = formatBookstoreLocation(bookstore);
  const cleanedBlurb = useMemo(
    () => cleanHistoricalBlurb(bookstore.historicalBlurb),
    [bookstore.historicalBlurb]
  );

  // Diecut storefront cutout for Story tab
  const initialCutout = resolveStorefrontImage(bookstore, availableStorefronts);
  const [cutoutSrc, setCutoutSrc] = useState(initialCutout);
  const [cutoutError, setCutoutError] = useState(false);
  const hasAuthenticCutout =
    !cutoutError && cutoutSrc !== DEFAULT_STOREFRONT_IMAGE;

  // Helper to identify directory cutout images that belong only on directory/story cutout view
  const isDirectoryCutout = (m: ArchivalMedia) =>
    Boolean(m.imageUrl?.startsWith("/images/storefronts/"));

  // Split media into newspaper clippings and authentic photos
  const newspaperClippings = useMemo(
    () =>
      bookstore.archivalMedia.filter(
        (m) =>
          (m.mediaType === "newspaper" ||
            (!m.isStorefront &&
              m.mediaType !== "photo" &&
              m.mediaTag !== "interior" &&
              m.mediaTag !== "storefront")) &&
          !isDirectoryCutout(m)
      ),
    [bookstore.archivalMedia]
  );

  const rawPhotos = useMemo(
    () =>
      bookstore.archivalMedia.filter(
        (m) =>
          (m.mediaType === "photo" ||
            m.mediaTag === "interior" ||
            m.mediaTag === "storefront") &&
          !isDirectoryCutout(m)
      ),
    [bookstore.archivalMedia]
  );

  const storefrontPhotos = useMemo(() => sortMediaByMostRecent(rawPhotos), [rawPhotos]);
  const currentPhoto = storefrontPhotos[activePhotoIdx] || storefrontPhotos[0] || null;
  const hasPhotosOrPress = storefrontPhotos.length > 0 || newspaperClippings.length > 0;

  // Parse locations, specialties, trivia
  const parsedLocations = useMemo(() => {
    try {
      if (bookstore.locations) {
        const parsed = JSON.parse(bookstore.locations);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }, [bookstore.locations]);

  const parsedSpecialties = useMemo(() => {
    try {
      if (bookstore.specialties) {
        const parsed = JSON.parse(bookstore.specialties);
        if (Array.isArray(parsed)) return parsed.filter(Boolean) as string[];
      }
    } catch {}
    return [];
  }, [bookstore.specialties]);

  const parsedTrivia = useMemo(() => {
    try {
      if (bookstore.notablePatronsTrivia) {
        const parsed = JSON.parse(bookstore.notablePatronsTrivia);
        if (Array.isArray(parsed)) return parsed.filter(Boolean) as string[];
      }
    } catch {}
    return [];
  }, [bookstore.notablePatronsTrivia]);

  const hasSisterStores = Boolean(
    bookstore.flagshipStore || (bookstore.branches && bookstore.branches.length > 0)
  );
  const hasMultipleLocations = hasSisterStores || parsedLocations.length > 1;
  const showMapOrLocationsTab = showMap || hasSisterStores;
  const mapTabLabel = !showMap
    ? "Locations"
    : hasMultipleLocations
      ? "Map & Locations"
      : "Map";

  // Separate portrait & horizontal bookmarks so horizontal bookmarks span full ribbon width
  const { portraitBookmarks, landscapeBookmarks } = useMemo(() => {
    const portrait: BookstoreWithDetails["bookmarks"] = [];
    const landscape: BookstoreWithDetails["bookmarks"] = [];
    for (const bm of bookstore.bookmarks) {
      const bmWithStore: BookmarkWithDetails = { ...bm, bookstore };
      if (isBookmarkLandscape(bmWithStore, detectedLandscapeIds, detectedPortraitIds)) {
        landscape.push(bm);
      } else {
        portrait.push(bm);
      }
    }
    return { portraitBookmarks: portrait, landscapeBookmarks: landscape };
  }, [bookstore, detectedLandscapeIds, detectedPortraitIds]);

  const handleBookmarkImageLoad = (
    bmId: string,
    e: React.SyntheticEvent<HTMLImageElement>
  ) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    if (ratio >= 1.15) {
      setDetectedLandscapeIds((prev) => {
        if (prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.add(bmId);
        return next;
      });
      setDetectedPortraitIds((prev) => {
        if (!prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.delete(bmId);
        return next;
      });
    } else if (ratio < 1.05) {
      setDetectedPortraitIds((prev) => {
        if (prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.add(bmId);
        return next;
      });
      setDetectedLandscapeIds((prev) => {
        if (!prev.has(bmId)) return prev;
        const next = new Set(prev);
        next.delete(bmId);
        return next;
      });
    }
  };

  const nextPhoto = () => {
    if (storefrontPhotos.length > 1) {
      setActivePhotoIdx((prev) => (prev + 1) % storefrontPhotos.length);
    }
  };

  const prevPhoto = () => {
    if (storefrontPhotos.length > 1) {
      setActivePhotoIdx(
        (prev) => (prev - 1 + storefrontPhotos.length) % storefrontPhotos.length
      );
    }
  };

  const yearsDisplay = `${bookstore.yearOpened}–${
    bookstore.isStillOperating ? "Present" : bookstore.yearClosed || "Closed"
  }`;

  const tabs: Array<{
    id: DetailTab;
    label: string;
    onBg: string;
    onText: string;
    offBg: string;
    offText: string;
    rotate: string;
  }> = [
    {
      id: "timeline",
      label: "Timeline",
      onBg: "#1276C8",
      onText: "#FFFFFF",
      offBg: "#DCEEFB",
      offText: "#0E5A99",
      rotate: "-rotate-1",
    },
    {
      id: "story",
      label: "Story",
      onBg: "#F22C85",
      onText: "#FFFFFF",
      offBg: "#FCE0ED",
      offText: "#B81961",
      rotate: "rotate-1",
    },
    ...(hasPhotosOrPress
      ? [
          {
            id: "photos" as const,
            label: "Photos & Press",
            onBg: "#F7C600",
            onText: "#1C1917",
            offBg: "#FDF2C4",
            offText: "#8A6A00",
            rotate: "-rotate-[0.6deg]",
          },
        ]
      : []),
    ...(showMapOrLocationsTab
      ? [
          {
            id: "map" as const,
            label: mapTabLabel,
            onBg: "#16B81A",
            onText: "#FFFFFF",
            offBg: "#D8F6D9",
            offText: "#0E7A11",
            rotate: "rotate-[0.8deg]",
          },
        ]
      : []),
  ];

  // Ensure activeTab stays valid if data changes
  const effectiveTab = tabs.some((t) => t.id === activeTab) ? activeTab : "timeline";

  return (
    <div className="w-full space-y-8 relative">
      {/* Hidden SVG Wobble Filters for Authentic Hand-Inked Risograph Edges */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="riso-edge-detail" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence
              type="turbulence"
              baseFrequency="0.04"
              numOctaves="2"
              result="n"
              seed="5"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="n"
              scale="2"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <filter id="riso-soft-detail" x="-8%" y="-8%" width="116%" height="116%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.06"
              numOctaves="3"
              result="n"
              seed="9"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="n"
              scale="2.8"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* 1. Top Navigation Row */}
      <div className="flex items-center justify-between text-xs font-sans text-[#1276C8]">
        <Link
          href="/bookstores"
          className="inline-flex items-center gap-1.5 font-medium hover:text-[#F22C85] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Bookstores</span>
        </Link>

        {bookstore.websiteUrl && (
          <a
            href={bookstore.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium italic text-[#1276C8] hover:text-[#F22C85] transition-colors"
          >
            <span>Official Website</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {/* Subtle Flagship Notice Banner for Branch Locations */}
      {bookstore.flagshipStore && (
        <div className="px-4 py-3 riso-card-organic bg-amber-50/90 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="riso-mottle riso-pill px-2.5 py-0.5 text-[10px] font-mono font-bold bg-[#F7C600] text-stone-900 uppercase tracking-wider">
              Sister / Branch Store
            </span>
            <span className="text-xs font-serif text-stone-800">
              Part of the <strong>{bookstore.flagshipStore.name}</strong> family
              {bookstore.branchLabel ? ` (${bookstore.branchLabel})` : ""}.
            </span>
          </div>
          <Link
            href={`/bookstores/${bookstore.flagshipStore.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1276C8] text-white hover:bg-[#F22C85] transition-colors text-xs font-serif font-bold shrink-0"
          >
            <span>See Flagship Location</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      )}

      {/* Subtle Bookstore Lineage Banner (Preceded By / Succeeded By when sold & renamed) */}
      {(bookstore.predecessorStore ||
        (bookstore.successorStores && bookstore.successorStores.length > 0)) && (
        <div
          data-testid="bookstore-lineage-banner"
          className="px-4 py-3 riso-card-organic bg-white/80 border border-[#E8E2D5] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-serif text-stone-700"
        >
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 riso-pill text-[10px] font-mono font-bold bg-stone-900 text-amber-200 uppercase tracking-wider">
            <History className="w-3 h-3" />
            <span>Bookstore Lineage</span>
          </span>

          {bookstore.predecessorStore && (
            <Link
              href={`/bookstores/${bookstore.predecessorStore.id}`}
              className="inline-flex items-center gap-1.5 text-stone-800 hover:text-[#1276C8] transition-colors group"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#F22C85] group-hover:-translate-x-0.5 transition-transform" />
              <span>
                Formerly the site of{" "}
                <strong className="underline decoration-[#E8E2D5] group-hover:decoration-[#1276C8]">
                  {bookstore.predecessorStore.name}
                </strong>
                <span className="font-mono text-[11px] text-stone-500 ml-1">
                  ({bookstore.predecessorStore.yearOpened}–
                  {bookstore.predecessorStore.isStillOperating
                    ? "Present"
                    : bookstore.predecessorStore.yearClosed || "Closed"}
                  )
                </span>
              </span>
            </Link>
          )}

          {bookstore.predecessorStore &&
            bookstore.successorStores &&
            bookstore.successorStores.length > 0 && (
              <span className="text-stone-300 hidden sm:inline">·</span>
            )}

          {bookstore.successorStores?.map((succ) => (
            <Link
              key={succ.id}
              href={`/bookstores/${succ.id}`}
              className="inline-flex items-center gap-1.5 text-stone-800 hover:text-[#1276C8] transition-colors group"
            >
              <span>
                Succeeded by{" "}
                <strong className="underline decoration-[#E8E2D5] group-hover:decoration-[#1276C8]">
                  {succ.name}
                </strong>
                <span className="font-mono text-[11px] text-stone-500 ml-1">
                  ({succ.yearOpened}–
                  {succ.isStillOperating ? "Present" : succ.yearClosed || "Closed"})
                </span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#16B81A] group-hover:translate-x-0.5 transition-transform" />
            </Link>
          ))}
        </div>
      )}

      {/* 2. Homepage-Banner Inspired Masthead: Circular OPEN/CLOSED Stamp + Title-First Center Block */}
      <header className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-8">
        {/* Hand-Inked Circular Status Stamp (Green OPEN / Red CLOSED) */}
        <div
          className="riso-mottle shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center -rotate-12 select-none mix-blend-multiply"
          style={{
            background: bookstore.isStillOperating
              ? "rgba(22, 184, 26, 0.14)"
              : "rgba(220, 38, 38, 0.13)",
            border: `2.5px solid ${bookstore.isStillOperating ? "#16B81A" : "#DC2626"}`,
            filter: "url(#riso-edge-detail)",
          }}
          aria-label={bookstore.isStillOperating ? "Open" : "Closed"}
        >
          <div
            className="w-[54px] h-[54px] sm:w-[68px] sm:h-[68px] rounded-full flex items-center justify-center text-center"
            style={{
              border: `1.5px dashed ${bookstore.isStillOperating ? "#16B81A" : "#DC2626"}`,
            }}
          >
            {bookstore.isStillOperating ? (
              <span className="font-serif text-lg sm:text-xl font-black uppercase tracking-tight leading-none text-[#118C15]">
                OPEN
              </span>
            ) : (
              <span className="font-serif text-[13px] sm:text-[15px] font-black uppercase tracking-tight leading-none text-[#B91C1C]">
                CLOSED
              </span>
            )}
          </div>
        </div>

        {/* Center Masthead Block (Bookstore Name right at top, Location & Formerly left-aligned underneath) */}
        <div className="inline-flex flex-col items-start space-y-1.5 max-w-full">
          {/* Bookstore Name + Smaller Sticker Badge Beside It */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h1 className="font-serif text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.03] riso-banner-title">
              {bookstore.name}
            </h1>

            {bookstore.isFlagship && (
              <span
                className="riso-mottle riso-pill px-2 py-0.5 text-stone-900 font-mono font-bold uppercase text-[9.5px] rotate-2 inline-block self-center"
                style={{ background: "#F7C600" }}
              >
                ★ Flagship
              </span>
            )}

            {bookstore.branchLabel && !bookstore.isFlagship && (
              <span
                className="riso-mottle riso-pill px-2 py-0.5 text-stone-900 font-mono font-bold uppercase text-[9.5px] rotate-2 inline-block self-center"
                style={{ background: "#F7C600" }}
              >
                {bookstore.branchLabel}
              </span>
            )}

            {storeType === "chain" && (
              <span
                className="riso-mottle riso-pill px-2 py-0.5 text-stone-900 font-mono font-bold uppercase text-[9.5px] -rotate-1 inline-block self-center"
                style={{ background: "#F7C600" }}
              >
                NATIONAL CHAIN
              </span>
            )}

            {storeType === "online" && (
              <span
                className="riso-mottle riso-pill px-2 py-0.5 text-white font-mono font-bold uppercase text-[9.5px] rotate-1 inline-block self-center"
                style={{ background: "#1276C8" }}
              >
                ONLINE BOOKSTORE
              </span>
            )}
          </div>

          {/* Darker Location & Years Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-mono pt-0.5">
            <span className="inline-flex items-center gap-1.5 text-stone-800 font-semibold">
              {storeType === "online" && <Globe className="w-3.5 h-3.5 text-[#1276C8]" />}
              <span>{formattedLocation}</span>
            </span>
            <span className="text-[#F22C85] font-bold">·</span>
            <span className="font-bold text-[#1276C8]">{yearsDisplay}</span>
          </div>

          {/* Italic Former Name Subtext Left-Aligned with Bookstore Name */}
          {bookstore.formerNames && (
            <p className="font-sans text-sm sm:text-base text-[#1276C8] italic text-left">
              Formerly known as{" "}
              <span className="font-medium">{bookstore.formerNames}</span>
            </p>
          )}
        </div>
      </header>

      {/* 3. Clean Bookmarks Showcase (Floating on Paper — Bigger Verticals, Full-Ribbon-Width Horizontals, Zero Clutter) */}
      <section className="py-3 sm:py-5 space-y-8">
        <h2 className="sr-only">Cataloged Bookmarks &amp; Tickets</h2>

        {bookstore.bookmarks.length === 0 ? (
          <div className="py-8 text-center text-xs font-serif text-stone-500 italic">
            No bookmark specimens currently cataloged for this bookstore.
          </div>
        ) : (
          <>
            {/* Vertical / Portrait Bookmarks — Generously Sized & Floating Cleanly */}
            {portraitBookmarks.length > 0 && (
              <div className="flex flex-wrap items-end justify-center gap-8 sm:gap-12">
                {portraitBookmarks.map((bm, idx) => {
                  const subtleTilt =
                    portraitBookmarks.length <= 5
                      ? idx % 2 === 0
                        ? "-rotate-1 hover:rotate-0"
                        : "rotate-1 hover:rotate-0"
                      : "";

                  return (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => setSelectedBookmark({ ...bm, bookstore })}
                      className={`group relative cursor-pointer bg-transparent border-0 p-0 focus:outline-none transition-transform duration-200 ${subtleTilt}`}
                      title={bm.title}
                    >
                      {bm.isBooksellerTicket && (
                        <span className="absolute -top-2 -left-2 px-2 py-0.5 riso-pill text-[10px] font-mono font-bold bg-[#1276C8] text-white shadow-xs z-10">
                          Ticket
                        </span>
                      )}
                      <div className="relative w-36 h-72 sm:w-44 sm:h-88 md:w-48 md:h-[360px] flex items-center justify-center riso-bookmark-float">
                        <Image
                          src={bm.frontImageUrl}
                          alt={bm.title}
                          fill
                          unoptimized
                          priority={idx < 4}
                          onLoad={(e) => handleBookmarkImageLoad(bm.id, e)}
                          className="object-contain object-center"
                          sizes="(max-width: 640px) 150px, 200px"
                        />
                      </div>
                      <span className="sr-only">{bm.title}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Horizontal / Landscape Bookmarks — Span the Full Width of the Looping Ribbon & Tassel */}
            {landscapeBookmarks.length > 0 && (
              <div className="flex flex-col items-center gap-6">
                {landscapeBookmarks.map((bm, idx) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => setSelectedBookmark({ ...bm, bookstore })}
                    className="group relative w-full max-w-2xl cursor-pointer bg-transparent border-0 p-0 focus:outline-none"
                    title={bm.title}
                  >
                    {bm.isBooksellerTicket && (
                      <span className="absolute top-1 left-1 px-2 py-0.5 riso-pill text-[10px] font-mono font-bold bg-[#1276C8] text-white shadow-xs z-10">
                        Ticket
                      </span>
                    )}
                    <div className="relative w-full h-36 sm:h-48 md:h-56 flex items-center justify-center riso-bookmark-float">
                      <Image
                        src={bm.frontImageUrl}
                        alt={bm.title}
                        fill
                        unoptimized
                        priority={idx < 2}
                        onLoad={(e) => handleBookmarkImageLoad(bm.id, e)}
                        className="object-contain object-center"
                        sizes="(max-width: 768px) 92vw, 672px"
                      />
                    </div>
                    <span className="sr-only">{bm.title}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* 4. Signature Homepage-Banner Looping Blue Ribbon & Pink Tassel Divider */}
      <div className="flex items-center justify-center py-1 select-none" aria-hidden="true">
        <svg
          viewBox="0 0 760 56"
          className="w-full max-w-2xl h-11 sm:h-12 overflow-visible"
          style={{ filter: "url(#riso-edge-detail)" }}
        >
          <path
            d="M 10 30 Q 170 28, 310 28 C 365 28, 395 6, 368 6 C 340 6, 336 44, 388 38 C 445 31, 560 28, 690 29"
            fill="none"
            stroke="#2A8CE0"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M 12 31.5 Q 172 29.5, 312 29.5 C 367 29.5, 397 7.5, 370 7.5 C 342 7.5, 338 45.5, 390 39.5 C 447 32.5, 562 29.5, 692 30.5"
            fill="none"
            stroke="#1276C8"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.5"
          />
          <rect
            x="688"
            y="24"
            width="9"
            height="11"
            rx="2"
            fill="#16B81A"
            transform="rotate(-6 692 29)"
          />
          <path
            d="M 697 26 C 712 18, 728 20, 742 24 M 697 29 C 714 27, 730 29, 746 31 M 697 32 C 712 35, 728 38, 740 39 M 697 27 C 710 23, 724 25, 738 28"
            stroke="#F22C85"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>

      {/* 5. Colorful Mottled Risograph Tabs for Everything Else */}
      <section className="space-y-6">
        <div
          role="tablist"
          aria-label="Bookstore details"
          className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-4"
        >
          {tabs.map((tab) => {
            const isActive = effectiveTab === tab.id;
            return (
              <div key={tab.id} className="flex flex-col items-center">
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`riso-mottle riso-pill font-mono font-bold uppercase tracking-wider cursor-pointer transition-all duration-200 ${
                    isActive
                      ? "px-7 py-2.5 sm:px-8 sm:py-3 text-sm sm:text-[15px] -translate-y-0.5 ring-2 ring-stone-900/80 ring-offset-2 ring-offset-[#FAF8F5]"
                      : `px-5 py-2 sm:px-6 sm:py-2.5 text-xs sm:text-[13px] opacity-75 hover:opacity-100 hover:-translate-y-0.5 border border-stone-900/10 ${tab.rotate}`
                  }`}
                  style={{
                    backgroundColor: isActive ? tab.onBg : tab.offBg,
                    color: isActive ? tab.onText : tab.offText,
                    boxShadow: isActive
                      ? "4px 4px 0px rgba(28, 25, 23, 0.28)"
                      : "none",
                  }}
                >
                  {tab.label}
                </button>
                <span
                  aria-hidden="true"
                  className={`mt-1.5 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] transition-opacity duration-200 ${
                    isActive ? "opacity-100" : "opacity-0"
                  }`}
                  style={{ borderTopColor: tab.onBg }}
                />
              </div>
            );
          })}
        </div>

        {/* Active Tab Content Stage */}
        <div className="pt-1">
          {/* TAB 1: STORY */}
          {effectiveTab === "story" && (
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="flex flex-col sm:flex-row items-center sm:items-center gap-8 sm:gap-10">
                {/* Large Diecut Storefront Cutout (when available — no yellow box behind it) */}
                {hasAuthenticCutout && (
                  <div className="relative shrink-0">
                    <div className="relative w-64 h-52 sm:w-80 sm:h-64 md:w-[360px] md:h-[280px]">
                      <Image
                        src={cutoutSrc}
                        alt={`${bookstore.name} storefront illustration`}
                        fill
                        unoptimized
                        onError={() => {
                          setCutoutError(true);
                          setCutoutSrc(DEFAULT_STOREFRONT_IMAGE);
                        }}
                        className="object-contain object-center drop-shadow-md"
                      />
                    </div>
                  </div>
                )}

                <div className="flex-1 space-y-4 min-w-0 w-full">
                  {cleanedBlurb && (
                    <MarkdownRenderer
                      content={cleanedBlurb}
                      className="text-sm sm:text-base text-stone-800"
                    />
                  )}

                  {/* Clean Inline Facts Strip */}
                  {(bookstore.founders ||
                    bookstore.streetAddress ||
                    parsedSpecialties.length > 0) && (
                    <div className="pt-3 border-t border-dashed border-[#DFD5C3] flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-mono text-[#1276C8]">
                      {bookstore.founders && (
                        <span>
                          <strong className="text-stone-700">Founded by:</strong>{" "}
                          {bookstore.founders}
                        </span>
                      )}
                      {bookstore.streetAddress && storeType !== "online" && (
                        <span>
                          <strong className="text-stone-700">Address:</strong>{" "}
                          {bookstore.streetAddress}
                        </span>
                      )}
                      {parsedSpecialties.length > 0 && (
                        <span>
                          <strong className="text-stone-700">Specialties:</strong>{" "}
                          {parsedSpecialties.join(", ")}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Notable Patrons & Trivia (if present) */}
              {parsedTrivia.length > 0 && (
                <div className="relative p-5 riso-card-organic bg-white/80 border border-[#E8E2D5] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-[#F22C85]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Notable Notes &amp; Lore</span>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm font-serif text-stone-700 list-disc list-inside">
                    {parsedTrivia.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TIMELINE */}
          {effectiveTab === "timeline" && (
            <div className="w-full">
              <BookstoreVerticalTimeline
                bookstore={bookstore}
                availableStorefronts={availableStorefronts}
                onSelectMedia={(media) => setSelectedLightboxMedia(media)}
              />
            </div>
          )}

          {/* TAB 3: PHOTOS & PRESS */}
          {effectiveTab === "photos" && (
            <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-7 items-start">
              {/* Storefront & Interior Photos Polaroid Carousel */}
              {storefrontPhotos.length > 0 && (
                <div
                  className={
                    newspaperClippings.length > 0 ? "md:col-span-6" : "md:col-span-12 max-w-xl mx-auto w-full"
                  }
                >
                  <div className="bg-white p-3 pb-5 border border-[#E6DCCB] shadow-md -rotate-[0.6deg] hover:rotate-0 transition-transform">
                    {currentPhoto && (
                      <div
                        onClick={() => setSelectedLightboxMedia(currentPhoto)}
                        className="relative w-full h-64 sm:h-72 bg-stone-900 rounded-sm overflow-hidden cursor-pointer group"
                        title="Click to inspect full photo"
                      >
                        <Image
                          src={currentPhoto.imageUrl}
                          alt={
                            getCleanCaption(currentPhoto.caption) ||
                            `${bookstore.name} Storefront`
                          }
                          fill
                          unoptimized
                          className="object-contain object-center group-hover:scale-[1.02] transition-transform"
                        />
                        <div className="absolute top-2 left-2 px-2 py-0.5 riso-pill bg-black/70 text-white font-mono text-[10px] font-bold uppercase">
                          {currentPhoto.mediaTag === "interior"
                            ? "Interior Photo"
                            : "Storefront Photo"}
                        </div>
                        {storefrontPhotos.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                prevPhoto();
                              }}
                              aria-label="Previous photo"
                              className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                nextPhoto();
                              }}
                              aria-label="Next photo"
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                    {currentPhoto && (
                      <div className="mt-3 flex items-center justify-between text-xs font-serif italic text-stone-500 px-1">
                        <span>
                          {getCleanCaption(currentPhoto.caption) ||
                            currentPhoto.publicationDate ||
                            bookstore.name}
                        </span>
                        {storefrontPhotos.length > 1 && (
                          <span className="font-mono not-italic text-[11px] text-stone-400">
                            {activePhotoIdx + 1} / {storefrontPhotos.length}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Newspaper Clippings Stack */}
              {newspaperClippings.length > 0 && (
                <div
                  className={
                    storefrontPhotos.length > 0
                      ? "md:col-span-6 space-y-3"
                      : "md:col-span-12 max-w-2xl mx-auto w-full space-y-3"
                  }
                >
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-[#1276C8]">
                    <Newspaper className="w-3.5 h-3.5 text-[#F22C85]" />
                    <span>Archival Press Clippings ({newspaperClippings.length})</span>
                  </div>
                  <div className="space-y-3">
                    {newspaperClippings.map((media, idx) => {
                      const displayCaption =
                        getCleanCaption(media.caption) || "Archival Press Clipping";
                      const tint = idx % 2 === 0 ? "#F5B7C9" : "#DCEEFB";

                      return (
                        <button
                          key={media.id || `clipping-${idx}`}
                          type="button"
                          onClick={() => setSelectedLightboxMedia(media)}
                          className="w-full text-left group relative p-3.5 cursor-pointer flex items-center gap-3.5 riso-card-organic bg-white/90 border border-[#E8E2D5] hover:border-[#1276C8] transition-all"
                        >
                          <div
                            className="riso-mottle absolute inset-0 riso-card-organic opacity-20 mix-blend-multiply pointer-events-none"
                            style={{ background: tint }}
                          />
                          <div className="relative z-10 w-16 h-16 rounded-lg bg-stone-100 overflow-hidden shrink-0 border border-[#E8E2D5]">
                            <Image
                              src={media.imageUrl}
                              alt={displayCaption}
                              fill
                              unoptimized
                              className="object-cover group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <div className="relative z-10 flex-1 min-w-0">
                            {(media.sourcePublication || media.publicationDate) && (
                              <div className="font-mono text-[10px] font-bold uppercase text-[#F22C85] truncate">
                                {media.sourcePublication || "Press Archive"}
                                {media.publicationDate ? ` · ${media.publicationDate}` : ""}
                              </div>
                            )}
                            <h4 className="font-serif text-sm font-bold text-stone-900 group-hover:text-[#1276C8] transition-colors truncate mt-0.5">
                              {displayCaption}
                            </h4>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {storefrontPhotos.length === 0 && newspaperClippings.length === 0 && (
                <div className="md:col-span-12 py-8 text-center text-xs font-serif italic text-stone-500 flex flex-col items-center gap-1">
                  <Camera className="w-5 h-5 text-stone-400" />
                  <span>No archival photos or press clippings attached yet.</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MAP / MAP & LOCATIONS */}
          {effectiveTab === "map" && (
            <div className="w-full space-y-8">
              {showMap && <BookstoreGoogleMap bookstore={bookstore} />}

              {hasSisterStores && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-dashed border-[#DFD5C3]">
                    <h3 className="font-serif text-base sm:text-lg font-bold text-stone-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#1276C8]" />
                      <span>Sister Stores &amp; Other Locations</span>
                    </h3>
                    <span className="text-xs font-sans text-stone-500 italic">
                      {bookstore.chainName || bookstore.name} Family
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {bookstore.flagshipStore && (
                      <BookstoreCard
                        key={bookstore.flagshipStore.id}
                        store={{
                          ...bookstore.flagshipStore,
                          bookmarks: [],
                          archivalMedia: bookstore.flagshipStore.archivalMedia || [],
                        }}
                        availableStorefronts={availableStorefronts}
                        priority={true}
                      />
                    )}

                    {bookstore.branches?.map((branch, idx) => (
                      <BookstoreCard
                        key={branch.id}
                        store={{
                          ...branch,
                          bookmarks: [],
                          archivalMedia: branch.archivalMedia || [],
                        }}
                        availableStorefronts={availableStorefronts}
                        priority={idx < 3}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Bookmark Inspector Modal with Fullscreen Zoom & 3D Flip */}
      <AnimatePresence>
        {selectedBookmark && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-md p-2 sm:p-6 lg:p-8 flex items-start sm:items-center justify-center min-h-screen cursor-pointer"
            onClick={() => setSelectedBookmark(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-full max-w-5xl my-auto py-4"
            >
              <BookmarkInspector
                bookmark={selectedBookmark}
                onClose={() => setSelectedBookmark(null)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Press Clipping / Photo Lightbox Popup */}
      {selectedLightboxMedia && (
        <BookmarkZoomLightbox
          isOpen={Boolean(selectedLightboxMedia)}
          onClose={() => setSelectedLightboxMedia(null)}
          imageUrl={selectedLightboxMedia.imageUrl}
          alt={selectedLightboxMedia.caption || "Archival clipping"}
          title={selectedLightboxMedia.caption || "Archival Press Clipping"}
          subtitle={
            selectedLightboxMedia.sourcePublication
              ? `${selectedLightboxMedia.sourcePublication}${
                  selectedLightboxMedia.publicationDate
                    ? ` · ${selectedLightboxMedia.publicationDate}`
                    : ""
                }`
              : selectedLightboxMedia.publicationDate || undefined
          }
          notes={selectedLightboxMedia.transcriptionText}
        />
      )}
    </div>
  );
}
