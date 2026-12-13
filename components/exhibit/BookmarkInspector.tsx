"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookmarkWithDetails } from "@/lib/db/queries";
import { parseDimensions } from "@/lib/utils/dimensions";
import { parseTradePhotos } from "@/lib/utils/trade-photos";
import { formatBookstoreLocation, normalizeStoreType } from "@/lib/utils/store-type";
import {
  RotateCw,
  X,
  Globe,
  Layers,
  ZoomIn,
  FileWarning,
  ArrowRight,
} from "lucide-react";
import { motion } from "framer-motion";
import { BookmarkZoomLightbox } from "./BookmarkZoomLightbox";

export interface BookmarkInspectorProps {
  bookmark: BookmarkWithDetails;
  onClose: () => void;
  onOpenDossier?: () => void;
  tradeAction?: React.ReactNode;
  showBookstoreLink?: boolean;
  /** Only true inside the Bookmark Bazaar; hides duplicate-only condition notes & photos everywhere else */
  showTradeDetails?: boolean;
}

export function BookmarkInspector({
  bookmark,
  onClose,
  onOpenDossier,
  tradeAction,
  showBookstoreLink = true,
  showTradeDetails = false,
}: BookmarkInspectorProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isZoomLightboxOpen, setIsZoomLightboxOpen] = useState(false);
  const [zoomedTradePhoto, setZoomedTradePhoto] = useState<string | null>(null);
  const [naturalAspect, setNaturalAspect] = useState<number | null>(null);
  const store = bookmark.bookstore;
  const additionalStores = (bookmark.additionalBookstores || []).filter(
    (s) => s && s.id !== store?.id
  );
  const parsedDim = parseDimensions(bookmark.dimensions);
  const tradePhotos = showTradeDetails ? parseTradePhotos(bookmark.tradePhotos) : [];
  const tradeCondition = showTradeDetails ? bookmark.tradeCondition?.trim() || "" : "";
  const hasBazaarDetails =
    showTradeDetails && (Boolean(tradeCondition) || tradePhotos.length > 0);

  const currentImageUrl =
    isFlipped && bookmark.backImageUrl
      ? bookmark.backImageUrl
      : bookmark.frontImageUrl;
  const currentAlt = isFlipped
    ? `${bookmark.title} - Verso (Back)`
    : `${bookmark.title} - Recto (Front)`;

  // Determine if bookmark is landscape either from parsed dimensions or natural image ratio
  const isLandscape =
    parsedDim.isLandscape || (naturalAspect !== null && naturalAspect > 1.15);

  // Effective aspect ratio for 3D flip canvas
  const effectiveAspectRatio = isLandscape
    ? parsedDim.isLandscape && parsedDim.aspectRatio > 1
      ? parsedDim.aspectRatio
      : naturalAspect && naturalAspect > 1
        ? naturalAspect
        : 3.2
    : parsedDim.aspectRatio < 1
      ? parsedDim.aspectRatio
      : naturalAspect && naturalAspect < 1
        ? naturalAspect
        : 1 / 3.1;

  const yearsDisplay = store
    ? `${store.yearOpened}–${
        store.isStillOperating ? "Present" : store.yearClosed || "Closed"
      }`
    : null;

  // Reset flip & detected aspect ratio if the inspected bookmark changes
  useEffect(() => {
    setIsFlipped(false);
    setNaturalAspect(null);
  }, [bookmark.id]);

  // Close popup on Escape key (unless fullscreen zoom lightbox is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isZoomLightboxOpen && !zoomedTradePhoto) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isZoomLightboxOpen, zoomedTradePhoto, onClose]);

  return (
    <div
      data-testid="bookmark-inspector"
      onClick={(e) => e.stopPropagation()}
      className={`relative w-full mx-auto cursor-default riso-paper-flecks riso-card-organic border border-[#DFD5C3] shadow-2xl overflow-hidden p-5 sm:p-8 space-y-5 ${
        isLandscape ? "max-w-3xl" : "max-w-xl"
      }`}
    >
      {/* Floating Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close Inspector"
        className="absolute top-3.5 right-3.5 z-30 w-9 h-9 rounded-full bg-white/90 hover:bg-[#FCE0ED] text-stone-600 hover:text-[#F22C85] border border-[#E8E2D5] flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
      >
        <X className="w-4 h-4 sm:w-5 sm:h-5" />
      </button>

      {/* 1. Unobstructed Floating 3D-Flippable Bookmark Stage */}
      <div className="flex flex-col items-center space-y-4 pt-1">
        <div
          className={`w-full flex items-center justify-center px-2 ${
            isLandscape
              ? "h-[175px] sm:h-[245px]"
              : "h-[310px] sm:h-[400px]"
          }`}
          style={{ perspective: 1200 }}
        >
          <div
            onClick={() => setIsFlipped((prev) => !prev)}
            title="Tap bookmark to flip front / back"
            style={{ aspectRatio: `${effectiveAspectRatio}` }}
            className={
              isLandscape
                ? "relative cursor-pointer select-none w-full max-w-[660px] h-auto max-h-[235px]"
                : "relative cursor-pointer select-none h-full max-w-[260px] w-auto"
            }
          >
            {/* FRONT SIDE (Recto) — animated independently to avoid Safari/WebKit preserve-3d + filter disappearing bugs */}
            <motion.div
              initial={false}
              animate={{
                rotateY: isFlipped ? 180 : 0,
                opacity: isFlipped ? 0 : 1,
              }}
              transition={{
                rotateY: { duration: 0.55, ease: [0.23, 1, 0.32, 1] },
                opacity: { duration: 0.01, delay: 0.16 },
              }}
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                pointerEvents: isFlipped ? "none" : "auto",
                zIndex: isFlipped ? 0 : 2,
              }}
              className="absolute inset-0 w-full h-full flex items-center justify-center"
            >
              <div className="relative w-full h-full flex items-center justify-center">
                <Image
                  src={bookmark.frontImageUrl}
                  alt={`${bookmark.title} - Recto (Front)`}
                  fill
                  unoptimized
                  onLoad={(e) => {
                    const target = e.currentTarget;
                    if (target.naturalWidth && target.naturalHeight) {
                      setNaturalAspect(target.naturalWidth / target.naturalHeight);
                    }
                  }}
                  className="object-contain object-center drop-shadow-[0_12px_18px_rgba(28,25,23,0.22)]"
                  sizes={
                    isLandscape
                      ? "(max-width: 640px) 90vw, 660px"
                      : "(max-width: 640px) 220px, 320px"
                  }
                  priority
                />
              </div>
            </motion.div>

            {/* BACK SIDE (Verso) */}
            <motion.div
              initial={false}
              animate={{
                rotateY: isFlipped ? 0 : -180,
                opacity: isFlipped ? 1 : 0,
              }}
              transition={{
                rotateY: { duration: 0.55, ease: [0.23, 1, 0.32, 1] },
                opacity: { duration: 0.01, delay: 0.16 },
              }}
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                pointerEvents: isFlipped ? "auto" : "none",
                zIndex: isFlipped ? 2 : 0,
              }}
              className="absolute inset-0 w-full h-full flex items-center justify-center"
            >
              <div className="relative w-full h-full flex items-center justify-center">
                {bookmark.backImageUrl ? (
                  <Image
                    src={bookmark.backImageUrl}
                    alt={`${bookmark.title} - Verso (Back)`}
                    fill
                    unoptimized
                    priority
                    className="object-contain object-center drop-shadow-[0_12px_18px_rgba(28,25,23,0.22)]"
                    sizes={
                      isLandscape
                        ? "(max-width: 640px) 90vw, 660px"
                        : "(max-width: 640px) 220px, 320px"
                    }
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 text-center text-stone-500 bg-[#FAF8F5] rounded-[6px] border border-dashed border-[#DFD5C3] shadow-inner">
                    <Layers className="w-6 h-6 sm:w-7 sm:h-7 opacity-45 mb-1.5 text-[#F22C85]" />
                    <p className="font-serif italic text-xs sm:text-sm text-stone-800">
                      Blank Verso (Plain Back)
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1 font-serif">
                      Unprinted paper back.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>

        {/* Clean Risograph Pill Controls Underneath (Zero overlays covering the bookmark!) */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsFlipped(!isFlipped)}
            aria-label={isFlipped ? "Flip to Recto (Front)" : "Flip to Verso (Back)"}
            className="riso-mottle riso-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-all hover:scale-105"
            style={{
              backgroundColor: isFlipped ? "#1276C8" : "#F7C600",
              color: isFlipped ? "#FFFFFF" : "#1C1917",
              boxShadow: "2px 2px 0px rgba(28, 25, 23, 0.12)",
            }}
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" />
            <span>{isFlipped ? "Show Front" : "Flip to Back"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsZoomLightboxOpen(true)}
            aria-label="Zoom Specimen"
            className="riso-mottle riso-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-all hover:scale-105"
            style={{
              backgroundColor: "#DCEEFB",
              color: "#0E5A99",
            }}
          >
            <ZoomIn className="w-3.5 h-3.5 shrink-0" />
            <span>Zoom</span>
          </button>
        </div>
      </div>

      {/* 2. Dashed Paper Divider */}
      <div className="border-t border-dashed border-[#DFD5C3]" />

      {/* 3. Compact Centered Catalog Slip */}
      <div className="text-center space-y-3.5">
        <div className="space-y-1">
          {store ? (
            <Link
              href={`/bookstores/${store.id}`}
              onClick={onClose}
              className="font-serif text-2xl sm:text-[26px] font-bold leading-tight riso-banner-title hover:underline inline-block"
            >
              {store.name}
            </Link>
          ) : (
            <h2 className="font-serif text-2xl font-bold leading-tight riso-banner-title">
              {bookmark.title}
            </h2>
          )}

          {store && (
            <p className="font-mono text-[11px] text-stone-700 font-semibold flex items-center justify-center flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1">
                {normalizeStoreType(store.storeType) === "online" && (
                  <Globe className="w-3 h-3 text-[#1276C8] shrink-0" />
                )}
                <span>{formatBookstoreLocation(store)}</span>
              </span>
              {yearsDisplay && (
                <>
                  <span className="text-[#F22C85]">·</span>
                  <span className="text-[#1276C8]">{yearsDisplay}</span>
                </>
              )}
            </p>
          )}

          {additionalStores.length > 0 && (
            <div
              data-testid="inspector-additional-stores"
              className="pt-2 flex flex-wrap items-center justify-center gap-1.5"
            >
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Also listed:
              </span>
              {additionalStores.map((extra) => {
                const loc = formatBookstoreLocation(extra);
                const shortLoc = extra.city || loc;
                return (
                  <Link
                    key={extra.id}
                    href={`/bookstores/${extra.id}`}
                    onClick={onClose}
                    className="riso-pill inline-flex items-center gap-1 px-2.5 py-0.5 text-[10.5px] font-serif font-semibold bg-[#F3E8FF] text-[#6B21A8] hover:bg-[#845EC2] hover:text-white transition-colors"
                    title={`View ${extra.name}${loc ? ` (${loc})` : ""}`}
                  >
                    <span>{extra.name}</span>
                    {shortLoc && (
                      <span className="font-mono text-[9.5px] opacity-75">
                        · {shortLoc}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Tiny Pastel Risograph Spec Chips */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10.5px] font-mono font-bold">
          {bookmark.dimensions && (
            <span className="riso-pill px-2.5 py-0.5 bg-[#DCEEFB] text-[#0E5A99]">
              {bookmark.dimensions}
            </span>
          )}
          {bookmark.material && (
            <span className="riso-pill px-2.5 py-0.5 bg-[#FDF2C4] text-[#8A6A00]">
              {bookmark.material}
            </span>
          )}
          {bookmark.condition && (
            <span className="riso-pill px-2.5 py-0.5 bg-[#D8F6D9] text-[#0E7A11]">
              {bookmark.condition}
            </span>
          )}
          {bookmark.yearProduced && (
            <span className="riso-pill px-2.5 py-0.5 bg-[#FCE0ED] text-[#B81961]">
              c. {bookmark.yearProduced}
            </span>
          )}
        </div>

        {/* Subtle Italic Curator Provenance Note */}
        {bookmark.acquisitionNotes && (
          <p className="font-serif italic text-xs sm:text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
            &ldquo;{bookmark.acquisitionNotes}&rdquo;
          </p>
        )}

        {/* Bazaar-Only Duplicate Copy Condition(s) & Extra Photos */}
        {hasBazaarDetails && (
          <div
            data-testid="bazaar-duplicate-details"
            className="p-3.5 riso-card-organic bg-[#FDF2C4]/70 border-l-4 border-[#F7C600] text-left space-y-2.5"
          >
            <h4 className="font-mono text-[10.5px] font-bold text-[#8A6A00] uppercase tracking-wider flex items-center gap-1.5">
              <FileWarning className="w-3.5 h-3.5 shrink-0" />
              <span>Duplicate Copy Condition(s)</span>
            </h4>

            {tradeCondition && (
              <p className="font-serif text-xs text-stone-800 whitespace-pre-wrap leading-relaxed">
                {tradeCondition}
              </p>
            )}

            {tradePhotos.length > 0 && (
              <div className="space-y-1.5 pt-0.5">
                <span className="block font-mono text-[10px] text-[#8A6A00] uppercase">
                  Extra Duplicate Photos ({tradePhotos.length}) — click to zoom
                </span>
                <div className="flex flex-wrap gap-2">
                  {tradePhotos.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setZoomedTradePhoto(url)}
                      className="relative w-14 h-18 rounded-lg overflow-hidden bg-white border border-amber-300 hover:border-[#1276C8] shadow-2xs transition-all cursor-pointer group"
                      title="Inspect duplicate photo fullscreen"
                    >
                      <Image
                        src={url}
                        alt={`${bookmark.title} duplicate detail ${idx + 1}`}
                        fill
                        unoptimized
                        className="object-contain p-0.5 group-hover:scale-105 transition-transform"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Primary Action: Trade Action &/or Bookstore Page Link */}
        {(tradeAction || (store && showBookstoreLink)) && (
          <div className="pt-1 space-y-2">
            {tradeAction}

            {store && showBookstoreLink && (
              <Link
                href={`/bookstores/${store.id}`}
                onClick={() => {
                  if (onClose) onClose();
                  if (onOpenDossier) onOpenDossier();
                }}
                className={
                  tradeAction
                    ? "w-full inline-flex items-center justify-center gap-1.5 font-serif italic text-xs py-1.5 text-[#1276C8] hover:text-[#F22C85] hover:underline transition-colors cursor-pointer"
                    : "riso-mottle riso-pill w-full inline-flex items-center justify-center gap-2 font-mono text-xs font-bold uppercase tracking-wider py-2.5 px-5 text-white hover:scale-[1.01] transition-transform cursor-pointer"
                }
                style={
                  tradeAction
                    ? undefined
                    : {
                        backgroundColor: "#F22C85",
                        boxShadow: "3px 3px 0px rgba(28, 25, 23, 0.16)",
                      }
                }
              >
                <span className="truncate">View Bookstore Page &amp; History</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Fullscreen Pan & Zoom Lightbox */}
      <BookmarkZoomLightbox
        isOpen={isZoomLightboxOpen || Boolean(zoomedTradePhoto)}
        onClose={() => {
          setIsZoomLightboxOpen(false);
          setZoomedTradePhoto(null);
        }}
        imageUrl={zoomedTradePhoto || currentImageUrl}
        alt={
          zoomedTradePhoto
            ? `${bookmark.title} — Duplicate Condition Photo`
            : currentAlt
        }
        title={
          zoomedTradePhoto
            ? `${bookmark.title} (Duplicate Photo)`
            : bookmark.title
        }
        subtitle={
          store ? `${store.name} · ${formatBookstoreLocation(store)}` : undefined
        }
        notes={
          zoomedTradePhoto
            ? tradeCondition || undefined
            : bookmark.acquisitionNotes
        }
        flipSide={
          zoomedTradePhoto
            ? undefined
            : {
                current: isFlipped ? "back" : "front",
                onToggle: () => setIsFlipped(!isFlipped),
                hasBack: Boolean(bookmark.backImageUrl),
              }
        }
      />
    </div>
  );
}
