import Link from "next/link";

export const metadata = {
  title: "Terms & Conditions — Fashion Cart",
  description: "Review Fashion Cart's terms of service, purchasing agreements, GST billing regulations, intellectual property protections, and Siwan, Bihar legal jurisdiction.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      {/* Header */}
      <div className="border-b border-fc-border pb-6 space-y-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-fc-badge-bg border border-fc-accent/40 text-xs font-bold uppercase tracking-wider text-fc-badge-fg">
          <span>⚖️ Standard Terms of Service</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-fc-text">
          Terms &amp; Conditions
        </h1>
        <p className="text-xs text-fc-text-dim">Last updated: August 2026 · Governing all purchases and catalog browsing</p>
      </div>

      {/* Main Content */}
      <div className="space-y-8 text-xs sm:text-sm text-fc-text-muted leading-relaxed">
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            1. Acceptance of Terms
          </h2>
          <p>
            By accessing, browsing, or making a purchase on the Fashion Cart website (accessible at <Link href="/" className="text-fc-accent underline">fashioncart.shop</Link>), you agree to be bound by these Terms and Conditions, our <Link href="/privacy-policy" className="text-fc-accent underline">Privacy Policy</Link>, and our <Link href="/return-policy" className="text-fc-accent underline">Return Policy</Link>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            2. Product Information &amp; Color Accuracy
          </h2>
          <p>
            We strive to display garment colors, textures, and embroidery details with highest photographic fidelity. However, as photographic lighting and individual smartphone/monitor screen calibrations vary slightly, minor nuances in fabric hue do not constitute a defect.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            3. Pricing, GST &amp; Tax Invoices
          </h2>
          <p>
            All product prices listed on Fashion Cart are inclusive of applicable Goods and Services Tax (GST) under Indian tax laws unless stated otherwise. Every completed purchase generates an authentic computer-generated GST tax invoice downloadable directly from your order dashboard.
          </p>
          <p>
            We reserve the right to correct pricing typographical errors before an order is dispatched. In the rare event of an obvious pricing error, we will notify you and offer the option to confirm at the correct price or cancel for a 100% full refund.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            4. Order Placement, Payment Methods &amp; Verification
          </h2>
          <p>
            We support multiple secure payment methods for your convenience:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs">
            <li><strong>Instant Online Payments:</strong> Processed through RBI-authorized, 256-bit SSL encrypted payment gateways supporting UPI (Google Pay, PhonePe, Paytm, CRED), Credit/Debit Cards, NetBanking, and Wallets.</li>
            <li><strong>Manual UPI QR Scan:</strong> Direct merchant UPI transfers verified via transaction UTR numbers or payment screenshots.</li>
            <li><strong>Cash on Delivery (COD):</strong> Available across serviceable pincodes in India. Payment must be handed over in full to the courier personnel before opening parcel packaging.</li>
          </ul>
          <p className="text-xs text-fc-text-dim">
            We reserve the right to decline or cancel any order if fraudulent activity, unpaid status, or incorrect contact details are detected.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            5. User Accounts &amp; Security
          </h2>
          <p>
            You are responsible for maintaining the confidentiality of your account credentials and password. You agree to notify us immediately of any unauthorized access to your account. Users must be at least 18 years of age or access the website under the supervision of a parent or legal guardian.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            6. Intellectual Property Rights
          </h2>
          <p>
            All branding, logos, trademarks, high-resolution garment &amp; jewelry imagery, lookbook photographs, software, and design system elements on this website are the exclusive intellectual property of Fashion Cart. Unauthorized commercial reproduction, web scraping, framing, or unauthorized redistribution is strictly prohibited and subject to legal action under Indian copyright laws.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            7. Limitation of Liability
          </h2>
          <p>
            To the maximum extent permitted by applicable Indian law, Fashion Cart shall not be liable for any indirect, incidental, or consequential damages resulting from the use or inability to use this website, courier transit delays beyond reasonable control (force majeure), or natural calamities. In any event, our total aggregate liability shall not exceed the amount actually paid by you for the specific product in dispute.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            8. Governing Law &amp; Dispute Resolution
          </h2>
          <p>
            These Terms of Service and any separate agreements shall be governed by and construed in accordance with the laws of the Republic of India. Any disputes arising out of or in connection with orders or website usage shall be subject to the exclusive jurisdiction of the competent courts situated in <strong>Siwan, Bihar, India</strong>.
          </p>
        </section>
      </div>

      {/* Support Box */}
      <div className="p-6 rounded-2xl border border-fc-border bg-fc-bg-subtle flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <p className="font-bold text-sm text-fc-text">Have legal, regulatory, or merchant compliance questions?</p>
          <p className="text-xs text-fc-text-dim">Contact our legal compliance team at Fashioncart.support@gmail.com</p>
        </div>
        <Link
          href="/contact"
          className="px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider bg-fc-primary text-white hover:bg-fc-primary-hover transition-colors shrink-0"
        >
          Contact Legal Desk →
        </Link>
      </div>
    </div>
  );
}
