"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/ui/Header";
import { Footer } from "@/components/ui/Footer";
import { CuratorPageToolbar } from "@/components/admin/CuratorPageToolbar";
import {
  FAQAccordion,
  DEFAULT_ARCHIVE_FAQS,
  parseEditableFaqs,
} from "@/components/ui/FAQAccordion";
import { VisualTextarea } from "@/components/ui/VisualTextarea";
import { FormattedText } from "@/components/ui/FormattedText";
import { ArrowRight, Instagram } from "lucide-react";

const DEFAULT_CONTENT = {
  hero_subtitle:
    "A digital sanctuary dedicated to the often overlooked artistry and history of bookstore bookmarks, and the bookstores that created them.",
  essay_title: "The Ephemera of Reading",
  essay_p1:
    "A universal experience. You hand the clerk your money, but before the bookseller hands over your stack of books, they quietly slip a small piece of cardstock between the pages. The bookstore bookmark. It's free, utilitarian, and easily forgotten and discarded.",
  essay_p2:
    "Yet these humble slips of paper—printed on cardstock, or even just printer paper, adorned with illustrations, stamped with opening hours and poetic slogans—became tangible relics of literary communities. They marked not only our place in a novel, but a specific moment in time and geography.",
  essay_p3:
    "A bookmark is the quietest ambassador of a bookstore. Decades after the OPEN has dimmed and the lease has expired, the bookmark remains. Often inside a forgotten volume.",
  quote_callout:
    "“A bit like viewing gravestones, they underscore the often-fleeting nature of success” — Larry Hoefling, Owner of the (now closed) McHuston's Bookstore in Broken Arrow, OK.",
  mission_title: "Our Archival Mission:",
  mission_body:
    "The Bookstore Bookmark Archive was established to preserve, catalog, and research these ephemeral pieces of history and learn about the bookstores that distributed them.",
  mission_p1:
    "This archive exists to preserve the physical slips of cardstock that bookstores produced to guide our reading and anchor us to their shelves.",
  mission_p2:
    "Independent bookstores are vital community anchors. As bookshops navigate shifting economic headwinds, their bookmarks preserve the addresses, graphic designs, telephone numbers, and cultural histories of brick-and-mortar booksellers across the globe.",
  contribute_title: "Help Us Preserve More Bookmarks",
  contribute_desc:
    "Do you have vintage bookstore bookmarks tucked away in your personal library? We welcome contributions from readers, collectors, and booksellers.",
  faqs_json: JSON.stringify(DEFAULT_ARCHIVE_FAQS),
};

