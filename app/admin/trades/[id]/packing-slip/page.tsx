import React from "react";
import { redirect, notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import {
  getTradeProposalById,
  getBookmarksWithBookstores,
  getAllNonBookstoreBookmarks,
} from "@/lib/db/queries";
import {
  PackingSlipClient,
  PackingSlipItem,
} from "@/components/admin/PackingSlipClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trade Packing Slip | Curator's Cabinet",
};

export default async function TradePackingSlipPage({
  params,
}: {
  params: { id: string };
}) {
  const isAuth = await getAdminSession();
  if (!isAuth) {
    redirect("/admin/login");
  }

  const [proposal, allBookmarks, allOtherBookmarks] = await Promise.all([
    getTradeProposalById(params.id),
    getBookmarksWithBookstores(),
    getAllNonBookstoreBookmarks(),
  ]);

  if (!proposal) {
    notFound();
  }

  let rawSnapshot: Array<{
    id: string;
    title: string;
    bookstoreName?: string;
    category?: string;
    accessionNo?: string;
    frontImageUrl?: string;
    quantity?: number;
  }> = [];

  try {
    rawSnapshot = JSON.parse(proposal.requestedBookmarksSnapshot || "[]");
  } catch {}

  const bookmarkMap = new Map(allBookmarks.map((b) => [b.id, b]));
  const otherMap = new Map(allOtherBookmarks.map((b) => [b.id, b]));

  const items: PackingSlipItem[] = rawSnapshot.map((item) => {
    const liveBm = bookmarkMap.get(item.id);
    const liveOther = otherMap.get(item.id);

    return {
      id: item.id,
      title: item.title,
      source:
        item.bookstoreName ||
        liveBm?.bookstore?.name ||
        item.category ||
        liveOther?.category ||
        "Ephemera",
      accessionNo: item.accessionNo || liveBm?.accessionNo || undefined,
      frontImageUrl: item.frontImageUrl || liveBm?.frontImageUrl || liveOther?.frontImageUrl,
      quantity: Math.max(1, Number(item.quantity) || 1),
      tradeCondition: liveBm?.tradeCondition || liveOther?.tradeCondition || null,
    };
  });

  return (
    <PackingSlipClient
      proposalId={proposal.id}
      collectorName={proposal.collectorName}
      collectorEmail={proposal.collectorEmail}
      status={proposal.status}
      createdAt={proposal.createdAt}
      offeredItems={proposal.offeredItems}
      items={items}
    />
  );
}
