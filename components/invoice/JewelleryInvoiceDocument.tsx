"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  computeJewelleryInvoiceData,
  fmtNum,
  fmtWt,
  type InvoiceBusinessInput,
  type InvoiceOrderInput,
} from "@/lib/invoice/jewellery-calc";

export default function JewelleryInvoiceDocument({
  order,
  business,
}: {
  order: InvoiceOrderInput;
  business?: InvoiceBusinessInput;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const inv = computeJewelleryInvoiceData(order, business ?? null);

  const appBase =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://jyomera.vercel.app";
  const verificationUrl = `${appBase}/invoices/${order.id}`;

  useEffect(() => {
    QRCode.toDataURL(verificationUrl, {
      width: 160,
      margin: 1,
      color: { dark: "#1E232E", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch((err) => console.error("QR Code error:", err));
  }, [verificationUrl]);

  function handlePrint() {
    window.print();
  }

  return (
    <div className="bg-white text-[#1B1E26] font-sans antialiased max-w-[900px] mx-auto p-5 sm:p-8 rounded-2xl border border-[#D8DCE6] shadow-[0_20px_50px_-18px_rgba(27,30,38,0.16)] print:border-0 print:shadow-none print:p-2 print:max-w-none print:m-0">
      {/* Screen Action Bar (Hidden on Print) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-[#E0E3EB] print:hidden">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#1B1E26] font-display flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full metal-orb-gold inline-block" />
            Jewellery GST Tax Invoice
          </h1>
          <p className="text-xs text-[#7B8294] mt-0.5 font-mono">
            Bill {inv.invoiceNumber} · Order #{order.orderNumber}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 sm:px-5 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider bg-[#1E232E] text-[#F2E3BF] border border-[#C5A059]/45 hover:bg-[#2C3344] shadow-sm flex items-center gap-2 transition-all cursor-pointer"
          >
            <span>🖨️</span> Print / Save
          </button>
          <a
            href={`/api/invoices/${order.id}`}
            download={`JYOMERA-Jewellery-Invoice-${order.orderNumber}-${inv.invoiceNumber.replace(/\//g, "-")}.pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 sm:px-5 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-[#D4B46A] via-[#B89348] to-[#9E7B33] text-[#171921] border border-[#E6D4A2] hover:brightness-105 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span>📥</span> Download PDF
          </a>
        </div>
      </div>

      {/* Printable Structured Jewellery GST Tax Invoice */}
      <div id="jewellery-invoice-sheet" className="space-y-4 text-[12px] leading-snug">
        {/* 1. Top Brand Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-1">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-32 shrink-0">
              <Image
                src="/jyomera-logo-light.svg"
                alt="JYOMERA"
                fill
                sizes="128px"
                className="object-contain object-left"
              />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#1E232E] leading-none">
                {inv.businessName}
              </h2>
              <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#9A7732] mt-1">
                Fine &amp; Atelier Jewellery
              </p>
            </div>
          </div>

          <div className="sm:text-right text-[11px] text-[#4E5566] leading-relaxed">
            <p className="font-medium text-[#1B1E26]">{inv.businessAddress}</p>
            <p className="font-mono text-[11px]">
              {inv.businessPhone} · {inv.businessEmail}
            </p>
          </div>
        </div>

        {/* 2. Gold & Silver Accent Tax Registration Ribbon */}
        <div className="rounded-lg bg-gradient-to-r from-[#1E232E] via-[#2A303E] to-[#1E232E] border-y-2 border-[#C5A059] px-4 py-2 text-[10.5px] sm:text-[11px] text-[#F4F5F8] flex flex-wrap items-center justify-between gap-x-5 gap-y-1 font-medium">
          <span>
            <span className="text-[#D8C18B] font-semibold mr-1">GSTIN</span>
            <span className="font-mono tracking-wide">{inv.gstin || "Unregistered / Retail"}</span>
          </span>
          {inv.pan && (
            <span>
              <span className="text-[#D8C18B] font-semibold mr-1">PAN</span>
              <span className="font-mono tracking-wide">{inv.pan}</span>
            </span>
          )}
          {inv.bisReg && (
            <span>
              <span className="text-[#D8C18B] font-semibold mr-1">BIS Reg.</span>
              <span className="font-mono tracking-wide">{inv.bisReg}</span>
            </span>
          )}
          <span>
            <span className="text-[#D8C18B] font-semibold mr-1">State</span>
            {inv.sellerState} ({inv.sellerStateCode})
          </span>
        </div>

        {/* 3. TAX INVOICE Title Row + Small Verification QR */}
        <div className="flex items-center justify-between pt-1 pb-0.5">
          <p className="text-[15px] font-extrabold uppercase tracking-[0.2em] text-[#1E232E]">
            Tax Invoice
          </p>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7B8294]">
            Original for Recipient
          </span>
        </div>

        {/* 4. 2-Column Customer & Bill Metadata Box */}
        <div className="grid grid-cols-1 sm:grid-cols-12 border border-[#CFD4DF] rounded-md overflow-hidden bg-[#FCFCFD]">
          {/* Left: Customer Details */}
          <div className="sm:col-span-7 p-3.5 sm:border-r border-b sm:border-b-0 border-[#CFD4DF]">
            <dl className="grid grid-cols-[72px_1fr] gap-y-1 gap-x-3 text-[11.5px]">
              <dt className="text-[#6E7587] font-medium">Name</dt>
              <dd className="font-bold text-[#1B1E26]">{inv.customerName}</dd>

              <dt className="text-[#6E7587] font-medium">Mobile</dt>
              <dd className="font-mono text-[#1B1E26]">{inv.customerMobile}</dd>

              <dt className="text-[#6E7587] font-medium">Address</dt>
              <dd className="text-[#353B4A]">{inv.customerAddress}</dd>

              <dt className="text-[#6E7587] font-medium">State</dt>
              <dd className="text-[#1B1E26]">
                {inv.customerState} ({inv.customerStateCode})
              </dd>
            </dl>
          </div>

          {/* Right: Bill Details */}
          <div className="sm:col-span-5 p-3.5">
            <dl className="grid grid-cols-[70px_1fr] gap-y-1 gap-x-3 text-[11.5px]">
              <dt className="text-[#6E7587] font-medium">Bill no.</dt>
              <dd className="font-mono font-bold text-[#1B1E26]">{inv.invoiceNumber}</dd>

              <dt className="text-[#6E7587] font-medium">Date</dt>
              <dd className="text-[#1B1E26]">{inv.invoiceDateFormatted}</dd>

              <dt className="text-[#6E7587] font-medium">Order no.</dt>
              <dd className="font-mono text-[#353B4A]">{order.orderNumber}</dd>

              <dt className="text-[#6E7587] font-medium">GST</dt>
              <dd className="font-semibold text-[#1B1E26]">{inv.gstLabel}</dd>
            </dl>
          </div>
        </div>

        {/* 5. Structured Jewellery Item Table */}
        <div className="overflow-x-auto border border-[#BFC5D2] rounded-md">
          <table className="w-full border-collapse text-[11px] min-w-[700px]">
            <thead>
              <tr className="bg-gradient-to-r from-[#F4F5F8] via-[#FAF6EC] to-[#F4F5F8] text-[#1E232E] border-b border-[#BFC5D2]">
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-center font-bold w-8">Sr</th>
                <th className="py-2 px-2.5 border-r border-[#CFD4DF] text-left font-bold min-w-[165px]">Item</th>
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-center font-bold w-14">HSN</th>
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-center font-bold w-20">Purity / Finish</th>
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-right font-bold w-20">Gross wt (gm)</th>
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-right font-bold w-20">Stone wt (gm)</th>
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-right font-bold w-20">Net wt (gm)</th>
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-right font-bold w-22">Rate</th>
                <th className="py-2 px-2 border-r border-[#CFD4DF] text-right font-bold w-24">Making</th>
                <th className="py-2 px-2.5 text-right font-bold w-24">Total</th>
              </tr>
            </thead>
            <tbody>
              {inv.lines.map((line) => (
                <tr key={line.id} className="border-b border-[#D8DCE6] align-top">
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-center font-mono text-[#4E5566]">
                    {line.sr}
                  </td>
                  <td className="py-2.5 px-2.5 border-r border-[#D8DCE6]">
                    <p className="font-semibold text-[#1B1E26] leading-snug">{line.name}</p>
                    <p className="text-[10px] text-[#6E7587] font-mono mt-0.5">
                      SKU: {line.sku}
                      {line.huid ? ` · HUID ${line.huid}` : ""}
                    </p>
                    <p className="text-[10px] text-[#7B8294]">
                      {line.variantLabel} · Qty: {line.quantity}
                    </p>
                  </td>
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-center font-mono text-[#353B4A]">
                    {line.hsn}
                  </td>
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-center">
                    <span className="font-bold text-[#1B1E26] block">{line.purityPrimary}</span>
                    {line.puritySecondary && (
                      <span className="text-[9.5px] text-[#7B8294] block leading-tight">
                        {line.puritySecondary}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-right font-mono text-[#1B1E26]">
                    {line.grossWtGm !== null ? fmtWt(line.grossWtGm) : "—"}
                  </td>
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-right font-mono text-[#4E5566]">
                    {line.stoneWtGm !== null ? fmtWt(line.stoneWtGm) : "—"}
                  </td>
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-right font-mono font-semibold text-[#1B1E26]">
                    {line.netWtGm !== null ? fmtWt(line.netWtGm) : "—"}
                  </td>
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-right font-mono text-[#1B1E26]">
                    <span className="block">{line.rateLabel}</span>
                    {line.rateSub && (
                      <span className="text-[9.5px] text-[#7B8294] block">{line.rateSub}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 border-r border-[#D8DCE6] text-right font-mono text-[#1B1E26]">
                    <span className="block text-[9.5px] text-[#7B8294]">{line.makingLabel}</span>
                    <span className="block font-medium">{fmtNum(line.makingAmount)}</span>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-semibold text-[#1B1E26]">
                    {fmtNum(line.lineTotal)}
                  </td>
                </tr>
              ))}

              {/* Group Subtotal Row */}
              <tr className="border-b border-[#BFC5D2] bg-[#F7F8FB] font-semibold text-[#353B4A]">
                <td colSpan={4} className="py-1.5 px-2.5 border-r border-[#D8DCE6]">
                  {inv.groupLabel} · {inv.totalPieces} {inv.totalPieces === 1 ? "pc" : "pcs"}
                </td>
                <td className="py-1.5 px-2 border-r border-[#D8DCE6] text-right font-mono">
                  {inv.hasAnyWeight ? fmtWt(inv.totalGrossWt) : "—"}
                </td>
                <td className="py-1.5 px-2 border-r border-[#D8DCE6] text-right font-mono">
                  {inv.hasAnyWeight ? fmtWt(inv.totalStoneWt) : "—"}
                </td>
                <td className="py-1.5 px-2 border-r border-[#D8DCE6] text-right font-mono">
                  {inv.hasAnyWeight ? fmtWt(inv.totalNetWt) : "—"}
                </td>
                <td className="py-1.5 px-2 border-r border-[#D8DCE6]" />
                <td className="py-1.5 px-2 border-r border-[#D8DCE6]" />
                <td className="py-1.5 px-2.5" />
              </tr>

              {/* Total Row */}
              <tr className="bg-[#FAF7F0] font-bold text-[#1B1E26]">
                <td colSpan={8} className="py-2 px-2.5 border-r border-[#D8DCE6]">
                  Total · {inv.totalPieces} {inv.totalPieces === 1 ? "pc" : "pcs"}
                </td>
                <td className="py-2 px-2 border-r border-[#D8DCE6] text-right font-mono">
                  {fmtNum(inv.makingTotal)}
                </td>
                <td className="py-2 px-2.5 text-right font-mono">
                  {fmtNum(inv.metalValueTotal + inv.makingTotal + inv.stoneTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 6. 3-Column Payments / Value Breakup / GST Summary */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2 items-start">
          {/* Left: Payments & Amount in Words */}
          <div className="md:col-span-5 space-y-2.5">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#6E7587] border-b border-[#E0E3EB] pb-1">
              Payments
            </p>
            <div className="space-y-1 text-[11.5px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#353B4A]">
                  {inv.paymentMethodLabel} · {inv.paymentDateLabel}
                </span>
                <span className="font-mono font-semibold text-[#1B1E26]">
                  {fmtNum(inv.paidAmount)}
                </span>
              </div>
              {order.payment?.utrNumber && (
                <p className="text-[10px] font-mono text-[#7B8294]">
                  Ref / UTR: {order.payment.utrNumber}
                </p>
              )}
              <div className="flex justify-between gap-2 font-bold text-[#1B1E26] pt-0.5">
                <span>Balance due</span>
                <span className={`font-mono ${inv.balanceDue > 0 ? "text-[#9F1239]" : "text-[#1E232E]"}`}>
                  {fmtNum(inv.balanceDue)}
                </span>
              </div>
            </div>

            <p className="italic text-[11.5px] text-[#353B4A] pt-1 leading-snug">
              {inv.amountInWords}
            </p>
          </div>

          {/* Middle: Piece / Metal, Stone & Making Charges */}
          <div className="md:col-span-3 space-y-1 text-[11.5px] md:pt-5">
            <div className="flex justify-between gap-2">
              <span className="text-[#4E5566]">Item / Metal value</span>
              <span className="font-mono text-[#1B1E26]">{fmtNum(inv.metalValueTotal)}</span>
            </div>
            {inv.stoneTotal > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-[#4E5566]">Stone charges</span>
                <span className="font-mono text-[#1B1E26]">{fmtNum(inv.stoneTotal)}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[#4E5566]">Making charges</span>
              <span className="font-mono text-[#1B1E26]">{fmtNum(inv.makingTotal)}</span>
            </div>
            {inv.discount > 0 && (
              <div className="flex justify-between gap-2 text-[#8F2D43]">
                <span>Discount ({order.couponCode || "Offer"})</span>
                <span className="font-mono">−{fmtNum(inv.discount)}</span>
              </div>
            )}
            {inv.deliveryExGst > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-[#4E5566]">Delivery (ex-GST)</span>
                <span className="font-mono text-[#1B1E26]">{fmtNum(inv.deliveryExGst)}</span>
              </div>
            )}
          </div>

          {/* Right: Tax Summary & Grand Total */}
          <div className="md:col-span-4 space-y-1 text-[11.5px] border-t-2 border-[#1E232E] pt-2">
            <div className="flex justify-between gap-2 font-semibold text-[#1B1E26]">
              <span>Taxable value</span>
              <span className="font-mono">{fmtNum(inv.taxableValue)}</span>
            </div>
            {inv.isIntraState ? (
              <>
                <div className="flex justify-between gap-2 text-[#4E5566]">
                  <span>CGST {inv.cgstRate}%</span>
                  <span className="font-mono">{fmtNum(inv.cgstAmount)}</span>
                </div>
                <div className="flex justify-between gap-2 text-[#4E5566]">
                  <span>SGST {inv.sgstRate}%</span>
                  <span className="font-mono">{fmtNum(inv.sgstAmount)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between gap-2 text-[#4E5566]">
                <span>IGST {inv.igstRate}%</span>
                <span className="font-mono">{fmtNum(inv.igstAmount)}</span>
              </div>
            )}
            <div className="flex justify-between gap-2 text-[#4E5566]">
              <span>Round off</span>
              <span className="font-mono">
                {inv.roundOff >= 0 ? fmtNum(inv.roundOff) : `-${fmtNum(Math.abs(inv.roundOff))}`}
              </span>
            </div>

            <div className="flex justify-between items-baseline gap-2 pt-2 mt-1 border-t border-[#CFD4DF]">
              <span className="text-[14px] font-extrabold text-[#1E232E]">Total</span>
              <span className="font-mono text-[18px] font-black text-[#1E232E]">
                ₹{inv.grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        {/* 7. Bottom Signatory & QR Verification Footer */}
        <div className="pt-8 mt-6 space-y-6">
          <div className="flex items-end justify-between gap-6">
            {/* Compact Digital Verification QR */}
            <div className="flex items-center gap-2.5">
              {qrDataUrl && (
                <div className="relative h-14 w-14 rounded border border-[#D8DCE6] p-0.5 bg-white shrink-0">
                  <Image
                    src={qrDataUrl}
                    alt="Digital Invoice Verification QR"
                    fill
                    sizes="56px"
                    className="object-contain"
                  />
                </div>
              )}
              <div className="text-[9.5px] text-[#7B8294] max-w-[200px] leading-snug">
                <p className="font-bold text-[#1E232E] uppercase tracking-wider">Verified Digital Copy</p>
                <p>Scan QR to authenticate this invoice online. Reverse charge: No.</p>
              </div>
            </div>

            <p className="text-[11.5px] font-bold text-[#1E232E] text-right">
              For {inv.businessName}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-12 pt-6">
            <div className="border-t-2 border-[#B0B6C4] pt-1.5 text-[11px] text-[#4E5566]">
              Customer signature
            </div>
            <div className="border-t-2 border-[#C5A059] pt-1.5 text-[11px] text-[#4E5566] text-right">
              Authorised signatory
            </div>
          </div>

          <p className="text-center text-[10px] text-[#8E95A5] pt-2">
            Computer-generated GST Tax Invoice · {inv.businessName}
          </p>
        </div>
      </div>
    </div>
  );
}
