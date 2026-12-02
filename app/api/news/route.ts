import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { getAllBookstoreNews, getBookstoreNewsById } from "@/lib/db/queries";
import {
  createBookstoreNewsEntry,
  syncAllCurrentYearBookstores,
} from "@/lib/db/mutations";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    try {
      await syncAllCurrentYearBookstores();
    } catch {}
    const entries = await getAllBookstoreNews();
    return NextResponse.json(entries);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const isAuth = await getAdminSession();
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { entryType, bookstoreName, city, year, summary } = body;

    if (entryType !== "birth" && entryType !== "obituary") {
      return NextResponse.json(
        { error: "Entry type must be 'birth' or 'obituary'." },
        { status: 400 }
      );
    }

    if (!bookstoreName || typeof bookstoreName !== "string" || !bookstoreName.trim()) {
      return NextResponse.json(
        { error: "Bookstore name is required." },
        { status: 400 }
      );
    }

    if (!city || typeof city !== "string" || !city.trim()) {
      return NextResponse.json({ error: "City is required." }, { status: 400 });
    }

    if (!summary || typeof summary !== "string" || !summary.trim()) {
      return NextResponse.json({ error: "Summary is required." }, { status: 400 });
    }

    const parsedYear = Number(year) || new Date().getFullYear();

    const id = await createBookstoreNewsEntry({
      entryType,
      bookstoreName,
      city,
      stateProvince: body.stateProvince,
      country: body.country,
      year: parsedYear,
      eventDate: body.eventDate,
      yearsOperating: body.yearsOperating,
      headline: body.headline,
      summary,
      sourceName: body.sourceName,
      sourceUrl: body.sourceUrl,
      imageUrl: body.imageUrl,
      bookstoreId: body.bookstoreId,
    });

    const entry = await getBookstoreNewsById(id);
    try {
      revalidatePath("/news");
    } catch {}
    return NextResponse.json({ success: true, id, entry }, { status: 201 });
  } catch (err: any) {
    console.error("Create bookstore news error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create news entry" },
      { status: 500 }
    );
  }
}
