import React, { Suspense } from "react";
import { getAllBookstoreNews, getAllBookstores } from "@/lib/db/queries";
import { syncAllCurrentYearBookstores } from "@/lib/db/mutations";
import { getAdminSession } from "@/lib/auth";
import { BookstoreNewsClient } from "@/components/news/BookstoreNewsClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Bookstore News — Births & Obituaries | The Bookstore Bookmark Archive",
  description:
    "Chronicling independent bookstores that opened (Births) and closed (Obituaries) each year.",
};

export default async function BookstoreNewsPage() {
  // Automatically ensure any bookstore in the DB with current-year opening or closing year is synced
  try {
    await syncAllCurrentYearBookstores();
  } catch (err) {
    console.warn("Bookstore news auto-sync notice:", err);
  }

  const [entries, bookstores, isAdmin] = await Promise.all([
    getAllBookstoreNews(),
    getAllBookstores(),
    getAdminSession(),
  ]);

  const archiveBookstores = bookstores.map((b) => ({
    id: b.id,
    name: b.name,
    city: b.city,
    stateProvince: b.stateProvince,
  }));

  return (
    <Suspense
      fallback={
        <div className="min-h-screen riso-paper-flecks flex items-center justify-center">
          <p className="font-serif text-sm text-stone-500 animate-pulse">
            Loading Bookstore News...
          </p>
        </div>
      }
    >
      <BookstoreNewsClient
        initialEntries={entries}
        archiveBookstores={archiveBookstores}
        isAdmin={isAdmin}
      />
    </Suspense>
  );
}
