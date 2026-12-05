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
  const progressPct = Math.round(
    ((totalStates - missingStates.length) / Math.max(1, totalStates)) * 100
  );

  return (
    <div
      data-testid="missing-states-card"
      className="riso-card-organic p-6 sm:p-8 bg-white/85 border border-[#E8E2D5] shadow-xs space-y-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <div
            className="riso-mottle w-10 h-10 rounded-full flex items-center justify-center shrink-0 -rotate-6"
            style={{
              backgroundColor: isComplete ? "#16B81A" : "#F7C600",
              color: isComplete ? "#FFFFFF" : "#1C1917",
            }}
          >
            {isComplete ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <MapPin className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-stone-900 leading-snug">
              States We Have Zero Bookmarks For
            </h3>
            <p className="font-mono text-xs text-[#1276C8] font-semibold mt-0.5">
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
            className="p-1.5 rounded-full text-stone-400 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer shrink-0"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="w-full h-2.5 rounded-full bg-[#EFE9DC] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${progressPct}%`,
              background: "linear-gradient(90deg, #F22C85 0%, #1276C8 60%, #16B81A 100%)",
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono text-stone-500">
          <span>50-State Indie Bookshop Quest</span>
          <span className="font-bold text-stone-700">{progressPct}% complete</span>
        </div>
      </div>

      {isComplete ? (
        <p className="font-serif text-sm text-[#0E7A11] bg-[#D8F6D9]/60 border border-[#16B81A]/30 rounded-2xl p-4 leading-relaxed">
          Every US state is now represented in the archive! We still love trading for new independent bookshops anywhere.
        </p>
      ) : (
        isExpanded && (
          <div className="space-y-3 pt-1">
            <p className="font-serif text-sm text-stone-700 leading-relaxed">
              Have an indie bookstore bookmark from any of these states? We&apos;d especially love to trade for it!
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {missingStates.map((state, idx) => (
                <span
                  key={state}
                  className={`riso-mottle riso-pill inline-flex items-center px-3.5 py-1 text-xs font-mono font-bold text-stone-900 ${
                    idx % 3 === 0
                      ? "-rotate-[0.8deg]"
                      : idx % 3 === 1
                        ? "rotate-[0.7deg]"
                        : ""
                  }`}
                  style={{
                    backgroundColor: idx % 2 === 0 ? "#FDF2C4" : "#FCE0ED",
                  }}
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
