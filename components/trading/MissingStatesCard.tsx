"use client";

import React, { useState } from "react";
import { MapPin, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { MissingUSStatesResult } from "@/lib/utils/us-states";

export interface MissingStatesCardProps {
  data: MissingUSStatesResult;
}

export function MissingStatesCard({ data }: MissingStatesCardProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const { missingStates, representedStates, totalStates } = data;
  const isComplete = missingStates.length === 0;

  return (
    <div
      data-testid="missing-states-card"
      className="p-4 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <div className="p-1.5 rounded-lg bg-[#F43F7A]/10 text-[#F43F7A] border border-[#F43F7A]/20 shrink-0 mt-0.5">
            {isComplete ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <MapPin className="w-3.5 h-3.5" />
            )}
          </div>
          <div>
            <h3 className="font-serif text-sm font-bold text-stone-900 leading-snug">
              States We Have Zero Bookmarks For
            </h3>
            <p className="font-mono text-[10px] text-stone-500 mt-0.5">
              {isComplete
                ? `All ${totalStates} US states represented!`
                : `${missingStates.length} of ${totalStates} US states needed · ${representedStates.length} collected`}
            </p>
          </div>
        </div>

        {!isComplete && (
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            aria-label={isExpanded ? "Collapse missing states list" : "Expand missing states list"}
            className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer shrink-0"
          >
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {isComplete ? (
        <p className="font-serif text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 leading-relaxed">
          Every US state is now represented in the archive! We still love trading for new independent bookshops anywhere.
        </p>
      ) : (
        isExpanded && (
          <div className="space-y-2">
            <p className="font-serif text-[11px] text-stone-600 leading-relaxed">
              Have an indie bookstore bookmark from any of these states? We&apos;d especially love to trade for it!
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {missingStates.map((state) => (
                <span
                  key={state}
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-serif font-medium bg-[#FAF8F5] text-stone-700 border border-[#E8E2D5]"
                >
                  {state}
                </span>
              ))}
            </div>
          </div>
        )
      )}
    </div>
  );
}
