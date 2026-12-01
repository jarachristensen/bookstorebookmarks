import React from "react";
import { getAdminSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getBookmarksWithBookstores,
  getAllBookstores,
  getAllTradeProposals,
  getAllNonBookstoreBookmarks,
  getAllNonBookstoreTags,
  getAllContactMessages,
} from "@/lib/db/queries";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Plus,
  Download,
  LogOut,
  Sparkles,
  BookOpen,
  MapPin,
  ExternalLink,
  Edit,
  Trash2,
  Lock,
  Building2,
  ArrowLeftRight,
  Calendar,
} from "lucide-react";
import { AdminTableClient } from "./AdminTableClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const isAuth = await getAdminSession();
  if (!isAuth) {
    redirect("/admin/login");
  }

  const [bookmarks, bookstores, tradeProposals, otherBookmarks, otherBookmarkTags, contactMessages] = await Promise.all([
    getBookmarksWithBookstores(),
    getAllBookstores(),
    getAllTradeProposals(),
    getAllNonBookstoreBookmarks(),
    getAllNonBookstoreTags(),
    getAllContactMessages(),
  ]);

  const totalBookstores = bookstores.length;
  const totalClippings = bookmarks.reduce(
    (acc, b) => acc + (b.bookstore?.archivalMedia.length || 0),
    0
  );
  const pendingTrades = tradeProposals.filter((t) => t.status === "pending").length;

  const sortedBookmarks = [...bookmarks].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  });

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-16">
      {/* Header */}
      <header className="border-b border-[#E8E2D5] bg-white/90 backdrop-blur-md sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F43F7A] text-white flex items-center justify-center shadow-md">
                <Lock className="w-5 h-5 text-amber-200" />
              </div>
              <div>
                <h1 className="font-serif text-xl sm:text-2xl font-bold text-stone-900 flex items-center gap-2">
                  <span>Curator's Cabinet</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#F43F7A]/10 text-[#F43F7A] border border-[#F43F7A]/20 font-bold">
                    ADMIN CMS
                  </span>
                </h1>
                <p className="text-xs text-stone-500 font-serif italic hidden sm:block">
                  Catalog management, image scanner, and research dossier editor
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link href="/news" target="_blank">
                <Button variant="outline" size="sm" className="text-xs font-serif bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50">
                  Bookstore News ↗
                </Button>
              </Link>

              <Link href="/releases" target="_blank">
                <Button variant="outline" size="sm" className="text-xs font-serif bg-white border-blue-200 text-blue-700 hover:bg-blue-50">
                  Release Notes ↗
                </Button>
              </Link>

              <Link href="/otherbookmarks" target="_blank">
                <Button variant="outline" size="sm" className="text-xs font-serif bg-white border-purple-200 text-purple-700 hover:bg-purple-50">
                  Ephemera Bazaar ↗
                </Button>
              </Link>

              <Link href="/">
                <Button variant="outline" size="sm" className="text-xs font-serif bg-white border-[#E8E2D5]">
                  Public Exhibit ↗
                </Button>
              </Link>

              <form action="/api/auth/logout" method="POST">
                <button
                  type="submit"
                  className="p-2 rounded-lg text-stone-500 hover:text-[#F43F7A] hover:bg-stone-100 transition-colors cursor-pointer"
                  title="Log out of curator session"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {/* Stats Row & Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-stone-500 uppercase">Bookstore Bookmarks</p>
              <h3 className="font-serif text-3xl font-bold text-stone-900 mt-1">{bookmarks.length}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-stone-500 uppercase">Other Bookmarks</p>
              <h3 className="font-serif text-3xl font-bold text-stone-900 mt-1">{otherBookmarks.length}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 border border-purple-200 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-stone-500 uppercase">Historic Bookstores</p>
              <h3 className="font-serif text-3xl font-bold text-stone-900 mt-1">{totalBookstores}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-stone-500 uppercase">Trade Proposals</p>
              <div className="flex items-center gap-2 mt-1">
                <h3 className="font-serif text-3xl font-bold text-stone-900">{tradeProposals.length}</h3>
                {pendingTrades > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    {pendingTrades} new
                  </span>
                )}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] border border-[#2563EB]/20 flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-[#E8E2D5] shadow-xs">
          <div>
            <h2 className="font-serif text-lg font-bold text-stone-900">Archive Collection Index</h2>
            <p className="text-xs text-stone-500 font-serif italic">
              Manage your collection of bookmarks, other ephemera bookmarks, historic bookstore dossiers, and collector trade proposals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <a href="/api/export" download>
              <Button variant="outline" size="sm" className="text-xs font-serif flex items-center gap-1.5 bg-white border-[#E8E2D5]">
                <Download className="w-3.5 h-3.5" />
                <span>Export (JSON)</span>
              </Button>
            </a>

            <Link href="/releases">
              <Button variant="outline" size="sm" className="text-xs font-serif flex items-center gap-1.5 bg-white border-[#E8E2D5] text-stone-700 hover:text-[#2563EB]">
                <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Release Notes</span>
              </Button>
            </Link>

            <Link href="/admin/bookstores/new">
              <Button variant="outline" size="sm" className="text-xs font-serif flex items-center gap-1.5 bg-white border-[#E8E2D5]">
                <Building2 className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Add Bookstore</span>
              </Button>
            </Link>

            <Link href="/admin/new">
              <Button variant="oxblood" size="sm" className="text-xs font-serif flex items-center gap-1.5 bg-[#F43F7A] hover:bg-[#E11D48] text-white">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Bookmark</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Client Table Component */}
        <AdminTableClient
          initialBookmarks={sortedBookmarks}
          initialBookstores={bookstores}
          initialTradeProposals={tradeProposals}
          initialOtherBookmarks={otherBookmarks}
          initialOtherBookmarkTags={otherBookmarkTags}
          initialContactMessages={contactMessages}
        />
      </main>
    </div>
  );
}
