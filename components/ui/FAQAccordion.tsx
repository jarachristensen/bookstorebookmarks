"use client";

import React, { useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { FormattedText } from "@/components/ui/FormattedText";

export interface FAQItem {
  question: string;
  answer: React.ReactNode;
}

export interface EditableFAQItem {
  question: string;
  answer: string;
}

export const DEFAULT_ARCHIVE_FAQS: EditableFAQItem[] = [
  {
    question: "Who is behind the bookstore bookmark archive?",
    answer:
      "My name is Jara. If it's not already obvious, I love ephemera, books, city histories and collecting things. Bookstore bookmarks neatly covers all of the above.",
  },
  {
    question: "What kind of bookmarks do you want?",
    answer:
      "Any bookstore bookmark. New or old, modern or outdated. Eventually I will be adding a separate library for...well...libraries! So any library bookmarks are also welcome. Online bookstore bookmarks are welcome, as are author/publisher bookmarks.",
  },
  {
    question: "Can I just send you photographs of my bookmarks?",
    answer:
      "Currently I am only cataloging items I have in my physical possession. Part of this project is organizing and protecting the bookmarks to ensure they are around for many decades to come.",
  },
  {
    question: "I have some, but they are in terrible condition, do you still want them?",
    answer:
      "Anything you have a question about, you can send me a picture on instagram or through email. Don't be afraid to ask! I don't mind damaged bookmarks, especially if I don't have it in my collection.",
  },
  {
    question: "Will you buy the bookmarks from me? or pay for shipping?",
    answer:
      "This is entirely possible, just send me an email letting me know how many you have/what you are asking. I would be happy to put forth some money to expand this collection.",
  },
];

export function parseEditableFaqs(raw?: string | null): EditableFAQItem[] {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => ({
          question: typeof item?.question === "string" ? item.question : "",
          answer: typeof item?.answer === "string" ? item.answer : "",
        }));
      }
    } catch {}
  }
  return DEFAULT_ARCHIVE_FAQS;
}

const RISO_STAMP_PALETTE = [
  { bg: "#F22C85", fg: "#FFFFFF" },
  { bg: "#1276C8", fg: "#FFFFFF" },
  { bg: "#F7C600", fg: "#1C1917" },
  { bg: "#16B81A", fg: "#FFFFFF" },
  { bg: "#845EC2", fg: "#FFFFFF" },
];

export interface FAQAccordionProps {
  items?: FAQItem[];
  editableItems?: EditableFAQItem[];
  isEditing?: boolean;
  onChangeItems?: (next: EditableFAQItem[]) => void;
}

