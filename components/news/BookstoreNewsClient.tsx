"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Header } from "@/components/ui/Header";
import { Footer } from "@/components/ui/Footer";
import { Button } from "@/components/ui/Button";
import { BookstoreNewsEntry } from "@/db/schema";
import { NewsEntryModal } from "./NewsEntryModal";
import {
  Newspaper,
  Sprout,
  Feather,
  Plus,
  Search,
  MapPin,
  Calendar,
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
  const [selectedYear, setSelectedYear] = useState<number | "all">(currentYear);
  const [viewFilter, setViewFilter] = useState<"both" | "birth" | "obituary">("both");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BookstoreNewsEntry | null>(null);
  const [modalDefaultType, setModalDefaultType] = useState<"birth" | "obituary">("birth");

  // Compute sorted list of years (always includes currentYear)
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYear]);
    entries.forEach((e) => {
      if (e.year) yearSet.add(e.year);
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [entries, currentYear]);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (selectedYear !== "all" && entry.year !== selectedYear) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hay = [
          entry.bookstoreName,
          entry.city,
          entry.stateProvince,
          entry.country,
          entry.headline,
          entry.summary,
          entry.sourceName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedYear, searchQuery]);

  const births = useMemo(
    () => filteredEntries.filter((e) => e.entryType === "birth"),
    [filteredEntries]
  );

  const obituaries = useMemo(
    () => filteredEntries.filter((e) => e.entryType === "obituary"),
    [filteredEntries]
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
      if (selectedYear !== "all" && selectedYear !== savedEntry.year) {
        setSelectedYear(savedEntry.year);
      }
    }
  };

  const renderNewsCard = (entry: BookstoreNewsEntry) => {
    const isBirth = entry.entryType === "birth";
    const locationStr = [
      entry.city,
      entry.stateProvince,
      entry.country && entry.country !== "United States" ? entry.country : null,
    ]
      .filter(Boolean)
      .join(", ");

    return (
      <article
        key={entry.id}
        data-testid={`news-card-${entry.entryType}`}
        className={`rounded-2xl bg-white border p-5 shadow-xs transition-all space-y-3.5 ${
          isBirth
            ? "border-[#E8E2D5] hover:border-emerald-300"
            : "border-[#E8E2D5] hover:border-rose-300"
        }`}
      >
        {/* Top Row: Type Pill, Date/Lifespan, Curator Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${
                isBirth
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-stone-100 text-stone-800 border-stone-300"
              }`}
            >
              {isBirth ? (
                <Sprout className="w-3 h-3 text-emerald-600" />
              ) : (
                <Feather className="w-3 h-3 text-[#F43F7A]" />
              )}
              <span>{isBirth ? "Birth · Opening" : "Obituary · Closing"}</span>
            </span>

            {entry.eventDate && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-stone-500">
                <Calendar className="w-3 h-3 text-stone-400" />
                <span>{entry.eventDate}</span>
              </span>
            )}

            {!isBirth && entry.yearsOperating && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-50 text-amber-900 border border-amber-200">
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
                className="p-1.5 rounded-lg text-stone-400 hover:text-[#2563EB] hover:bg-blue-50 transition-colors cursor-pointer"
                title="Edit entry"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(entry)}
                aria-label={`Delete ${entry.bookstoreName}`}
                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Delete entry"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Store Name & Location */}
        <div className="space-y-1">
          <h3 className="font-serif text-lg sm:text-xl font-black text-stone-900 leading-snug">
            {entry.bookstoreName}
          </h3>
          {entry.headline && (
            <p className="font-serif italic text-xs sm:text-sm text-stone-700">
              “{entry.headline}”
            </p>
          )}
          <div className="flex items-center gap-1 text-xs font-serif text-stone-500">
            <MapPin className="w-3.5 h-3.5 text-[#F43F7A] shrink-0" />
            <span>{locationStr}</span>
            {selectedYear === "all" && (
              <>
                <span>·</span>
                <span className="font-mono text-[11px]">{entry.year}</span>
              </>
            )}
          </div>
        </div>

        {/* Optional Photo */}
        {entry.imageUrl && (
          <div className="relative w-full h-48 rounded-xl overflow-hidden bg-[#FAF8F5] border border-[#E8E2D5]">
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
        <p className="font-serif text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-wrap">
          {entry.summary}
        </p>

        {/* Footer Links: Source Article & Archive Dossier */}
        {(entry.sourceUrl || entry.bookstoreId) && (
          <div className="pt-2.5 border-t border-[#E8E2D5]/70 flex flex-wrap items-center justify-between gap-2 text-xs font-serif">
            {entry.sourceUrl ? (
              <a
                href={entry.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {entry.sourceName ? `Read in ${entry.sourceName}` : "Read Source Article"}
                </span>
              </a>
            ) : (
              <span />
            )}

            {entry.bookstoreId && (
              <Link
                href={`/bookstores/${entry.bookstoreId}`}
                className="inline-flex items-center gap-1 text-[#F43F7A] hover:underline font-semibold"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>View Archive Dossier →</span>
              </Link>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <Header />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Classic Newspaper Broadsheet Masthead */}
        <section className="text-center pb-6 border-b-2 border-stone-900/80 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E8E2D5] text-[11px] font-mono font-bold uppercase tracking-widest text-stone-600 shadow-2xs">
            <Newspaper className="w-3.5 h-3.5 text-[#F43F7A]" />
            <span>The Bookstore Bookmark Archive Gazette</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl font-black text-stone-900 tracking-tight">
            Bookstore News
          </h1>

          <p className="font-serif italic text-base sm:text-lg text-stone-600 max-w-2xl mx-auto">
            Births &amp; Obituaries — chronicling independent bookshops opening their doors and bidding farewell.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3 text-xs font-mono text-stone-600">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
              <Sprout className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {births.length} {births.length === 1 ? "Birth" : "Births"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 border border-stone-300 text-stone-800 font-bold">
              <Feather className="w-3.5 h-3.5 text-[#F43F7A]" />
              <span>
                {obituaries.length} {obituaries.length === 1 ? "Obituary" : "Obituaries"}
              </span>
            </span>
            <span className="text-stone-400">·</span>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1 font-serif text-[#2563EB] hover:underline font-semibold"
            >
              <Send className="w-3 h-3" />
              <span>Know of an opening or closing? Send us a tip →</span>
            </Link>
          </div>
        </section>

        {/* Controls Bar: Year Switcher, View Toggle, Search, Curator Add Button */}
        <section className="p-4 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Year Pills + Column Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] p-1 gap-1">
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    selectedYear === yr
                      ? "bg-stone-900 text-white shadow-2xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {yr}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedYear("all")}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  selectedYear === "all"
                    ? "bg-stone-900 text-white shadow-2xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                All Years
              </button>
            </div>

            <div className="inline-flex items-center rounded-xl bg-[#FAF8F5] border border-[#E8E2D5] p-1 gap-1 text-xs font-serif">
              <button
                type="button"
                onClick={() => setViewFilter("both")}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  viewFilter === "both"
                    ? "bg-white text-stone-900 font-bold shadow-2xs border border-[#E8E2D5]"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Both Columns
              </button>
              <button
                type="button"
                onClick={() => setViewFilter("birth")}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  viewFilter === "birth"
                    ? "bg-emerald-50 text-emerald-900 font-bold shadow-2xs border border-emerald-200"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Births
              </button>
              <button
                type="button"
                onClick={() => setViewFilter("obituary")}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  viewFilter === "obituary"
                    ? "bg-rose-50 text-rose-900 font-bold shadow-2xs border border-rose-200"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Obituaries
              </button>
            </div>
          </div>

          {/* Search & Curator Add */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search shops, cities, states..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8.5 pr-3 py-1.5 text-xs font-serif bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl text-stone-900 focus:outline-hidden focus:border-[#2563EB]"
              />
            </div>

            {isAdmin && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenAdd("birth")}
                className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-serif flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add News Entry</span>
              </Button>
            )}
          </div>
        </section>

        {/* Two-Column Broadsheet Layout: Births (Left) & Obituaries (Right) */}
        <section
          className={`grid grid-cols-1 ${
            viewFilter === "both" ? "lg:grid-cols-2" : "max-w-3xl mx-auto"
          } gap-8 items-start`}
        >
          {/* Column 1: BIRTHS (New Openings) */}
          {(viewFilter === "both" || viewFilter === "birth") && (
            <div data-testid="births-column" className="space-y-4">
              <div className="pb-3 border-b-2 border-emerald-600/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200">
                    <Sprout className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-serif text-xl sm:text-2xl font-black text-stone-900">
                      Births
                    </h2>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-800 font-bold">
                      New Bookstore Openings ·{" "}
                      {selectedYear === "all" ? "All Years" : selectedYear}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd("birth")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-serif font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Birth</span>
                  </button>
                )}
              </div>

              {births.length === 0 ? (
                <div className="p-10 rounded-2xl bg-white/70 border border-dashed border-[#E8E2D5] text-center space-y-2">
                  <Sprout className="w-7 h-7 text-emerald-300 mx-auto" />
                  <p className="font-serif text-sm font-semibold text-stone-700">
                    No bookstore openings recorded for{" "}
                    {selectedYear === "all" ? "this search" : selectedYear} yet.
                  </p>
                  <p className="font-serif text-xs text-stone-500">
                    {isAdmin
                      ? "Click 'Add Birth' above to celebrate a newly opened independent bookshop."
                      : "Know a new indie bookshop that opened this year? Send us a tip on the Contact page!"}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">{births.map(renderNewsCard)}</div>
              )}
            </div>
          )}

          {/* Column 2: OBITUARIES (Closings) */}
          {(viewFilter === "both" || viewFilter === "obituary") && (
            <div data-testid="obituaries-column" className="space-y-4">
              <div className="pb-3 border-b-2 border-stone-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-stone-200/80 text-stone-800 border border-stone-300">
                    <Feather className="w-4 h-4 text-[#F43F7A]" />
                  </div>
                  <div>
                    <h2 className="font-serif text-xl sm:text-2xl font-black text-stone-900">
                      Obituaries
                    </h2>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-stone-600 font-bold">
                      Bookstores That Closed ·{" "}
                      {selectedYear === "all" ? "All Years" : selectedYear}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd("obituary")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-xs font-serif font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Obituary</span>
                  </button>
                )}
              </div>

              {obituaries.length === 0 ? (
                <div className="p-10 rounded-2xl bg-white/70 border border-dashed border-[#E8E2D5] text-center space-y-2">
                  <Feather className="w-7 h-7 text-stone-300 mx-auto" />
                  <p className="font-serif text-sm font-semibold text-stone-700">
                    No bookstore obituaries recorded for{" "}
                    {selectedYear === "all" ? "this search" : selectedYear} yet.
                  </p>
                  <p className="font-serif text-xs text-stone-500">
                    {isAdmin
                      ? "Click 'Add Obituary' above to memorialize a closing bookstore."
                      : "Hopefully this column stays quiet — if you hear of a shop closing, please let us know."}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">{obituaries.map(renderNewsCard)}</div>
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
        defaultYear={typeof selectedYear === "number" ? selectedYear : currentYear}
        archiveBookstores={archiveBookstores}
        onSaved={handleSaved}
      />
    </div>
  );
}
