import React, { Suspense } from "react";
import { getPageContent } from "@/lib/db/page-content";
import {
  getTradeBookmarks,
  getTradeNonBookstoreBookmarks,
  getAllTradeProposals,
  getMissingUSStates,
} from "@/lib/db/queries";
import { getAdminSession } from "@/lib/auth";
import { TradingHubClient } from "@/components/trading/TradingHubClient";
import { computeTraderLeaderboard } from "@/lib/utils/trader-leaderboard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Bookmark Bazaar | The Bookstore Bookmark Archive",
  description:
    "Browse available duplicate bookstore bookmarks and literary ephemera in the archive and propose trades.",
};

export default async function TradingPage() {
  const [
    content,
    tradeBookmarks,
    tradeOtherBookmarks,
    tradeProposals,
    missingStates,
    isAdmin,
  ] = await Promise.all([
    getPageContent("trading"),
    getTradeBookmarks(),
    getTradeNonBookstoreBookmarks(),
    getAllTradeProposals(),
    getMissingUSStates(),
    getAdminSession(),
  ]);

  const leaderboard = computeTraderLeaderboard(tradeProposals);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen riso-paper-flecks flex items-center justify-center">
          <p className="font-serif text-sm text-stone-500 animate-pulse">
            Loading Bookmark Bazaar...
          </p>
        </div>
      }
    >
      <TradingHubClient
        initialBookmarks={tradeBookmarks}
        initialOtherBookmarks={tradeOtherBookmarks}
        initialContent={content}
        initialLeaderboard={leaderboard}
        missingStatesData={missingStates}
        isAdmin={isAdmin}
      />
    </Suspense>
  );
}
