"use client";

import React from "react";
import { Trophy, Award, Medal, BookOpen } from "lucide-react";
import { TraderLeaderboardEntry } from "@/lib/utils/trader-leaderboard";

export interface TraderLeaderboardProps {
  entries: TraderLeaderboardEntry[];
}

export function TraderLeaderboard({ entries }: TraderLeaderboardProps) {
  return (
    <div className="w-full riso-card-organic bg-white/85 border border-[#E8E2D5] p-6 sm:p-8 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex items-start gap-3.5 border-b border-dashed border-[#DFD5C3] pb-4">
        <div
          className="riso-mottle w-10 h-10 rounded-full flex items-center justify-center shrink-0 -rotate-6 text-white"
          style={{ backgroundColor: "#16B81A" }}
        >
          <Trophy className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-serif font-black text-xl text-stone-900 tracking-tight">
            Top Traders
          </h3>
          <p className="text-xs sm:text-sm font-serif text-[#1276C8] italic">
            Most active collectors by accepted trade volume
          </p>
        </div>
      </div>

      {/* Leaderboard Table / List */}
      {entries.length === 0 ? (
        <div className="py-10 px-4 text-center space-y-2 rounded-2xl bg-[#FAF8F5]/80 border border-dashed border-[#DFD5C3]">
          <BookOpen className="w-7 h-7 mx-auto text-[#1276C8]/60" />
          <p className="text-sm font-serif text-stone-700 font-semibold">
            No completed swaps recorded yet.
          </p>
          <p className="text-xs font-serif text-stone-500 italic">
            Propose an exchange to be crowned our first top trader!
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry, index) => {
            const rank = index + 1;
            let badgeBg = "#EFE9DC";
            let badgeText = "#44403C";
            let Icon = null;

            if (rank === 1) {
              badgeBg = "#F7C600";
              badgeText = "#1C1917";
              Icon = Award;
            } else if (rank === 2) {
              badgeBg = "#DCEEFB";
              badgeText = "#0E5A99";
              Icon = Medal;
            } else if (rank === 3) {
              badgeBg = "#FCE0ED";
              badgeText = "#B81961";
              Icon = Medal;
            }

            return (
              <div
                key={`${entry.collectorInitials}-${rank}`}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF8F5]/90 border border-[#E8E2D5] hover:border-[#1276C8]/50 transition-colors text-xs sm:text-sm font-serif"
              >
                {/* Left: Rank & Initials */}
                <div className="flex items-center gap-3">
                  <div
                    className={`riso-mottle ${
                      Icon ? "h-8 px-2.5 gap-1" : "w-8 h-8"
                    } rounded-full flex items-center justify-center text-xs font-mono font-bold`}
                    style={{ backgroundColor: badgeBg, color: badgeText }}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                    <span>{rank}</span>
                  </div>
                  <div>
                    <span className="font-bold text-stone-900 tracking-wide text-sm">
                      Collector {entry.collectorInitials}
                    </span>
                    <span className="block text-[11px] text-stone-500 font-mono">
                      {entry.tradesCount} {entry.tradesCount === 1 ? "swap" : "swaps"} completed
                    </span>
                  </div>
                </div>

                {/* Right: Quantity */}
                <div className="text-right">
                  <span className="font-mono font-black text-base text-[#1276C8]">
                    {entry.totalBookmarksTraded}
                  </span>
                  <span className="block text-[11px] text-stone-500 font-serif">
                    {entry.totalBookmarksTraded === 1 ? "bookmark" : "bookmarks"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
