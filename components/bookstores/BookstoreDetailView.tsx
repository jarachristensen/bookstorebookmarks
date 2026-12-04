"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookstoreWithDetails, BookmarkWithDetails } from "@/lib/db/queries";
import { ArchivalMedia } from "@/db/schema";
import { sortMediaByMostRecent } from "@/lib/utils/clipping-parser";
import { BookmarkInspector } from "@/components/exhibit/BookmarkInspector";
import { ClippingLightbox } from "@/components/exhibit/ClippingLightbox";
import { BookmarkZoomLightbox } from "@/components/exhibit/BookmarkZoomLightbox";
import { BookstoreVerticalTimeline } from "@/components/bookstores/BookstoreVerticalTimeline";
import { BookstoreGoogleMap } from "@/components/bookstores/BookstoreGoogleMap";
import { BookstoreCard } from "@/components/bookstores/BookstoreCard";
import {
  MapPin,
  Calendar,
  ExternalLink,
  ArrowLeft,
  Newspaper,
  Camera,
  FileText,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Navigation,
  Building2,
  ZoomIn,
  Globe,
  History,
  ArrowRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { marked } from "marked";
import { resolveStorefrontImage, DEFAULT_STOREFRONT_IMAGE } from "@/lib/utils/storefront";
import {
  formatBookstoreLocation,
  normalizeStoreType,
  shouldShowStoreMap,
} from "@/lib/utils/store-type";

export interface BookstoreDetailViewProps {
  bookstore: BookstoreWithDetails;
  availableStorefronts?: string[];
}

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

export function BookstoreDetailView({ bookstore, availableStorefronts }: BookstoreDetailViewProps) {
  const [selectedBookmark, setSelectedBookmark] = useState<BookmarkWithDetails | null>(null);
  const [selectedLightboxMedia, setSelectedLightboxMedia] = useState<ArchivalMedia | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const storeType = normalizeStoreType(bookstore.storeType);
  const showMap = shouldShowStoreMap(bookstore);
  const formattedLocation = formatBookstoreLocation(bookstore);

  // Helper to identify directory cutout images that belong only on directory view
  const isDirectoryCutout = (m: ArchivalMedia) =>
    Boolean(m.imageUrl?.startsWith("/images/storefronts/"));

  // Split media into newspaper clippings and authentic photos (excluding directory cutouts)
  const newspaperClippings = React.useMemo(
    () =>
      bookstore.archivalMedia.filter(
        (m) =>
          (m.mediaType === "newspaper" ||
            (!m.isStorefront && m.mediaType !== "photo" && m.mediaTag !== "interior" && m.mediaTag !== "storefront")) &&
          !isDirectoryCutout(m)
      ),
    [bookstore.archivalMedia]
  );

  const photosList = React.useMemo(
    () =>
      bookstore.archivalMedia.filter(
        (m) =>
          (m.mediaType === "photo" || m.mediaTag === "interior" || m.mediaTag === "storefront") &&
          !isDirectoryCutout(m)
      ),
    [bookstore.archivalMedia]
  );

  const [activeMediaTab, setActiveMediaTab] = useState<"newspaper" | "photo">(() =>
    newspaperClippings.length > 0 ? "newspaper" : "photo"
  );

  // Parse locations if available
  let parsedLocations: any[] = [];
  try {
    if (bookstore.locations) parsedLocations = JSON.parse(bookstore.locations);
  } catch {}

  // Find all authentic archival photos (excluding directory cutouts)
  const rawPhotos = React.useMemo(
    () =>
      bookstore.archivalMedia.filter(
        (m) =>
          (m.mediaType === "photo" || m.mediaTag === "interior" || m.mediaTag === "storefront") &&
          !isDirectoryCutout(m)
      ),
    [bookstore.archivalMedia]
  );

  const storefrontPhotos = React.useMemo(() => sortMediaByMostRecent(rawPhotos), [rawPhotos]);
  const currentPhoto = storefrontPhotos[activePhotoIdx] || storefrontPhotos[0] || null;

  const nextPhoto = () => {
    if (storefrontPhotos.length > 1) {
      setActivePhotoIdx((prev) => (prev + 1) % storefrontPhotos.length);
    }
  };

  const prevPhoto = () => {
    if (storefrontPhotos.length > 1) {
      setActivePhotoIdx((prev) => (prev - 1 + storefrontPhotos.length) % storefrontPhotos.length);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* 1. Top Navigation Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/bookstores"
          className="inline-flex items-center gap-1.5 text-xs font-sans text-stone-600 hover:text-[#F43F7A] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Bookstores Directory</span>
        </Link>

        {bookstore.websiteUrl && (
          <a
            href={bookstore.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-sans text-[#2563EB] hover:text-[#1D4ED8] hover:underline font-semibold"
          >
            <span>Official Website</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {/* Flagship Notice Banner for Branch Locations */}
      {bookstore.flagshipStore && (
        <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#F59E0B] text-white uppercase tracking-wider">
              Branch Location
            </span>
            <span className="text-xs font-serif text-stone-800">
              This is a branch listing of <strong>{bookstore.flagshipStore.name}</strong>
              {bookstore.branchLabel ? ` (${bookstore.branchLabel})` : ""}.
            </span>
          </div>
          <Link
            href={`/bookstores/${bookstore.flagshipStore.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 text-amber-300 hover:bg-[#F43F7A] hover:text-white transition-colors text-xs font-serif font-bold tracking-wide shrink-0 shadow-xs"
          >
            <span>See Flagship Location</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Bookstore Lineage Banner (Preceded By / Succeeded By when sold & renamed) */}
      {(bookstore.predecessorStore || (bookstore.successorStores && bookstore.successorStores.length > 0)) && (
        <div
          data-testid="bookstore-lineage-banner"
          className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-serif text-stone-700">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-stone-900 text-amber-200 uppercase tracking-wider">
              <History className="w-3 h-3" />
              <span>Bookstore Lineage</span>
            </span>

            {bookstore.predecessorStore && (
              <Link
                href={`/bookstores/${bookstore.predecessorStore.id}`}
                className="inline-flex items-center gap-1.5 text-stone-800 hover:text-[#2563EB] transition-colors group"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#F43F7A] group-hover:-translate-x-0.5 transition-transform" />
                <span>
                  Formerly the site of{" "}
                  <strong className="underline decoration-[#E8E2D5] group-hover:decoration-[#2563EB]">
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
                className="inline-flex items-center gap-1.5 text-stone-800 hover:text-[#2563EB] transition-colors group"
              >
                <span>
                  Succeeded by{" "}
                  <strong className="underline decoration-[#E8E2D5] group-hover:decoration-[#2563EB]">
                    {succ.name}
                  </strong>
                  <span className="font-mono text-[11px] text-stone-500 ml-1">
                    ({succ.yearOpened}–{succ.isStillOperating ? "Present" : succ.yearClosed || "Closed"})
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#10B981] group-hover:translate-x-0.5 transition-transform" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 2. Clean Bookstore Header Title & Metadata */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-4">
          {/* Bookstore Name & Status Badge */}
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-stone-900 tracking-tight">
              {bookstore.name}
            </h1>

            {storeType === "chain" && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500 text-white shadow-xs tracking-wider uppercase">
                NATIONAL CHAIN
              </span>
            )}

            {storeType === "online" && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#2563EB] text-white shadow-xs tracking-wider uppercase">
                ONLINE BOOKSTORE
              </span>
            )}

            {bookstore.isFlagship && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#2563EB] text-white shadow-xs tracking-wider">
                1ST LOCATION (FLAGSHIP)
              </span>
            )}

            {bookstore.branchLabel && !bookstore.isFlagship && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#F59E0B] text-white shadow-xs tracking-wider">
                {bookstore.branchLabel}
              </span>
            )}

            {bookstore.isStillOperating ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#10B981] text-white shadow-xs tracking-wider">
                STILL OPERATING
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#F43F7A] text-white shadow-xs tracking-wider">
                {bookstore.yearClosed ? `CLOSED (${bookstore.yearClosed})` : "CLOSED"}
              </span>
            )}
          </div>

          {/* Location & Active Years */}
          <div className="flex items-center gap-4 text-xs font-sans text-stone-600 shrink-0">
            <span className="flex items-center gap-1">
              {storeType === "online" ? (
                <Globe className="w-3.5 h-3.5 text-[#2563EB]" />
              ) : (
                <MapPin className="w-3.5 h-3.5 text-[#F59E0B]" />
              )}
              <span>{formattedLocation}</span>
            </span>
            <span>·</span>
            <span className="flex items-center gap-1 font-serif">
              <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>
                {bookstore.yearOpened}–{bookstore.isStillOperating ? "Present" : bookstore.yearClosed || "Closed"}
              </span>
            </span>

            {parsedLocations.length > 1 && (
              <>
                <span>·</span>
                <span className="flex items-center gap-1 font-mono text-[11px] text-stone-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  <Navigation className="w-3 h-3 text-[#F43F7A]" />
                  <span>{parsedLocations.length} Historic Addresses</span>
                </span>
              </>
            )}
          </div>
        </div>

        {bookstore.formerNames && (
          <p className="text-sm font-serif italic text-stone-600">
            Formerly known as <span className="font-medium text-stone-800">{bookstore.formerNames}</span>
          </p>
        )}

        {/* Full-width divider */}
        <hr className="border-[#E8E2D5]" />
      </div>

      {/* 3. Upper Hero Showcase: Storefront Photo (Left) & Cataloged Bookmarks (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Storefront Photograph (~58% on desktop) */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="relative w-full rounded-2xl bg-stone-900 border border-[#E8E2D5] overflow-hidden shadow-xs flex items-center justify-center p-2 sm:p-3">
            {currentPhoto ? (
              <div
                onClick={() => setSelectedLightboxMedia(currentPhoto)}
                className="relative w-full h-[320px] sm:h-[400px] flex items-center justify-center cursor-pointer group"
                title="Click to view full photo in high resolution"
              >
                <Image
                  src={currentPhoto.imageUrl}
                  alt={getCleanCaption(currentPhoto.caption) || `${bookstore.name} Storefront`}
                  fill
                  unoptimized
                  priority
                  className="object-contain object-center group-hover:scale-[1.01] transition-transform duration-200"
                />

                {/* Badge for Storefront vs Interior */}
                <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs border border-white/20 text-white font-mono text-[10px] font-bold tracking-wider uppercase pointer-events-none">
                  {currentPhoto.mediaTag === "interior" ? "Inside / Interior" : "Storefront Photo"}
                </div>

                {/* Carousel navigation if multiple photos */}
                {storefrontPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        prevPhoto();
                      }}
                      aria-label="Previous photo"
                      className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer shadow-md"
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
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer shadow-md"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="w-full h-72 flex flex-col items-center justify-center text-xs font-serif text-stone-400 italic space-y-1">
                <Camera className="w-6 h-6 text-stone-600 mb-1 opacity-40" />
                <span>No archival photograph cataloged for this location</span>
              </div>
            )}
          </div>

          {/* Photo Year / Caption below */}
          {currentPhoto && (
            <div className="mt-2 text-center text-xs font-serif italic text-stone-500">
              {currentPhoto.publicationDate || getCleanCaption(currentPhoto.caption) || bookstore.yearOpened}
            </div>
          )}
        </div>

        {/* Right Column: Cataloged Bookmarks (~42% on desktop) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-2">
            <h2 className="font-serif text-lg font-bold text-stone-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#F43F7A]" />
              <span>Cataloged Bookmarks &amp; Tickets</span>
            </h2>
            <span className="text-xs font-mono text-stone-500">
              {bookstore.bookmarks.length} {bookstore.bookmarks.length === 1 ? "Specimen" : "Specimens"}
            </span>
          </div>

          {bookstore.bookmarks.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-white border border-[#E8E2D5] text-xs font-sans text-stone-500 italic">
              No bookmark specimens currently cataloged for this bookstore.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
              {bookstore.bookmarks.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => setSelectedBookmark({ ...bm, bookstore })}
                  className="group relative flex flex-col items-center text-center cursor-pointer p-2.5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E8E2D5] hover:border-[#2563EB]/50 shadow-xs hover:shadow-md transition-all duration-200"
                >
                  <div className="relative w-full h-44 sm:h-52 mb-2 flex items-center justify-center overflow-hidden">
                    {bm.isBooksellerTicket && (
                      <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#2563EB] text-white shadow-2xs z-10">
                        Ticket
                      </div>
                    )}
                    <Image
                      src={bm.frontImageUrl}
                      alt={bm.title}
                      fill
                      unoptimized
                      className="object-contain object-center group-hover:scale-105 transition-transform duration-200"
                    />
                    {/* Hover Zoom Hint */}
                    <div className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity shadow-sm flex items-center gap-1 z-10">
                      <ZoomIn className="w-3 h-3 text-amber-300" />
                    </div>
                  </div>
                  <h4 className="font-serif text-xs font-bold text-stone-900 group-hover:text-[#2563EB] transition-colors line-clamp-1 w-full">
                    {bm.title}
                  </h4>
                  <span className="font-mono text-[11px] text-stone-500 mt-0.5">
                    {bm.dimensions}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Middle Section: Vertical Serpentine Timeline */}
      <section className="space-y-3">
        <BookstoreVerticalTimeline
          bookstore={bookstore}
          availableStorefronts={availableStorefronts}
          onSelectMedia={(media) => setSelectedLightboxMedia(media)}
        />
      </section>

      {/* 5. Lower Section: Historical Narrative & Archival Press Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Narrative Blurb (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-4">
            <h2 className="font-serif text-xl font-bold text-stone-900 flex items-center gap-2 border-b border-[#E8E2D5] pb-3">
              <FileText className="w-5 h-5 text-[#F43F7A]" />
              <span>Bookstore History</span>
            </h2>

            <div
              className="font-serif text-sm sm:text-base text-stone-700 leading-relaxed prose prose-stone max-w-none"
              dangerouslySetInnerHTML={{
                __html: marked.parse(bookstore.historicalBlurb || "") as string,
              }}
            />
          </section>
        </div>

        {/* Archival Media: Newspaper Clippings & Photos Tabs (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {bookstore.archivalMedia.length > 0 && (
            <section className="p-6 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
                {/* Tabs */}
                <div className="flex items-center gap-1.5 p-0.5 rounded-lg bg-stone-100 text-xs font-sans">
                  <button
                    type="button"
                    onClick={() => setActiveMediaTab("newspaper")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                      activeMediaTab === "newspaper"
                        ? "bg-white font-bold text-[#F43F7A] shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <Newspaper className="w-3.5 h-3.5" />
                    <span>Newspaper Clippings ({newspaperClippings.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMediaTab("photo")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                      activeMediaTab === "photo"
                        ? "bg-white font-bold text-[#F43F7A] shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Photos ({photosList.length})</span>
                  </button>
                </div>
              </div>

              {/* Tab Contents */}
              {activeMediaTab === "newspaper" ? (
                newspaperClippings.length === 0 ? (
                  <div className="p-6 text-center text-xs font-sans text-stone-500 italic">
                    No newspaper clippings attached yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {newspaperClippings.map((media, idx) => {
                      const displayCaption = getCleanCaption(media.caption) || "Archival Press Clipping";

                      return (
                        <div
                          key={media.id || `clipping-${idx}`}
                          onClick={() => setSelectedLightboxMedia(media)}
                          className="group cursor-pointer flex items-center gap-3 p-2.5 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] hover:bg-white transition-all shadow-2xs hover:shadow-xs"
                        >
                          <div className="relative w-16 h-16 rounded bg-stone-100 overflow-hidden shrink-0 border border-[#E8E2D5]">
                            <Image
                              src={media.imageUrl}
                              alt={displayCaption}
                              fill
                              unoptimized
                              className="object-cover group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-serif text-xs font-bold text-stone-900 group-hover:text-[#F43F7A] transition-colors truncate">
                              {displayCaption}
                            </h4>
                            {media.sourcePublication && (
                              <p className="font-sans text-[11px] text-stone-500 italic truncate">
                                {media.sourcePublication}
                                {media.publicationDate ? ` (${media.publicationDate})` : ""}
                              </p>
                            )}
                            <span className="text-[10px] font-mono text-[#F43F7A] group-hover:underline block mt-0.5 font-semibold">
                              Read clipping &amp; transcription →
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                photosList.length === 0 ? (
                  <div className="p-6 text-center text-xs font-sans text-stone-500 italic">
                    No additional photographs cataloged.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {photosList.map((media, idx) => {
                      const displayCaption = getCleanCaption(media.caption) || `${bookstore.name} Photograph`;
                      const tagLabel =
                        media.mediaTag === "interior"
                          ? "Inside / Interior"
                          : media.isStorefront || media.mediaTag === "storefront"
                          ? "Storefront"
                          : "Historic Photo";

                      return (
                        <div
                          key={media.id || `photo-${idx}`}
                          onClick={() => setSelectedLightboxMedia(media)}
                          className="group cursor-pointer flex items-center gap-3 p-2.5 rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] hover:bg-white transition-all shadow-2xs hover:shadow-xs"
                        >
                          <div className="relative w-16 h-16 rounded bg-stone-100 overflow-hidden shrink-0 border border-[#E8E2D5]">
                            <Image
                              src={media.imageUrl}
                              alt={displayCaption}
                              fill
                              unoptimized
                              className="object-cover group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-stone-200 text-stone-800">
                                {tagLabel}
                              </span>
                              {media.publicationDate && (
                                <span className="text-[10px] font-mono text-stone-500">
                                  c. {media.publicationDate}
                                </span>
                              )}
                            </div>
                            <h4 className="font-serif text-xs font-bold text-stone-900 group-hover:text-[#F43F7A] transition-colors truncate mt-0.5">
                              {displayCaption}
                            </h4>
                            {media.sourcePublication && (
                              <p className="font-sans text-[11px] text-stone-500 italic truncate">
                                Credit: {media.sourcePublication}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </section>
          )}
        </div>
      </div>

      {/* 6. Branch Locations & Sister Stores Grid (if flagship or has branches or is a branch) */}
      {((bookstore.branches && bookstore.branches.length > 0) || bookstore.flagshipStore) && (
        <section className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E8E2D5]">
            <h2 className="font-serif text-base sm:text-lg font-bold text-stone-900 flex items-center gap-2">
              <Building2 className="w-4.5 h-4.5 text-[#2563EB]" />
              <span>Sister Branches &amp; Other Locations</span>
            </h2>
            <span className="text-xs font-sans text-stone-500 italic">
              {bookstore.chainName || bookstore.name} Network
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
            {/* If this is a branch, display the Flagship Store first */}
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

            {/* List branches or sister branches */}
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
        </section>
      )}

      {/* 7. Historic Location & Interactive Google Map (hidden for Online-Only & addressless brand-wide chains) */}
      {showMap && <BookstoreGoogleMap bookstore={bookstore} />}

      {/* Bookmark Inspector Modal with Fullscreen Zoom capability */}
      <AnimatePresence>
        {selectedBookmark && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-md p-2 sm:p-6 lg:p-8 flex items-start sm:items-center justify-center min-h-screen"
            onClick={() => setSelectedBookmark(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-full max-w-5xl my-auto py-4"
              onClick={(e) => e.stopPropagation()}
            >
              <BookmarkInspector
                bookmark={selectedBookmark}
                onClose={() => setSelectedBookmark(null)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Press Clipping / Photo Lightbox Popup with Bookmark Zoom Options */}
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
                  selectedLightboxMedia.publicationDate ? ` · ${selectedLightboxMedia.publicationDate}` : ""
                }`
              : selectedLightboxMedia.publicationDate || undefined
          }
          notes={selectedLightboxMedia.transcriptionText}
        />
      )}
    </div>
  );
}