export function FAQAccordion({
  items,
  editableItems,
  isEditing = false,
  onChangeItems,
}: FAQAccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  // Inline Curator Edit Mode for FAQs
  if (isEditing && onChangeItems) {
    const list = editableItems ?? DEFAULT_ARCHIVE_FAQS;

    const handleFieldChange = (
      index: number,
      field: "question" | "answer",
      value: string
    ) => {
      const updated = list.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      );
      onChangeItems(updated);
    };

    const handleAdd = () => {
      onChangeItems([
        ...list,
        { question: "New question?", answer: "Write your answer here..." },
      ]);
    };

    const handleRemove = (index: number) => {
      onChangeItems(list.filter((_, i) => i !== index));
    };

    const handleMove = (index: number, direction: -1 | 1) => {
      const target = index + direction;
      if (target < 0 || target >= list.length) return;
      const updated = [...list];
      [updated[index], updated[target]] = [updated[target], updated[index]];
      onChangeItems(updated);
    };

    return (
      <section className="space-y-6">
        <div className="text-center space-y-1.5">
          <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight riso-banner-title">
            Frequently Asked Questions
          </h2>
          <p className="text-xs font-mono text-[#1276C8]">
            Edit questions &amp; answers below (supports *italics*, **bold**, and markdown links)
          </p>
        </div>

        <div className="space-y-4">
          {list.map((faq, idx) => {
            const stamp = RISO_STAMP_PALETTE[idx % RISO_STAMP_PALETTE.length];
            const numLabel = String(idx + 1).padStart(2, "0");

            return (
              <div
                key={idx}
                className="p-4 sm:p-5 riso-card-organic bg-white/85 border border-dashed border-[#DFD5C3] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`riso-mottle w-7 h-7 rounded-full shrink-0 inline-flex items-center justify-center font-mono text-[11px] font-black ${
                        idx % 2 === 0 ? "-rotate-6" : "rotate-6"
                      }`}
                      style={{ backgroundColor: stamp.bg, color: stamp.fg }}
                    >
                      {numLabel}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-stone-600 uppercase tracking-wider">
                      FAQ #{idx + 1}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move FAQ ${idx + 1} up`}
                      title="Move up"
                      className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === list.length - 1}
                      aria-label={`Move FAQ ${idx + 1} down`}
                      title="Move down"
                      className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(idx)}
                      aria-label={`Delete FAQ ${idx + 1}`}
                      title="Delete question"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider block">
                    Question
                  </label>
                  <input
                    type="text"
                    value={faq.question}
                    onChange={(e) => handleFieldChange(idx, "question", e.target.value)}
                    placeholder="Question..."
                    className="w-full px-3 py-2 text-sm font-serif font-bold text-stone-900 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl focus:outline-hidden focus:border-[#1276C8]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider block">
                    Answer
                  </label>
                  <textarea
                    rows={3}
                    value={faq.answer}
                    onChange={(e) => handleFieldChange(idx, "answer", e.target.value)}
                    placeholder="Answer..."
                    className="w-full px-3 py-2 text-sm font-serif text-stone-800 bg-[#FAF8F5] border border-[#E8E2D5] rounded-xl focus:outline-hidden focus:border-[#1276C8] leading-relaxed"
                  />
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleAdd}
            className="w-full py-3 px-4 riso-card-organic border-2 border-dashed border-[#DFD5C3] bg-white/70 hover:bg-white text-stone-800 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#F22C85]" />
            <span>Add Another Question</span>
          </button>
        </div>
      </section>
    );
  }

  // Read Mode
  const displayItems: FAQItem[] = items
    ? items
    : (editableItems ?? DEFAULT_ARCHIVE_FAQS).map((faq) => ({
        question: faq.question,
        answer: <FormattedText text={faq.answer} />,
      }));

  return (
    <section className="space-y-6">
      <div className="text-center space-y-1.5">
        <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight riso-banner-title">
          Frequently Asked Questions
        </h2>
      </div>

      <div className="divide-y divide-dashed divide-[#DFD5C3] border-y border-dashed border-[#DFD5C3]">
        {displayItems.map((item, idx) => {
          const isOpen = openIndex === idx;
          const stamp = RISO_STAMP_PALETTE[idx % RISO_STAMP_PALETTE.length];
          const numLabel = String(idx + 1).padStart(2, "0");

          return (
            <div key={idx} className="py-1">
              <button
                type="button"
                onClick={() => toggle(idx)}
                className="w-full py-4 px-1 sm:px-2 text-left flex items-center justify-between gap-4 cursor-pointer group"
                aria-expanded={isOpen}
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`riso-mottle w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center font-mono text-xs font-black ${
                      idx % 2 === 0 ? "-rotate-6" : "rotate-6"
                    }`}
                    style={{ backgroundColor: stamp.bg, color: stamp.fg }}
                  >
                    {numLabel}
                  </span>
                  <span className="font-serif font-bold text-base sm:text-lg text-stone-900 group-hover:text-[#F22C85] transition-colors leading-snug">
                    {item.question}
                  </span>
                </div>
                <span
                  aria-hidden="true"
                  className={`font-mono text-xl font-bold text-[#1276C8] shrink-0 transition-transform duration-200 leading-none select-none ${
                    isOpen ? "rotate-45 text-[#F22C85]" : ""
                  }`}
                >
                  +
                </span>
              </button>

              {isOpen && (
                <div className="pb-5 pl-12 sm:pl-14 pr-4 sm:pr-6 font-serif text-sm sm:text-base text-stone-700 leading-relaxed">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
