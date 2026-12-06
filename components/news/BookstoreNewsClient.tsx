"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Header } from "@/components/ui/Header";
import { Footer } from "@/components/ui/Footer";
import { BookstoreNewsEntry } from "@/db/schema";
import { NewsEntryModal } from "./NewsEntryModal";
import {
  Plus,
  ExternalLink,
  BookOpen,
  Edit3,
  Trash2,
  Send,
} from "lucide-react";

export interface BookstoreNewsClientProps {
  initialEntries: BookstoreNewsEntry[];
  archiveBookstores: Array<{
    id: string;
    name: string;
    city: string;
    stateProvince?: string | null;
  }>;
  isAdmin?: boolean;
  currentYear?: number;
}

type NewsTab = "both" | "birth" | "obituary";

export function BookstoreNewsClient({
  initialEntries,
  archiveBookstores,
  isAdmin = false,
  currentYear = new Date().getFullYear(),
}: BookstoreNewsClientProps) {
  const [entries, setEntries] = useState<BookstoreNewsEntry[]>(initialEntries);
  useEffect(() => {
    setEntries(initialEntries);
  }, [initialEntries]);

  const [activeTab, setActiveTab] = useState<NewsTab>("both");
  const [bannerMissing, setBannerMissing] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BookstoreNewsEntry | null>(null);
  const [modalDefaultType, setModalDefaultType] = useState<"birth" | "obituary">("birth");

  const births = useMemo(
    () => entries.filter((e) => e.entryType === "birth"),
    [entries]
  );

  const obituaries = useMemo(
    () => entries.filter((e) => e.entryType === "obituary"),
    [entries]
  );

  const handleOpenAdd = (type: "birth" | "obituary") => {
    setEditingEntry(null);
    setModalDefaultType(type);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (entry: BookstoreNewsEntry) => {
    setEditingEntry(entry);
    setModalDefaultType(entry.entryType === "obituary" ? "obituary" : "birth");
    setIsModalOpen(true);
  };

  const handleDelete = async (entry: BookstoreNewsEntry) => {
    if (!confirm(`Delete the ${entry.entryType} notice for "${entry.bookstoreName}"?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/news/${entry.id}`, { method: "DELETE" });
      if (res.ok) {
        setEntries((prev) => prev.filter((item) => item.id !== entry.id));
      }
    } catch (err) {
      console.error("Failed to delete news entry:", err);
    }
  };

  const handleSaved = (savedEntry: BookstoreNewsEntry, isEdit: boolean) => {
    if (isEdit) {
      setEntries((prev) =>
        prev.map((item) => (item.id === savedEntry.id ? savedEntry : item))
      );
    } else {
      setEntries((prev) => [savedEntry, ...prev]);
    }
  };

  const tabs: Array<{
    id: NewsTab;
    label: string;
    onBg: string;
    onText: string;
    offBg: string;
    offText: string;
    rotate: string;
  }> = [
    {
      id: "both",
      label: "Both Columns",
      onBg: "#F22C85",
      onText: "#FFFFFF",
      offBg: "#FCE0ED",
      offText: "#B81961",
      rotate: "-rotate-1",
    },
    {
      id: "birth",
      label: "Births",
      onBg: "#16B81A",
      onText: "#FFFFFF",
      offBg: "#D8F6D9",
      offText: "#0E7A11",
      rotate: "rotate-[0.8deg]",
    },
    {
      id: "obituary",
      label: "Obituaries",
      onBg: "#DC2626",
      onText: "#FFFFFF",
      offBg: "#FEE2E2",
      offText: "#B91C1C",
      rotate: "-rotate-[0.6deg]",
    },
  ];

  const renderNewsNotice = (entry: BookstoreNewsEntry) => {
    const isBirth = entry.entryType === "birth";
    const locationStr = [
      entry.city,
      entry.stateProvince,
      entry.country && entry.country !== "United States" ? entry.country : null,
    ]
      .filter(Boolean)
      .join(", ");
    const dateLabel = entry.eventDate?.trim() || (entry.year ? String(entry.year) : null);

    return (
      <article
        key={entry.id}
        data-testid={`news-card-${entry.entryType}`}
        className="py-6 first:pt-4 space-y-2.5"
      >
        {/* Top Row: Date Stamp, Lifespan Pill, Curator Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            {dateLabel && (
              <span
                className="riso-mottle riso-pill px-2.5 py-0.5 font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: isBirth ? "#D8F6D9" : "#FEE2E2",
                  color: isBirth ? "#0E7A11" : "#B91C1C",
                }}
              >
                {dateLabel}
              </span>
            )}

            {!isBirth && entry.yearsOperating && (
              <span
                className="riso-mottle riso-pill px-2.5 py-0.5 font-bold text-stone-900"
                style={{ backgroundColor: "#FDF2C4" }}
              >
                {entry.yearsOperating}
              </span>
            )}
          </div>

          {isAdmin && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenEdit(entry)}
                aria-label={`Edit ${entry.bookstoreName}`}
                className="p-1.5 rounded-full text-stone-400 hover:text-[#1276C8] hover:bg-blue-50 transition-colors cursor-pointer"
                title="Edit entry"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(entry)}
                aria-label={`Delete ${entry.bookstoreName}`}
                className="p-1.5 rounded-full text-stone-400 hover:text-[#DC2626] hover:bg-rose-50 transition-colors cursor-pointer"
                title="Delete entry"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Store Name, Location & Optional Pull-Headline */}
        <div className="space-y-1">
          <h3 className="font-serif text-xl sm:text-2xl font-bold text-stone-900 leading-snug">
            {entry.bookstoreName}
          </h3>
          {locationStr && (
            <p className="font-mono text-xs text-[#1276C8] font-semibold">
              {locationStr}
            </p>
          )}
          {entry.headline && (
            <p className="font-serif italic text-sm sm:text-base text-stone-700 pt-0.5">
              &ldquo;{entry.headline}&rdquo;
            </p>
          )}
        </div>

        {/* Optional Photo */}
        {entry.imageUrl && (
          <div className="relative w-full h-48 sm:h-52 riso-card-organic overflow-hidden bg-white/80 border border-[#DFD5C3] my-2">
            <Image
              src={entry.imageUrl}
              alt={entry.bookstoreName}
              fill
              unoptimized
              className="object-cover object-center"
            />
          </div>
        )}

        {/* Notice Summary */}
        <p className="font-serif text-sm sm:text-[15px] text-stone-700 leading-[1.75] whitespace-pre-wrap">
          {entry.summary}
        </p>

        {/* Footer Links: Source Article & Archive Page */}
        {(entry.sourceUrl || entry.bookstoreId) && (
          <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-mono font-bold">
            {entry.sourceUrl && (
              <a
                href={entry.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1276C8] hover:text-[#F22C85] hover:underline"
              >
                <span>
                  {entry.sourceName ? `Read in ${entry.sourceName}` : "Read Source Article"}
                </span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            )}

            {entry.bookstoreId && (
              <Link
                href={`/bookstores/${entry.bookstoreId}`}
                className="inline-flex items-center gap-1 text-[#F22C85] hover:underline"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>View Archive Page →</span>
              </Link>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="min-h-screen flex flex-col riso-paper-flecks text-[#18181B]">
      {/* Hidden SVG Wobble Filter for Authentic Hand-Inked Risograph Edges */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="riso-edge-news" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence
              type="turbulence"
              baseFrequency="0.04"
              numOctaves="2"
              result="n"
              seed="7"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="n"
              scale="2"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <Header />

      {/* Borderless Full-Width Flecked Paper Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24 space-y-7">
        {/* 1. Banner Artwork Masthead + Subtitle + Live Tally */}
        <section className="w-full flex flex-col items-center text-center space-y-3.5">
          <h1 className="sr-only">Bookstore News — Births &amp; Obituaries</h1>

          {!bannerMissing ? (
            <div className="w-full max-w-3xl px-2 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/bookstore-news.png"
                alt="Bookstore News"
                onError={() => setBannerMissing(true)}
                className="w-full max-h-36 sm:max-h-48 h-auto object-contain mx-auto select-none"
              />
            </div>
          ) : (
            <div className="font-serif text-4xl sm:text-6xl font-bold tracking-tight leading-[1.03] riso-banner-title">
              Bookstore News
            </div>
          )}

          <p className="font-sans italic text-sm sm:text-base text-[#1276C8] max-w-2xl mx-auto leading-relaxed">
            Births &amp; Obituaries — chronicling independent bookshops opening their doors and bidding farewell.
          </p>

          <div className="pt-0.5 flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
            <span
              className="riso-mottle riso-pill px-3 py-1 font-bold text-[#0E7A11] -rotate-[0.6deg]"
              style={{ backgroundColor: "#D8F6D9" }}
            >
              {births.length} {births.length === 1 ? "Birth" : "Births"}
            </span>
            <span
              className="riso-mottle riso-pill px-3 py-1 font-bold text-[#B91C1C] rotate-[0.6deg]"
              style={{ backgroundColor: "#FEE2E2" }}
            >
              {obituaries.length} {obituaries.length === 1 ? "Obituary" : "Obituaries"}
            </span>
            <span className="text-[#F22C85] font-bold">·</span>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1 font-serif italic text-sm text-[#1276C8] hover:text-[#F22C85] hover:underline font-semibold"
            >
              <Send className="w-3 h-3" />
              <span>Know of an opening or closing? Send us a tip →</span>
            </Link>
          </div>
        </section>

        {/* 2. Signature Looping Blue Ribbon + Green Knot + Pink Tassel Divider */}
        <div className="flex items-center justify-center py-0.5 select-none" aria-hidden="true">
          <svg
            viewBox="0 0 760 56"
            className="w-full max-w-2xl h-11 sm:h-12 overflow-visible"
            style={{ filter: "url(#riso-edge-news)" }}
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

        {/* 3. Three Colorful Mottled Risograph Tabs (Both Columns · Births · Obituaries) */}
        <section className="flex flex-wrap items-center justify-center gap-3 pb-1">
          <div
            role="tablist"
            aria-label="Bookstore News columns"
            className="flex flex-wrap items-center justify-center gap-3"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`riso-mottle riso-pill px-5 py-2 text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-all ${tab.rotate}`}
                  style={{
                    backgroundColor: isActive ? tab.onBg : tab.offBg,
                    color: isActive ? tab.onText : tab.offText,
                    transform: isActive ? "scale(1.05)" : undefined,
                    boxShadow: isActive ? "3px 3px 0px rgba(28, 25, 23, 0.16)" : "none",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => handleOpenAdd("birth")}
              className="riso-mottle riso-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-white cursor-pointer hover:scale-[1.03] transition-transform"
              style={{
                backgroundColor: "#1276C8",
                boxShadow: "2.5px 2.5px 0px rgba(28, 25, 23, 0.14)",
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add News Entry</span>
            </button>
          )}
        </section>

        {/* 4. Borderless Two-Column Broadsheet: Births (Left) & Obituaries (Right) */}
        <section
          className={
            activeTab === "both"
              ? "grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-0 items-start pt-2"
              : "max-w-3xl mx-auto pt-2"
          }
        >
          {/* Column 1: BIRTHS (New Openings) */}
          {(activeTab === "both" || activeTab === "birth") && (
            <div
              data-testid="births-column"
              className={activeTab === "both" ? "lg:pr-10" : ""}
            >
              <div className="pb-4 border-b-4 border-double border-[#16B81A] flex items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  {/* Hand-Inked Circular Green OPEN Stamp */}
                  <div
                    className="riso-mottle shrink-0 w-14 h-14 rounded-full flex items-center justify-center -rotate-12 select-none mix-blend-multiply"
                    style={{
                      background: "rgba(22, 184, 26, 0.14)",
                      border: "2.5px solid #16B81A",
                      filter: "url(#riso-edge-news)",
                    }}
                    aria-hidden="true"
                  >
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center"
                      style={{ border: "1.5px dashed #16B81A" }}
                    >
                      <span className="font-serif text-sm font-black uppercase tracking-tight text-[#118C15]">
                        OPEN
                      </span>
                    </div>
                  </div>
                  <div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 leading-tight">
                      Births
                    </h2>
                    <p className="font-mono text-[11px] uppercase tracking-wider font-bold text-[#118C15]">
                      New Bookstore Openings
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd("birth")}
                    className="riso-mottle riso-pill inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#0E7A11] cursor-pointer hover:scale-[1.03] transition-transform shrink-0"
                    style={{ backgroundColor: "#D8F6D9" }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Birth</span>
                  </button>
                )}
              </div>

              {births.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="font-serif italic text-sm text-stone-600">
                    No bookstore openings recorded yet.
                  </p>
                  <p className="font-serif text-xs text-stone-500">
                    {isAdmin
                      ? "Click 'Add Birth' above to celebrate a newly opened independent bookshop."
                      : "Know a new indie bookshop that opened recently? Send us a tip on the Contact page!"}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-dashed divide-[#DFD5C3]">
                  {births.map(renderNewsNotice)}
                </div>
              )}
            </div>
          )}

          {/* Column 2: OBITUARIES (Closings) */}
          {(activeTab === "both" || activeTab === "obituary") && (
            <div
              data-testid="obituaries-column"
              className={
                activeTab === "both"
                  ? "lg:pl-10 lg:border-l lg:border-dashed lg:border-[#DFD5C3]"
                  : ""
              }
            >
              <div className="pb-4 border-b-4 border-double border-[#DC2626] flex items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  {/* Hand-Inked Circular Red CLOSED Stamp */}
                  <div
                    className="riso-mottle shrink-0 w-14 h-14 rounded-full flex items-center justify-center rotate-12 select-none mix-blend-multiply"
                    style={{
                      background: "rgba(220, 38, 38, 0.13)",
                      border: "2.5px solid #DC2626",
                      filter: "url(#riso-edge-news)",
                    }}
                    aria-hidden="true"
                  >
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center"
                      style={{ border: "1.5px dashed #DC2626" }}
                    >
                      <span className="font-serif text-[10px] font-black uppercase tracking-tight text-[#B91C1C]">
                        CLOSED
                      </span>
                    </div>
                  </div>
                  <div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 leading-tight">
                      Obituaries
                    </h2>
                    <p className="font-mono text-[11px] uppercase tracking-wider font-bold text-[#B91C1C]">
                      Bookstores That Closed
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd("obituary")}
                    className="riso-mottle riso-pill inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#B91C1C] cursor-pointer hover:scale-[1.03] transition-transform shrink-0"
                    style={{ backgroundColor: "#FEE2E2" }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Obituary</span>
                  </button>
                )}
              </div>

              {obituaries.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="font-serif italic text-sm text-stone-600">
                    No bookstore obituaries recorded yet.
                  </p>
                  <p className="font-serif text-xs text-stone-500">
                    {isAdmin
                      ? "Click 'Add Obituary' above to memorialize a closing bookstore."
                      : "Hopefully this column stays quiet — if you hear of a shop closing, please let us know."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-dashed divide-[#DFD5C3]">
                  {obituaries.map(renderNewsNotice)}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <Footer />

      {/* Curator Add / Edit Modal */}
      <NewsEntryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialEntry={editingEntry}
        defaultEntryType={modalDefaultType}
        defaultYear={currentYear}
        archiveBookstores={archiveBookstores}
        onSaved={handleSaved}
      />
    </div>
  );
}
