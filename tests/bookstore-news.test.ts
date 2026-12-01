import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/news/route";
import { PATCH, DELETE } from "@/app/api/news/[id]/route";
import * as authModule from "@/lib/auth";
import { db, initDb } from "@/db";
import { bookstoreNews } from "@/db/schema";
import { eq } from "drizzle-orm";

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
});
