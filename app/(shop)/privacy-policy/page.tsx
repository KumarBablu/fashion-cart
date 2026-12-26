export const metadata = {
  title: "Privacy Policy & Data Protection — JYOMERA",
  description: "Learn how JYOMERA collects, safeguards, and processes your personal information in compliance with Indian DPDP Act and international data standards.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      {/* Header */}
      <div className="border-b border-fc-border pb-6 space-y-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-fc-badge-bg border border-fc-accent/40 text-xs font-bold uppercase tracking-wider text-fc-badge-fg">
          <span>🔒 256-Bit SSL Encrypted &amp; Secure</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-fc-text">
          Privacy Policy &amp; Data Protection
        </h1>
        <p className="text-xs text-fc-text-dim">Last updated: December 2026 · Committed to zero data selling</p>
      </div>

      {/* Main Content */}
      <div className="space-y-8 text-xs sm:text-sm text-fc-text-muted leading-relaxed">
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            1. Our Commitment to Your Privacy
          </h2>
          <p>
            At JYOMERA (referred to as &quot;we&quot;, &quot;our&quot;, or &quot;us&quot;), protecting your personal privacy is fundamental to our boutique values. We collect only the information necessary to fulfill your orders, deliver personalized fashion recommendations, and ensure frictionless customer support.
          </p>
          <p className="font-semibold text-fc-text">
            We do NOT sell, rent, trade, or monetize your personal information to any third-party advertisers under any circumstances.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            2. Information We Collect
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-fc-border bg-fc-bg space-y-1.5">
              <p className="font-bold text-fc-text">Account &amp; Contact Data</p>
              <p className="text-fc-text-dim">Your name, email address, mobile phone number, delivery address, and account password (stored securely as one-way cryptographic bcrypt hashes).</p>
            </div>
            <div className="p-4 rounded-xl border border-fc-border bg-fc-bg space-y-1.5">
              <p className="font-bold text-fc-text">Transaction &amp; Order Data</p>
              <p className="text-fc-text-dim">Order item records, sizes chosen, delivery preferences, invoice numbers, and payment verification receipts (such as UPI UTR numbers or transaction IDs).</p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            3. Payment Security &amp; Zero Storage of Sensitive Card Details
          </h2>
          <p>
            All direct payments (UPI, QR Codes, Credit/Debit Cards, and NetBanking) are processed through RBI-authorized, PCI-DSS Level 1 compliant payment gateways via 256-bit SSL encrypted channels.
          </p>
          <p>
            <strong>Zero Card Data Storage:</strong> In strict adherence to Reserve Bank of India (RBI) card tokenization directives, JYOMERA does <strong>never</strong> store your credit/debit card numbers, CVV codes, UPI PINs, or internet banking passwords on our servers.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            4. Third-Party Service Providers &amp; Data Sharing
          </h2>
          <p>
            We share your necessary shipping and contact details strictly with verified partners essential for order fulfillment:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs">
            <li><strong>Payment Gateways:</strong> Razorpay (PCI-DSS compliant) for processing authorized online payments and automated refunds.</li>
            <li><strong>Logistics &amp; Courier Partners:</strong> Shiprocket and partner couriers (BlueDart, Delhivery, DTDC, India Post) for order dispatch, shipping labels, and authenticated webhook tracking updates.</li>
            <li><strong>Authentication &amp; Database Infrastructure:</strong> Google Sign-In (OAuth 2.0 optional customer sign-in), PostgreSQL databases hosted on Supabase, and encrypted Gmail SMTP / WhatsApp Business API notifications for OTPs, receipts, and tax invoices.</li>
            <li><strong>Optional Analytics (Opt-In Only):</strong> Meta Pixel on storefront browsing pages only when you explicitly grant analytics consent; it is completely disabled on login, registration, password reset, account, order, and checkout pages.</li>
          </ul>
          <p className="text-xs text-fc-text-dim">
            All third-party partners are bound by strict non-disclosure and data protection confidentiality agreements.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            5. How We Use Your Data
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs">
            <li><strong>Order Fulfillment:</strong> Processing payments, printing shipping labels, and dispatching packages to your address.</li>
            <li><strong>Transactional Updates:</strong> Sending automated email &amp; WhatsApp order confirmations, AWB tracking links, and GST tax invoices.</li>
            <li><strong>Security &amp; Fraud Prevention:</strong> Protecting customer accounts against unauthorized password resets or fraudulent chargebacks.</li>
            <li><strong>Customer Care:</strong> Answering inquiries submitted via our contact forms or WhatsApp concierge desk.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            6. Cookies, Analytics Consent &amp; Session Security
          </h2>
          <p>
            We use strictly necessary <code>HttpOnly</code>, <code>Secure</code>, <code>SameSite=Lax</code> session cookies with a 30-minute inactivity timeout to protect your account, shopping bag, and orders, plus two-factor email OTP verification for administrator sessions. Optional analytics tracking (Meta Pixel) runs only after explicit opt-in via our cookie banner and never executes on authentication, account, or checkout routes. You can revoke analytics consent at any time by clearing site storage or cookies in your browser settings.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            7. Your Data Rights &amp; Deletion Requests
          </h2>
          <p>
            Under the Indian Digital Personal Data Protection (DPDP) Act, 2023, you have the right to access, rectify, or request permanent deletion of your personal account data.
          </p>
          <p>
            To request data export or account closure, please email our Data Protection Officer at <a href="mailto:jyomera.support@gmail.com" className="text-fc-accent font-bold underline">jyomera.support@gmail.com</a>. Requests are fulfilled within 7 business days.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fc-text">
            8. Grievance Officer
          </h2>
          <p>
            In accordance with the Information Technology Act, 2000 and the Rules made thereunder:
          </p>
          <div className="p-4 rounded-xl border border-fc-border bg-fc-bg text-xs space-y-1">
            <p><strong>Designation:</strong> Grievance Redressal &amp; Data Privacy Officer</p>
            <p><strong>Entity Name:</strong> JYOMERA</p>
            <p><strong>Registered Address:</strong> Sonar Toli, City: Siwan, State: Bihar, PIN: 841226, India</p>
            <p><strong>Email:</strong> <a href="mailto:jyomera.support@gmail.com" className="text-fc-accent font-bold underline">jyomera.support@gmail.com</a></p>
            <p><strong>Direct Helpline:</strong> +91 97710 39201 (Mon – Sun, 10:00 AM – 9:00 PM IST)</p>
          </div>
        </section>
      </div>
    </div>
  );
}
