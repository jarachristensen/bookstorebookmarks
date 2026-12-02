import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/news/route";
import { PATCH, DELETE } from "@/app/api/news/[id]/route";
import * as authModule from "@/lib/auth";
import { db, initDb } from "@/db";
import { bookstoreNews, bookstores } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  saveBookstoreDossier,
  updateBookstoreNewsEntry,
  syncAllCurrentYearBookstores,
} from "@/lib/db/mutations";
import { getAllBookstoreNews } from "@/lib/db/queries";

describe("Bookstore News API (/api/news)", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await initDb();
  });

  it("rejects unauthenticated POST requests with 401", async () => {
    vi.spyOn(authModule, "getAdminSession").mockResolvedValue(false);
    const req = new NextRequest("http://localhost:3000/api/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entryType: "birth",
        bookstoreName: "New Chapter Books",
        city: "Austin",
        year: 2026,
        summary: "Grand opening!",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("validates required fields and entryType", async () => {
    vi.spyOn(authModule, "getAdminSession").mockResolvedValue(true);
    const req = new NextRequest("http://localhost:3000/api/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entryType: "invalid-type",
        bookstoreName: "",
        city: "",
        summary: "",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("creates, reads, updates, and deletes a bookstore news entry", async () => {
    vi.spyOn(authModule, "getAdminSession").mockResolvedValue(true);

    const createReq = new NextRequest("http://localhost:3000/api/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entryType: "obituary",
        bookstoreName: "Old Corner Bookshop",
        city: "Portland",
        stateProvince: "Oregon",
        year: 2026,
        eventDate: "November 2026",
        yearsOperating: "1981–2026 · 45 years",
        summary: "Beloved neighborhood shop closed after 45 wonderful years.",
        sourceName: "Oregonian",
        sourceUrl: "https://example.com/old-corner",
      }),
    });

    const createRes = await POST(createReq);
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.success).toBe(true);
    expect(created.entry.entryType).toBe("obituary");
    expect(created.entry.yearsOperating).toBe("1981–2026 · 45 years");

    const id = created.id as string;

    try {
      // GET lists it publicly
      const listRes = await GET();
      expect(listRes.status).toBe(200);
      const list = await listRes.json();
      expect(list.some((item: any) => item.id === id)).toBe(true);

      // PATCH updates summary & headline
      const patchReq = new NextRequest(`http://localhost:3000/api/news/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline: "Farewell to a Portland Landmark",
          summary: "Updated tribute text.",
        }),
      });
      const patchRes = await PATCH(patchReq, { params: { id } });
      expect(patchRes.status).toBe(200);
      const patched = await patchRes.json();
      expect(patched.entry.headline).toBe("Farewell to a Portland Landmark");
      expect(patched.entry.summary).toBe("Updated tribute text.");

      // DELETE removes it
      const delReq = new NextRequest(`http://localhost:3000/api/news/${id}`, {
        method: "DELETE",
      });
      const delRes = await DELETE(delReq, { params: { id } });
      expect(delRes.status).toBe(200);

      const remaining = await db
        .select()
        .from(bookstoreNews)
        .where(eq(bookstoreNews.id, id));
      expect(remaining).toHaveLength(0);
    } finally {
      await db.delete(bookstoreNews).where(eq(bookstoreNews.id, id));
    }
  });

  it("auto-adds Birth & Obituary news entries when a bookstore opens or closes in the current year without duplicating on re-save", async () => {
    const currentYear = new Date().getFullYear();
    const birthStoreId = `test-auto-birth-${Date.now()}`;
    const obitStoreId = `test-auto-obit-${Date.now()}`;
    const historicStoreId = `test-auto-historic-${Date.now()}`;

    try {
      // 1. Bookstore opened in current year -> auto Birth
      await saveBookstoreDossier({
        bookstore: {
          id: birthStoreId,
          name: "Fresh Pages Bookshop",
          city: "Eugene",
          stateProvince: "Oregon",
          country: "United States",
          yearOpened: currentYear,
          isStillOperating: true,
          historicalBlurb: "Newly opened indie bookshop featuring letterpress bookmarks.",
        },
        archivalMedia: [
          {
            mediaType: "photo",
            imageUrl: "/images/fresh-pages-storefront.png",
            caption: "Storefront",
            isStorefront: true,
            mediaTag: "storefront",
          },
        ],
      });

      const birthEntries = await db
        .select()
        .from(bookstoreNews)
        .where(eq(bookstoreNews.bookstoreId, birthStoreId));
      expect(birthEntries).toHaveLength(1);
      expect(birthEntries[0].entryType).toBe("birth");
      expect(birthEntries[0].year).toBe(currentYear);
      expect(birthEntries[0].imageUrl).toBe("/images/fresh-pages-storefront.png");

      // Customize the news entry, then re-save the bookstore — should NOT duplicate or overwrite
      await updateBookstoreNewsEntry(birthEntries[0].id, {
        headline: "Custom Curator Headline",
        summary: "Custom curated summary text.",
      });

      await saveBookstoreDossier({
        bookstore: {
          id: birthStoreId,
          name: "Fresh Pages Bookshop",
          city: "Eugene",
          stateProvince: "Oregon",
          country: "United States",
          yearOpened: currentYear,
          isStillOperating: true,
          historicalBlurb: "Updated bookstore blurb on dossier.",
        },
      });

      const birthEntriesAfterResave = await db
        .select()
        .from(bookstoreNews)
        .where(eq(bookstoreNews.bookstoreId, birthStoreId));
      expect(birthEntriesAfterResave).toHaveLength(1);
      expect(birthEntriesAfterResave[0].headline).toBe("Custom Curator Headline");
      expect(birthEntriesAfterResave[0].summary).toBe("Custom curated summary text.");

      // 2. Bookstore closed in current year -> auto Obituary with yearsOperating
      await saveBookstoreDossier({
        bookstore: {
          id: obitStoreId,
          name: "Sunset Books",
          city: "Santa Cruz",
          stateProvince: "California",
          country: "United States",
          yearOpened: currentYear - 30,
          yearClosed: currentYear,
          isStillOperating: false,
          historicalBlurb: "Thirty wonderful years of independent bookselling.",
        },
      });

      const obitEntries = await db
        .select()
        .from(bookstoreNews)
        .where(eq(bookstoreNews.bookstoreId, obitStoreId));
      expect(obitEntries).toHaveLength(1);
      expect(obitEntries[0].entryType).toBe("obituary");
      expect(obitEntries[0].year).toBe(currentYear);
      expect(obitEntries[0].yearsOperating).toBe(`${currentYear - 30}–${currentYear} · 30 years`);

      // 3. Historic bookstore (opened & closed in past years) -> should NOT create news entry
      await saveBookstoreDossier({
        bookstore: {
          id: historicStoreId,
          name: "Ye Olde Historic Books",
          city: "Boston",
          stateProvince: "Massachusetts",
          country: "United States",
          yearOpened: 1960,
          yearClosed: 1998,
          isStillOperating: false,
          historicalBlurb: "Long closed historic bookshop.",
        },
      });

      const historicEntries = await db
        .select()
        .from(bookstoreNews)
        .where(eq(bookstoreNews.bookstoreId, historicStoreId));
      expect(historicEntries).toHaveLength(0);
    } finally {
      await db.delete(bookstoreNews).where(eq(bookstoreNews.bookstoreId, birthStoreId));
      await db.delete(bookstoreNews).where(eq(bookstoreNews.bookstoreId, obitStoreId));
      await db.delete(bookstoreNews).where(eq(bookstoreNews.bookstoreId, historicStoreId));
      await db.delete(bookstores).where(eq(bookstores.id, birthStoreId));
      await db.delete(bookstores).where(eq(bookstores.id, obitStoreId));
      await db.delete(bookstores).where(eq(bookstores.id, historicStoreId));
    }
  });

  it("syncs pre-existing current-year bookstores automatically and never resurrects deleted auto-synced notices", async () => {
    vi.spyOn(authModule, "getAdminSession").mockResolvedValue(true);
    const currentYear = new Date().getFullYear();
    const preexistingId = `test-preexisting-obit-${Date.now()}`;

    try {
      // Insert a bookstore directly into DB (simulating an existing store before deploy, even with stale isStillOperating=true)
      await db.insert(bookstores).values({
        id: preexistingId,
        name: "Preexisting Closing Shop",
        city: "Chicago",
        stateProvince: "Illinois",
        country: "United States",
        yearOpened: 1990,
        yearClosed: currentYear,
        isStillOperating: true,
        historicalBlurb: "Closed after decades in Chicago.",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      const syncResult = await syncAllCurrentYearBookstores(currentYear);
      expect(syncResult.syncedObituaries).toBeGreaterThanOrEqual(1);

      const visibleBefore = await getAllBookstoreNews();
      const matched = visibleBefore.find((n) => n.bookstoreId === preexistingId);
      expect(matched).toBeDefined();
      expect(matched?.entryType).toBe("obituary");

      // Delete the auto-synced entry via API -> should soft-hide and NOT reappear on next sync
      const delRes = await DELETE(
        new NextRequest(`http://localhost:3000/api/news/${matched!.id}`, {
          method: "DELETE",
        }),
        { params: { id: matched!.id } }
      );
      expect(delRes.status).toBe(200);

      await syncAllCurrentYearBookstores(currentYear);
      const visibleAfter = await getAllBookstoreNews();
      expect(visibleAfter.some((n) => n.bookstoreId === preexistingId)).toBe(false);
    } finally {
      await db.delete(bookstoreNews).where(eq(bookstoreNews.bookstoreId, preexistingId));
      await db.delete(bookstores).where(eq(bookstores.id, preexistingId));
    }
  });
});
