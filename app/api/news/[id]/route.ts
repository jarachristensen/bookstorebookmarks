import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { getBookstoreNewsById } from "@/lib/db/queries";
import {
  updateBookstoreNewsEntry,
  deleteBookstoreNewsEntry,
} from "@/lib/db/mutations";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const isAuth = await getAdminSession();
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const ok = await updateBookstoreNewsEntry(params.id, body);
    if (!ok) {
      return NextResponse.json({ error: "News entry not found" }, { status: 404 });
    }
    const entry = await getBookstoreNewsById(params.id);
    try {
      revalidatePath("/news");
    } catch {}
    return NextResponse.json({ success: true, entry });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const isAuth = await getAdminSession();
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await deleteBookstoreNewsEntry(params.id);
    try {
      revalidatePath("/news");
    } catch {}
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
