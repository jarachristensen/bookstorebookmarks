"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Printer, ArrowLeft, CheckSquare, Square, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface PackingSlipItem {
  id: string;
  title: string;
  source: string;
  accessionNo?: string;
  frontImageUrl?: string;
  quantity: number;
  tradeCondition?: string | null;
}

export interface PackingSlipClientProps {
  proposalId: string;
  collectorName: string;
  collectorEmail: string;
  status: string;
  createdAt: string;
  offeredItems: string;
  items: PackingSlipItem[];
}

export function PackingSlipClient({
  proposalId,
  collectorName,
  collectorEmail,
  status,
  createdAt,
  offeredItems,
  items,
}: PackingSlipClientProps) {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalCopies = items.reduce((sum, item) => sum + Math.max(1, item.quantity), 0);
  const formattedDate = new Date(createdAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-[#FAF8F5] print:bg-white py-6 px-4 sm:px-6 print:p-0">
      {/* Screen-only Action Toolbar */}
      <div className="max-w-3xl mx-auto mb-5 flex items-center justify-between gap-3 print:hidden">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-serif text-stone-600 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Curator&apos;s Cabinet</span>
        </Link>

        <div className="flex items-center gap-2">
          {checkedIds.size > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCheckedIds(new Set())}
              className="text-xs font-serif bg-white border-[#E8E2D5] cursor-pointer"
            >
              Reset Checks
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-serif flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Packing Slip</span>
          </Button>
        </div>
      </div>

      {/* Printable Archival Packing Slip Sheet */}
      <article
        data-testid="packing-slip-sheet"
        className="max-w-3xl mx-auto bg-white border border-[#E8E2D5] rounded-2xl shadow-sm p-6 sm:p-10 space-y-6 print:border-0 print:shadow-none print:rounded-none print:p-4"
      >
        {/* Slip Header */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-stone-900">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-stone-900 shrink-0" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-stone-600">
                The Bookstore Bookmark Archive
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
              Trade Packing Slip
            </h1>
            <p className="font-mono text-xs text-stone-500">
              Order Ref: <span className="font-bold text-stone-800">{proposalId}</span>
            </p>
          </div>

          <div className="sm:text-right space-y-1 font-mono text-xs text-stone-700">
            <div>
              <span className="text-stone-500">Date: </span>
              <span className="font-semibold text-stone-900" suppressHydrationWarning>
                {formattedDate}
              </span>
            </div>
            <div>
              <span className="text-stone-500">Status: </span>
              <span className="uppercase font-bold text-stone-900">{status}</span>
            </div>
            <div>
              <span className="text-stone-500">Total to Pack: </span>
              <span className="font-black text-stone-900">
                {totalCopies} {totalCopies === 1 ? "copy" : "copies"} ({items.length}{" "}
                {items.length === 1 ? "title" : "titles"})
              </span>
            </div>
          </div>
        </header>

        {/* Recipient & Mailing Notes Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-stone-300 bg-stone-50/50 print:bg-white space-y-1">
            <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Trading Partner / Recipient
            </span>
            <p className="font-serif font-bold text-base text-stone-900">{collectorName}</p>
            <p className="font-mono text-xs text-stone-700">{collectorEmail}</p>
          </div>

          <div className="p-4 rounded-xl border border-dashed border-stone-400 bg-white space-y-1 min-h-[88px]">
            <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Mailing Address / Tracking # (Handwritten Notes)
            </span>
          </div>
        </section>

        {/* Itemized Packing Checklist */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-stone-900">
              Packing Checklist — Requested Bookmarks
            </h2>
            <span className="font-mono text-[10px] text-stone-500 print:hidden">
              Click boxes to check off on screen, or print blank
            </span>
          </div>

          <div className="border border-stone-300 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-100 print:bg-stone-100 border-b border-stone-300 font-mono text-[10px] uppercase tracking-wider text-stone-700">
                  <th className="py-2.5 px-3 w-12 text-center">Pack</th>
                  <th className="py-2.5 px-3">Specimen</th>
                  <th className="py-2.5 px-3 w-28">Ref / Acc #</th>
                  <th className="py-2.5 px-3 w-24 text-right">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {items.map((item) => {
                  const isChecked = checkedIds.has(item.id);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => toggleChecked(item.id)}
                      className={`cursor-pointer transition-colors ${
                        isChecked ? "bg-emerald-50/40 print:bg-white" : "bg-white"
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3 text-center align-middle">
                        <span
                          aria-label={`Check off ${item.title}`}
                          className="inline-flex items-center justify-center text-stone-900"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-5 h-5 text-emerald-700 print:text-stone-900" />
                          ) : (
                            <Square className="w-5 h-5 text-stone-800" />
                          )}
                        </span>
                      </td>

                      {/* Thumbnail + Title + Source + Condition */}
                      <td className="py-3 px-3 align-middle">
                        <div className="flex items-center gap-3">
                          {item.frontImageUrl && (
                            <div className="relative w-8 h-14 bg-stone-100 rounded border border-stone-200 overflow-hidden shrink-0">
                              <Image
                                src={item.frontImageUrl}
                                alt={item.title}
                                fill
                                unoptimized
                                className="object-contain p-0.5"
                              />
                            </div>
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <p
                              className={`font-serif font-bold text-sm text-stone-900 ${
                                isChecked ? "line-through text-stone-500 print:no-underline print:text-stone-900" : ""
                              }`}
                            >
                              {item.title}
                            </p>
                            <p className="font-serif text-xs text-stone-600">{item.source}</p>
                            {item.tradeCondition && (
                              <p className="font-serif text-[11px] text-amber-900 bg-amber-50 print:bg-white print:text-stone-800 border border-amber-200 print:border-stone-300 rounded px-2 py-0.5 inline-block mt-1">
                                <strong>Duplicate Note:</strong> {item.tradeCondition}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Accession Number */}
                      <td className="py-3 px-3 font-mono text-xs text-stone-600 align-middle">
                        {item.accessionNo || "—"}
                      </td>

                      {/* Quantity */}
                      <td className="py-3 px-3 text-right align-middle">
                        <span
                          className={`inline-flex items-center justify-center px-2.5 py-1 rounded-md font-mono text-xs font-black border ${
                            item.quantity > 1
                              ? "bg-amber-100 text-stone-900 border-stone-900 print:bg-white"
                              : "bg-stone-100 text-stone-800 border-stone-300 print:bg-white"
                          }`}
                        >
                          ×{item.quantity}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-stone-50 border-t-2 border-stone-900 font-mono text-xs font-bold text-stone-900">
                  <td colSpan={3} className="py-2.5 px-3 text-right uppercase tracking-wider">
                    Total Bookmarks to Pack
                  </td>
                  <td className="py-2.5 px-3 text-right text-sm font-black">
                    {totalCopies}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* What Collector Offered */}
        <section className="p-4 rounded-xl border border-stone-300 bg-stone-50/50 print:bg-white space-y-1.5">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-stone-600">
            Expected In Exchange From {collectorName}
          </span>
          <p className="font-serif text-xs text-stone-800 whitespace-pre-wrap leading-relaxed">
            {offeredItems}
          </p>
        </section>

        {/* Footer Sign-off */}
        <footer className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-stone-500">
          <span>Packed By: ______________________</span>
          <span>Date Mailed: ____ / ____ / 20____</span>
        </footer>
      </article>
    </div>
  );
}
