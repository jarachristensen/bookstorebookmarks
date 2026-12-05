"use client";

import React, { useState } from "react";

export interface FAQItem {
  question: string;
  answer: React.ReactNode;
}

const DEFAULT_FAQS: FAQItem[] = [
  {
    question: "Who is behind the bookstore bookmark archive?",
    answer: (
      <p>
        My name is Jara. If it&apos;s not already obvious, I love ephemera, books, city histories and collecting things. Bookstore bookmarks neatly covers all of the above.
      </p>
    ),
  },
  {
    question: "What kind of bookmarks do you want?",
    answer: (
      <p>
        Any bookstore bookmark. New or old, modern or outdated. Eventually I will be adding a separate library for...well...libraries! So any library bookmarks are also welcome. Online bookstore bookmarks are welcome, as are author/publisher bookmarks.
      </p>
    ),
  },
  {
    question: "Can I just send you photographs of my bookmarks?",
    answer: (
      <p>
        Currently I am only cataloging items I have in my physical possession. Part of this project is organizing and protecting the bookmarks to ensure they are around for many decades to come.
      </p>
    ),
  },
  {
    question: "I have some, but they are in terrible condition, do you still want them?",
    answer: (
      <p>
        Anything you have a question about, you can send me a picture on instagram or through email. Don&apos;t be afraid to ask! I don&apos;t mind damaged bookmarks, especially if I don&apos;t have it in my collection.
      </p>
    ),
  },
  {
    question: "Will you buy the bookmarks from me? or pay for shipping?",
    answer: (
      <p>
        This is entirely possible, just send me an email letting me know how many you have/what you are asking. I would be happy to put forth some money to expand this collection.
      </p>
    ),
  },
];

const RISO_STAMP_PALETTE = [
  { bg: "#F22C85", fg: "#FFFFFF" },
  { bg: "#1276C8", fg: "#FFFFFF" },
  { bg: "#F7C600", fg: "#1C1917" },
  { bg: "#16B81A", fg: "#FFFFFF" },
  { bg: "#845EC2", fg: "#FFFFFF" },
];

export function FAQAccordion({ items = DEFAULT_FAQS }: { items?: FAQItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section className="space-y-6">
      <div className="text-center space-y-1.5">
        <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight riso-banner-title">
          Frequently Asked Questions
        </h2>
      </div>

      <div className="divide-y divide-dashed divide-[#DFD5C3] border-y border-dashed border-[#DFD5C3]">
        {items.map((item, idx) => {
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