export function EditableAboutPage({
  initialContent = {},
}: {
  initialContent?: Record<string, string>;
}) {
  const searchParams = useSearchParams();
  const isEditing = searchParams?.get("edit") === "true";

  const [content, setContent] = useState<Record<string, string>>({
    ...DEFAULT_CONTENT,
    ...initialContent,
  });

  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, string>>({
    ...DEFAULT_CONTENT,
    ...initialContent,
  });

  // Restore draft from localStorage if available
  useEffect(() => {
    try {
      const draft = localStorage.getItem("draft_page_about");
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed && typeof parsed === "object") {
          setContent((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {}
  }, []);

  const hasUnsavedChanges =
    JSON.stringify(content) !== JSON.stringify(savedSnapshot);

  const handleChange = (key: string, value: string) => {
    setContent((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem("draft_page_about", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleSave = async (): Promise<boolean | void> => {
    const res = await fetch("/api/pages/about", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sections: content }),
    });

    if (res.status === 401) {
      return false;
    }

    if (!res.ok) {
      throw new Error(`Failed to save: ${res.statusText}`);
    }

    const data = await res.json();
    if (data.success && data.content) {
      setSavedSnapshot({ ...DEFAULT_CONTENT, ...data.content });
      setContent({ ...DEFAULT_CONTENT, ...data.content });
      try {
        localStorage.removeItem("draft_page_about");
      } catch {}
    }
  };

  const cleanMissionBadge = (content.mission_title || "Our Archival Mission")
    .replace(/:\s*$/, "")
    .trim();

  const currentFaqs = useMemo(
    () => parseEditableFaqs(content.faqs_json),
    [content.faqs_json]
  );

  return (
    <div className="min-h-screen flex flex-col riso-paper-flecks text-[#18181B]">
      {/* Hidden SVG Wobble Filter for Authentic Hand-Inked Risograph Edges */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="riso-edge-about" x="-6%" y="-6%" width="112%" height="112%">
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

      {/* Borderless Full-Width Flecked Paper Canvas (Option A: Flowing Risograph Zine) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-24 space-y-8">
        {/* 1. Hero Banner Artwork & Cerulean Italic Subtitle */}
        <section className="w-full flex flex-col items-center space-y-4">
          <h1 className="sr-only">About the Archive — Keeping Our Place in Literary History</h1>
          <div className="relative w-full max-w-2xl aspect-[1606/267] select-none mx-auto">
            <Image
              src="/images/about-banner.png"
              alt="About The Bookstore Bookmark Archive"
              fill
              unoptimized
              priority
              className="object-contain object-center w-full h-full"
            />
          </div>

          {isEditing ? (
            <div className="w-full max-w-2xl">
              <VisualTextarea
                label="Edit Hero Subtitle:"
                value={content.hero_subtitle}
                onChange={(val) => handleChange("hero_subtitle", val)}
                rows={3}
              />
            </div>
          ) : (
            <p className="font-sans italic text-sm sm:text-base text-[#1276C8] max-w-2xl text-center mx-auto leading-relaxed">
              {content.hero_subtitle}
            </p>
          )}
        </section>

        {/* 2. Signature Looping Blue Ribbon + Green Knot + Pink Tassel Divider */}
        <div className="flex items-center justify-center py-0.5 select-none" aria-hidden="true">
          <svg
            viewBox="0 0 760 56"
            className="w-full max-w-2xl h-11 sm:h-12 overflow-visible"
            style={{ filter: "url(#riso-edge-about)" }}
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

        {/* 3. Flowing Editorial Story & Essay Directly on Flecked Paper */}
        <section className="max-w-3xl mx-auto space-y-7 pt-2">
          {/* Misregistered Risograph Title */}
          <div className="text-center">
            {isEditing ? (
              <div className="text-left space-y-1">
                <label className="text-[10px] font-mono font-bold text-[#F22C85] uppercase tracking-wider block">
                  Essay Title
                </label>
                <input
                  type="text"
                  value={content.essay_title}
                  onChange={(e) => handleChange("essay_title", e.target.value)}
                  className="w-full p-2.5 font-serif text-xl sm:text-2xl font-bold text-stone-900 bg-white/90 border border-dashed border-[#F22C85]/50 rounded-xl focus:border-[#1276C8] focus:outline-hidden"
                />
              </div>
            ) : (
              <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight riso-banner-title">
                {content.essay_title}
              </h2>
            )}
          </div>

          {isEditing ? (
            <div className="space-y-4 bg-white/80 p-5 sm:p-6 riso-card-organic border border-dashed border-[#DFD5C3]">
              <VisualTextarea
                label="Essay Paragraph 1:"
                value={content.essay_p1}
                onChange={(val) => handleChange("essay_p1", val)}
                rows={3}
              />

              <VisualTextarea
                label="Essay Paragraph 2:"
                value={content.essay_p2}
                onChange={(val) => handleChange("essay_p2", val)}
                rows={3}
              />

              <VisualTextarea
                label="Essay Paragraph 3:"
                value={content.essay_p3}
                onChange={(val) => handleChange("essay_p3", val)}
                rows={3}
              />

              <VisualTextarea
                label="Larry Hoefling Quote Callout:"
                value={content.quote_callout}
                onChange={(val) => handleChange("quote_callout", val)}
                rows={2}
              />

              <div className="pt-4 border-t border-dashed border-[#DFD5C3] space-y-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-stone-700 uppercase tracking-wider block">
                    Mission Section Title:
                  </label>
                  <input
                    type="text"
                    value={content.mission_title}
                    onChange={(e) => handleChange("mission_title", e.target.value)}
                    className="w-full p-2 font-serif text-lg font-bold text-stone-900 bg-[#FAF8F5] border border-dashed border-stone-300 rounded-lg"
                  />
                </div>
                <VisualTextarea
                  label="Mission Body:"
                  value={content.mission_body}
                  onChange={(val) => handleChange("mission_body", val)}
                  rows={2}
                />
              </div>
            </div>
          ) : (
            <>
              {/* Editorial Essay Paragraphs */}
              <div className="space-y-5 font-serif text-stone-800 text-base sm:text-[17px] leading-[1.8]">
                <FormattedText text={content.essay_p1} className="riso-dropcap" />
                <FormattedText text={content.essay_p2} />
                <FormattedText text={content.essay_p3} />
              </div>

              {/* Hand-Inked Risograph Pull-Quote Slip */}
              {content.quote_callout && (
                <blockquote className="relative my-8 px-6 py-5 sm:px-8 sm:py-6 riso-card-organic bg-[#FDF2C4]/55 border-l-4 border-[#F22C85] -rotate-[0.4deg]">
                  <span
                    aria-hidden="true"
                    className="font-serif text-5xl leading-none text-[#F22C85]/45 absolute top-2 left-3 select-none"
                  >
                    &ldquo;
                  </span>
                  <div className="pl-5 font-serif italic text-base sm:text-lg text-stone-900 leading-relaxed">
                    <FormattedText text={content.quote_callout} />
                  </div>
                </blockquote>
              )}

              {/* Our Archival Mission */}
              <div className="pt-5 border-t border-dashed border-[#DFD5C3] space-y-3">
                <div>
                  <h3 className="inline-block">
                    <span
                      className="riso-mottle riso-pill px-3.5 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-white -rotate-1 inline-block"
                      style={{ backgroundColor: "#16B81A" }}
                    >
                      {cleanMissionBadge}
                    </span>
                  </h3>
                </div>
                <FormattedText
                  text={content.mission_body}
                  className="font-serif text-base sm:text-[17px] text-stone-800 leading-[1.8]"
                />
              </div>
            </>
          )}

          {/* Mottled Risograph Action Pills */}
          <div className="pt-4 flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <a
              href="https://www.instagram.com/bookstorebookmarks"
              target="_blank"
              rel="noopener noreferrer"
              className="riso-mottle riso-pill inline-flex items-center gap-2 px-5 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-white -rotate-[0.6deg] hover:scale-[1.03] transition-transform"
              style={{
                backgroundColor: "#F22C85",
                boxShadow: "3px 3px 0px rgba(28, 25, 23, 0.14)",
              }}
            >
              <Instagram className="w-4 h-4 shrink-0" />
              <span>Follow @bookstorebookmarks</span>
            </a>

            <Link
              href="/contact"
              className="riso-mottle riso-pill inline-flex items-center gap-2 px-5 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-white rotate-[0.6deg] hover:scale-[1.03] transition-transform"
              style={{
                backgroundColor: "#1276C8",
                boxShadow: "3px 3px 0px rgba(28, 25, 23, 0.14)",
              }}
            >
              <span>Donate a Bookmark / Share a Story</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>

            <Link
              href="/trading"
              className="riso-mottle riso-pill inline-flex items-center gap-2 px-5 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-stone-900 -rotate-[0.4deg] hover:scale-[1.03] transition-transform"
              style={{
                backgroundColor: "#F7C600",
                boxShadow: "3px 3px 0px rgba(28, 25, 23, 0.14)",
              }}
            >
              <span>Browse Bookmark Bazaar</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        </section>

        {/* 4. Subtle Dashed Q & A Section Divider */}
        <div
          className="max-w-3xl mx-auto pt-4 flex items-center gap-4 select-none"
          aria-hidden="true"
        >
          <div className="flex-1 border-t-2 border-dashed border-[#DFD5C3]" />
          <span
            className="riso-mottle riso-pill px-3 py-0.5 text-[10px] font-mono font-bold uppercase text-[#1276C8]"
            style={{ backgroundColor: "#DCEEFB" }}
          >
            Q &amp; A
          </span>
          <div className="flex-1 border-t-2 border-dashed border-[#DFD5C3]" />
        </div>

        {/* 5. Interactive Risograph FAQ Section (Editable in Curator Edit Mode) */}
        <div className="max-w-3xl mx-auto pt-1">
          <FAQAccordion
            editableItems={currentFaqs}
            isEditing={isEditing}
            onChangeItems={(nextFaqs) =>
              handleChange("faqs_json", JSON.stringify(nextFaqs))
            }
          />
        </div>
      </main>

      {/* Floating Curator Toolbar in Edit Mode */}
      {isEditing && (
        <CuratorPageToolbar
          pageName="About Archive"
          hasUnsavedChanges={hasUnsavedChanges}
          onSave={handleSave}
        />
      )}

      <Footer />
    </div>
  );
}
