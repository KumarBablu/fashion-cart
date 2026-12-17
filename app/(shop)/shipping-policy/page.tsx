import Link from "next/link";

export const metadata = {
  title: "Shipping & Delivery Policy — Fashion Cart",
  description: "Learn about Fashion Cart's express doorstep shipping timelines, free delivery thresholds, courier logistics partners, real-time AWB tracking, and parcel insurance.",
};

export default function ShippingPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      {/* Header */}
      <div className="border-b border-fc-border pb-6 space-y-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-fc-badge-bg border border-fc-accent/40 text-xs font-bold uppercase tracking-wider text-fc-badge-fg">
          <span>🚚 Reliable Express Logistics</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-fc-text">
          Shipping &amp; Delivery Policy
        </h1>
        <p className="text-xs text-fc-text-dim">Last updated: August 2026 · Effective across India</p>
      </div>

      {/* Highlights Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-fc-border bg-fc-bg space-y-1">
          <p className="text-2xl font-black text-fc-text">₹0 FREE</p>
          <p className="text-xs font-bold text-fc-text">Orders Above ₹499</p>
          <p className="text-[11px] text-fc-text-dim">Nominal ₹99 flat fee on orders below ₹499</p>
        </div>
        <div className="p-5 rounded-2xl border border-fc-border bg-fc-bg space-y-1">
          <p className="text-2xl font-black text-fc-text">2 – 3 Days</p>
          <p className="text-xs font-bold text-fc-text">Metro Deliveries</p>
          <p className="text-[11px] text-fc-text-dim">Bengaluru, Mumbai, Delhi NCR, Hyderabad, Chennai</p>
        </div>
        <div className="p-5 rounded-2xl border border-fc-border bg-fc-bg space-y-1">
          <p className="text-2xl font-black text-fc-text">100%</p>
          <p className="text-xs font-bold text-fc-text">Transit Insured</p>
          <p className="text-[11px] text-fc-text-dim">Full coverage against transit loss or damage</p>
        </div>
      </div>

      {/* Main Content Sections */}
      <div className="space-y-8 text-xs sm:text-sm text-fc-text-muted leading-relaxed">
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            1. Order Processing &amp; Dispatch Timeline
          </h2>
          <p>
            All confirmed orders are processed, quality-inspected, and packed in tamper-evident protective luxury cartons at our central logistics hub within <strong>24 to 48 hours</strong> (excluding national holidays and Sundays).
          </p>
          <p>
            For personalized or bespoke made-to-order couture items (such as custom-stitched sarees or tailored blazers), an additional 2–3 crafting days may apply as communicated on the product page.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            2. Delivery Timelines by Region
          </h2>
          <div className="border border-fc-border rounded-xl overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-fc-bg-subtle text-fc-text font-bold">
                <tr>
                  <th className="p-3">Destination Region</th>
                  <th className="p-3">Estimated Transit Window</th>
                  <th className="p-3">Courier Partners</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fc-border">
                <tr>
                  <td className="p-3 font-semibold text-fc-text">Bihar &amp; Neighboring States</td>
                  <td className="p-3">1 to 2 Business Days (Express Hub)</td>
                  <td className="p-3 text-fc-text-dim">BlueDart / Delhivery Express</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-fc-text">Tier 1 Metros (Mumbai, Delhi, Chennai, Kolkata, Hyderabad, Pune)</td>
                  <td className="p-3">2 to 3 Business Days</td>
                  <td className="p-3 text-fc-text-dim">BlueDart Air / DTDC Priority</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-fc-text">Tier 2 &amp; Tier 3 Cities (Rest of India)</td>
                  <td className="p-3">4 to 6 Business Days</td>
                  <td className="p-3 text-fc-text-dim">Delhivery / XpressBees / India Post Speed Post</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-fc-text">Special Remote Zones (North-East, J&amp;K, Islands)</td>
                  <td className="p-3">6 to 8 Business Days</td>
                  <td className="p-3 text-fc-text-dim">India Post Air / BlueDart</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            3. Real-Time Tracking &amp; SMS/WhatsApp Notifications
          </h2>
          <p>
            As soon as your parcel is scanned by our logistics carrier, you will receive an automated notification containing your <strong>AWB Tracking Number</strong> and direct tracking URL via both email and WhatsApp.
          </p>
          <p>
            You can also track your shipment live at any time by visiting your <Link href="/account" className="text-fc-accent font-bold hover:underline">My Account Orders Dashboard</Link>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            4. Cash on Delivery (COD) Guidelines
          </h2>
          <p>
            Cash on Delivery is available across 99% of serviceable Indian pincodes. For seamless delivery, please ensure exact cash or your UPI app (GPay / PhonePe / Paytm) is ready when our courier delivery partner arrives at your doorstep.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            5. Tampered or Damaged Parcels
          </h2>
          <p>
            If you notice that the outer parcel bag is cut, torn, or tampered with at the time of delivery, please <strong>refuse delivery</strong> or record a quick unboxing video and notify our customer concierge immediately on WhatsApp at <a href="https://wa.me/919771039201" className="text-fc-accent font-bold hover:underline">+91 9771039201</a>. We will dispatch an instant replacement free of cost.
          </p>
        </section>
      </div>

      {/* Support Strip */}
      <div className="p-6 rounded-2xl border border-fc-border bg-fc-bg-subtle flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <p className="font-bold text-sm text-fc-text">Need assistance tracking an existing shipment?</p>
          <p className="text-xs text-fc-text-dim">Our logistics desk is active 7 days a week.</p>
        </div>
        <div className="flex gap-2.5">
          <Link
            href="/account"
            className="px-5 py-2.5 rounded-full text-xs font-bold uppercase bg-fc-primary text-white hover:bg-fc-primary-hover transition-colors"
          >
            Track Order →
          </Link>
          <Link
            href="/contact"
            className="px-5 py-2.5 rounded-full text-xs font-bold uppercase border border-fc-accent text-fc-text hover:bg-white transition-colors"
          >
            Contact Help Desk
          </Link>
        </div>
      </div>
    </div>
  );
}
