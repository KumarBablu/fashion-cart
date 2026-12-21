import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser, getCurrentAdmin } from "@/lib/auth/session";
import InvoiceDocument from "@/components/invoice/InvoiceDocument";
import ParcelShippingLabel from "@/components/invoice/ParcelShippingLabel";
import InvoiceViewTabs from "@/components/invoice/InvoiceViewTabs";

export const dynamic = "force-dynamic";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const admin = await getCurrentAdmin();

  // Find order in garments or jewellery DB
  const { getDb } = await import("@/lib/db");
  const orderInclude = {
    items: {
      include: {
        product: {
          select: {
            brand: true,
            fabric: true,
            material: true,
            specifications: true,
          },
        },
      },
    },
    user: { select: { name: true, email: true, phone: true } },
    payment: true,
    invoice: true,
  };

  let store: "garments" | "jewellery" = "garments";
  let order = await getDb("garments").order.findFirst({
    where: {
      OR: [
        { id },
        { orderNumber: id },
        { invoice: { invoiceNumber: id } },
      ],
    },
    include: orderInclude,
  });

  if (!order) {
    order = await getDb("jewellery").order.findFirst({
      where: {
        OR: [
          { id },
          { orderNumber: id },
          { invoice: { invoiceNumber: id } },
        ],
      },
      include: orderInclude,
    });
    if (order) store = "jewellery";
  }

  if (!order) notFound();

  // Check customer or admin authorization (email-aware across multi-store DBs)
  const isOwner = Boolean(
    user && (order.userId === user.id || order.user.email.toLowerCase() === user.email.toLowerCase())
  );
  if (!admin && (!user || (user.role !== "ADMIN" && !isOwner))) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center p-8 max-w-md rounded-2xl border bg-white shadow-md">
          <p className="text-4xl mb-2">🔒</p>
          <h1 className="text-lg font-bold text-slate-800">Authentication Required</h1>
          <p className="text-xs text-slate-500 mt-1">Please sign in to view this official order invoice.</p>
          <Link
            href={`/login?next=/invoices/${id}`}
            className="mt-4 inline-block px-5 py-2 rounded-full font-bold text-xs uppercase bg-[#1E232E] text-[#F2E3BF]"
          >
            Sign In Now →
          </Link>
        </div>
      </div>
    );
  }

  const business = await getDb(store).businessSettings.findFirst();
  const isUserAdmin = Boolean(admin || (user && user.role === "ADMIN"));
  const isJewellery = store === "jewellery";

  return (
    <div className={`min-h-screen py-8 px-4 sm:px-6 lg:px-8 ${isJewellery ? "bg-[#F4F5F8] theme-jewellery" : "bg-[#FAF8F5]"}`}>
      <div className="max-w-[920px] mx-auto space-y-6">
        {/* Navigation & Tab Switcher (Screen Only) */}
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link
            href={isUserAdmin ? `/admin/orders/${order.id}` : `/account/orders/${order.id}${isJewellery ? "?store=jewellery" : ""}`}
            className={`inline-flex items-center gap-1.5 text-xs font-bold hover:underline ${isJewellery ? "text-[#1E232E]" : "text-[#0C3B2E]"}`}
          >
            <span>←</span> Back to Order Details
          </Link>
        </div>

        {/* Invoice View (Tabs only for Admin) */}
        <InvoiceViewTabs
          order={order as any}
          business={business}
          isAdmin={isUserAdmin}
          store={store}
        />
      </div>
    </div>
  );
}
