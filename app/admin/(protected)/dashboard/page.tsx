import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { getCombinedFinanceDashboard } from "@/lib/finance/analytics";
import ProfitAnalyticsDashboard from "@/components/admin/ProfitAnalyticsDashboard";

export const dynamic = "force-dynamic";

const LOW_STOCK_THRESHOLD = 5;

type SearchParams = { store?: string };

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const cookieStore = await cookies();
  const cookieStoreVal = cookieStore.get("fc_admin_store")?.value;

  const store =
    sp.store === "jewellery" || (!sp.store && cookieStoreVal === "jewellery")
      ? "jewellery"
      : "garments";
  const db = getDb(store);

  const [
    combinedDashboard,
    allActiveOrdersForTrend,
    customersCount,
    pendingPayments,
    lowStockCount,
    recentOrders,
  ] = await Promise.all([
    getCombinedFinanceDashboard(30),
    db.order.findMany({
      where: {
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        status: { notIn: ["CANCELLED", "REFUNDED", "REFUND_PENDING"] },
      },
      select: { total: true, createdAt: true },
    }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.payment.count({ where: { status: "UNDER_REVIEW" } }),
    db.productVariant.count({ where: { isActive: true, stockQuantity: { lte: LOW_STOCK_THRESHOLD } } }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const trendData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const dayRev = allActiveOrdersForTrend
      .filter((o) => new Date(o.createdAt) >= dayStart && new Date(o.createdAt) < dayEnd)
      .reduce((sum, o) => sum + Number(o.total), 0);

    return { label: days[d.getDay()], date: d.getDate(), value: dayRev };
  });

  return (
    <ProfitAnalyticsDashboard
      initialData={combinedDashboard}
      activeAdminStore={store}
      operations={{
        pendingPayments,
        lowStockCount,
        customersCount,
        trendData,
        recentOrders: recentOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.user.name || o.user.email,
          createdAt: o.createdAt.toISOString(),
          total: Number(o.total),
          status: o.status,
        })),
      }}
    />
  );
}
