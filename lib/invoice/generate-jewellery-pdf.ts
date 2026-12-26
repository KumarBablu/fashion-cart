import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import {
  computeJewelleryInvoiceData,
  fmtNum,
  fmtWt,
  type InvoiceBusinessInput,
  type InvoiceOrderInput,
} from "./jewellery-calc";
import { generateQrPngBuffer } from "./qr";

// StandardFonts Helvetica cannot render Unicode '₹' glyph, so use "Rs." safely in PDFs.
function pdfMoney(n: number): string {
  return `Rs. ${fmtNum(n)}`;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = (text || "").replace(/\s+/g, " ").trim().split(" ");
  if (!words.length || !words[0]) return [];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRight(page: PDFPage, text: string, rightX: number, y: number, font: PDFFont, size: number, color: any) {
  const w = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: rightX - w, y, size, font, color });
}

function drawCenter(page: PDFPage, text: string, centerX: number, y: number, font: PDFFont, size: number, color: any) {
  const w = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: centerX - w / 2, y, size, font, color });
}

/**
 * Generates an A4 Jewellery GST Tax Invoice PDF matching the structured layout
 * (Gold & Silver mixed theme, HSN 7117/7113, weights, making, CGST/SGST/IGST,
 * payments, balance due, Indian amount-in-words, QR verification, signatory lines).
 */
export async function generateJewelleryInvoicePdf(
  order: InvoiceOrderInput,
  business: InvoiceBusinessInput,
  invoiceNumber: string
): Promise<Buffer> {
  const inv = computeJewelleryInvoiceData(
    { ...order, invoice: { invoiceNumber, createdAt: order.invoice?.createdAt || order.createdAt } },
    business
  );

  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();
  const margin = 32;
  const contentWidth = width - margin * 2; // 531.28

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Gold & Silver Mixed Luxury Palette
  const obsidian = rgb(30 / 255, 35 / 255, 46 / 255); // #1E232E
  const gold = rgb(184 / 255, 147 / 255, 72 / 255); // #B89348
  const goldLight = rgb(224 / 255, 200 / 255, 140 / 255);
  const goldTint = rgb(250 / 255, 246 / 255, 236 / 255); // #FAF6EC
  const silverTint = rgb(244 / 255, 245 / 255, 248 / 255); // #F4F5F8
  const borderDark = rgb(182 / 255, 189 / 255, 204 / 255);
  const borderLight = rgb(214 / 255, 218 / 255, 228 / 255);
  const textDark = rgb(27 / 255, 30 / 255, 38 / 255);
  const textMuted = rgb(95 / 255, 102 / 255, 118 / 255);
  const danger = rgb(143 / 255, 45 / 255, 67 / 255);

  // 1. Top Brand Header
  let y = height - 42;
  page.drawText(inv.businessName, {
    x: margin,
    y: y - 4,
    size: 20,
    font: fontBold,
    color: obsidian,
  });
  page.drawText("FINE & ATELIER JEWELLERY", {
    x: margin,
    y: y - 16,
    size: 7,
    font: fontBold,
    color: gold,
  });

  const addrLines = wrapText(inv.businessAddress, fontRegular, 8, 225);
  addrLines.slice(0, 2).forEach((line, i) => {
    drawRight(page, line, width - margin, y - i * 10, fontRegular, 8, textDark);
  });
  drawRight(
    page,
    `${inv.businessPhone} | ${inv.businessEmail}`,
    width - margin,
    y - Math.max(1, addrLines.slice(0, 2).length) * 10 - 1,
    fontRegular,
    7.5,
    textMuted
  );

  // 2. Tax Registration Ribbon (Obsidian + Gold Border)
  y -= 44;
  const ribbonH = 22;
  page.drawRectangle({
    x: margin,
    y: y - ribbonH,
    width: contentWidth,
    height: ribbonH,
    color: obsidian,
  });
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1.5, color: gold });
  page.drawLine({ start: { x: margin, y: y - ribbonH }, end: { x: width - margin, y: y - ribbonH }, thickness: 1.5, color: gold });

  const regParts = [
    `GSTIN: ${inv.gstin || "Retail"}`,
    inv.pan ? `PAN: ${inv.pan}` : null,
    inv.bisReg ? `BIS Reg: ${inv.bisReg}` : null,
    `State: ${inv.sellerState} (${inv.sellerStateCode})`,
  ].filter(Boolean) as string[];

  const slotW = contentWidth / regParts.length;
  regParts.forEach((part, idx) => {
    const px = margin + idx * slotW + 8;
    page.drawText(part, { x: px, y: y - 14.5, size: 7.5, font: fontBold, color: rgb(244 / 255, 245 / 255, 248 / 255) });
  });

  // 3. Title Strip
  y -= ribbonH + 18;
  page.drawText("TAX INVOICE", { x: margin, y, size: 12, font: fontBold, color: obsidian });
  drawRight(page, "ORIGINAL FOR RECIPIENT", width - margin, y + 1, fontBold, 7, textMuted);

  // 4. 2-Column Customer & Bill Metadata Box
  y -= 10;
  const metaH = 66;
  const midX = margin + 305;
  page.drawRectangle({
    x: margin,
    y: y - metaH,
    width: contentWidth,
    height: metaH,
    color: rgb(252 / 255, 252 / 255, 253 / 255),
    borderColor: borderDark,
    borderWidth: 0.8,
  });
  page.drawLine({ start: { x: midX, y }, end: { x: midX, y: y - metaH }, thickness: 0.8, color: borderDark });

  const leftRows: [string, string, boolean][] = [
    ["Name", inv.customerName, true],
    ["Mobile", inv.customerMobile, false],
    ["Address", inv.customerAddress.slice(0, 56), false],
    ["State", `${inv.customerState} (${inv.customerStateCode})`, false],
  ];
  leftRows.forEach(([label, val], i) => {
    const ry = y - 14 - i * 13.5;
    page.drawText(label, { x: margin + 10, y: ry, size: 7.5, font: fontRegular, color: textMuted });
    page.drawText(val, { x: margin + 62, y: ry, size: 7.5, font: label === "Name" ? fontBold : fontRegular, color: textDark });
  });

  const rightRows: [string, string, boolean][] = [
    ["Bill no.", inv.invoiceNumber, true],
    ["Date", inv.invoiceDateFormatted, false],
    ["Order no.", order.orderNumber, false],
    ["GST", inv.gstLabel, true],
  ];
  rightRows.forEach(([label, val], i) => {
    const ry = y - 14 - i * 13.5;
    page.drawText(label, { x: midX + 10, y: ry, size: 7.5, font: fontRegular, color: textMuted });
    page.drawText(val, { x: midX + 60, y: ry, size: 7.5, font: val === inv.invoiceNumber || label === "GST" ? fontBold : fontRegular, color: textDark });
  });

  // 5. 10-Column Structured Jewellery Table
  y -= metaH + 14;
  // Total = 531.28
  const cols = [
    { key: "sr", label: "Sr", w: 20, align: "center" as const },
    { key: "item", label: "Item", w: 127.28, align: "left" as const },
    { key: "hsn", label: "HSN", w: 34, align: "center" as const },
    { key: "purity", label: "Purity/Finish", w: 56, align: "center" as const },
    { key: "gross", label: "Gross(g)", w: 45, align: "right" as const },
    { key: "stone", label: "Stone(g)", w: 45, align: "right" as const },
    { key: "net", label: "Net(g)", w: 44, align: "right" as const },
    { key: "rate", label: "Rate", w: 52, align: "right" as const },
    { key: "making", label: "Making", w: 52, align: "right" as const },
    { key: "total", label: "Total", w: 56, align: "right" as const },
  ];

  const colX: number[] = [];
  let cx = margin;
  for (const c of cols) {
    colX.push(cx);
    cx += c.w;
  }

  const drawTableHeader = (topY: number) => {
    const hh = 22;
    page.drawRectangle({
      x: margin,
      y: topY - hh,
      width: contentWidth,
      height: hh,
      color: silverTint,
      borderColor: borderDark,
      borderWidth: 0.8,
    });
    cols.forEach((c, i) => {
      if (i > 0) {
        page.drawLine({ start: { x: colX[i], y: topY }, end: { x: colX[i], y: topY - hh }, thickness: 0.6, color: borderLight });
      }
      const ty = topY - 13.5;
      if (c.align === "center") drawCenter(page, c.label, colX[i] + c.w / 2, ty, fontBold, 6.6, obsidian);
      else if (c.align === "right") drawRight(page, c.label, colX[i] + c.w - 4, ty, fontBold, 6.6, obsidian);
      else page.drawText(c.label, { x: colX[i] + 4, y: ty, size: 6.6, font: fontBold, color: obsidian });
    });
    return topY - hh;
  };

  y = drawTableHeader(y);

  for (const line of inv.lines) {
    const nameLines = wrapText(line.name, fontBold, 7, cols[1].w - 8).slice(0, 2);
    const rowH = Math.max(30, nameLines.length * 9 + 18);

    if (y - rowH < 180) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = height - 42;
      y = drawTableHeader(y);
    }

    page.drawRectangle({
      x: margin,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      borderColor: borderDark,
      borderWidth: 0.6,
    });

    cols.forEach((c, i) => {
      if (i > 0) {
        page.drawLine({ start: { x: colX[i], y }, end: { x: colX[i], y: y - rowH }, thickness: 0.5, color: borderLight });
      }
    });

    const topTextY = y - 11;
    drawCenter(page, String(line.sr), colX[0] + cols[0].w / 2, topTextY, fontRegular, 7, textMuted);

    nameLines.forEach((nl, li) => {
      page.drawText(nl, { x: colX[1] + 4, y: topTextY - li * 8.5, size: 6.8, font: fontBold, color: textDark });
    });
    const skuText = `SKU: ${line.sku}${line.huid ? ` | HUID ${line.huid}` : ""}`.slice(0, 28);
    page.drawText(skuText, { x: colX[1] + 4, y: topTextY - nameLines.length * 8.5 - 1, size: 5.8, font: fontRegular, color: textMuted });

    drawCenter(page, line.hsn, colX[2] + cols[2].w / 2, topTextY, fontRegular, 6.8, textDark);
    drawCenter(page, line.purityPrimary.slice(0, 11), colX[3] + cols[3].w / 2, topTextY, fontBold, 6.5, textDark);
    if (line.puritySecondary) {
      drawCenter(page, line.puritySecondary.slice(0, 12), colX[3] + cols[3].w / 2, topTextY - 8.5, fontRegular, 5.7, textMuted);
    }

    drawRight(page, line.grossWtGm !== null ? fmtWt(line.grossWtGm) : "-", colX[4] + cols[4].w - 4, topTextY, fontRegular, 6.8, textDark);
    drawRight(page, line.stoneWtGm !== null ? fmtWt(line.stoneWtGm) : "-", colX[5] + cols[5].w - 4, topTextY, fontRegular, 6.8, textMuted);
    drawRight(page, line.netWtGm !== null ? fmtWt(line.netWtGm) : "-", colX[6] + cols[6].w - 4, topTextY, fontBold, 6.8, textDark);

    drawRight(page, line.rateLabel, colX[7] + cols[7].w - 4, topTextY, fontRegular, 6.7, textDark);
    if (line.rateSub) {
      drawRight(page, line.rateSub, colX[7] + cols[7].w - 4, topTextY - 8, fontRegular, 5.6, textMuted);
    }

    drawRight(page, line.makingLabel.slice(0, 13), colX[8] + cols[8].w - 4, topTextY, fontRegular, 5.6, textMuted);
    drawRight(page, fmtNum(line.makingAmount), colX[8] + cols[8].w - 4, topTextY - 8.5, fontRegular, 6.7, textDark);

    drawRight(page, fmtNum(line.lineTotal), colX[9] + cols[9].w - 4, topTextY, fontBold, 6.9, textDark);

    y -= rowH;
  }

  // Group Subtotal Row
  const subH = 17;
  page.drawRectangle({ x: margin, y: y - subH, width: contentWidth, height: subH, color: silverTint, borderColor: borderDark, borderWidth: 0.7 });
  page.drawText(`${inv.groupLabel} | ${inv.totalPieces} ${inv.totalPieces === 1 ? "pc" : "pcs"}`, { x: colX[0] + 6, y: y - 11.5, size: 7, font: fontBold, color: textDark });
  drawRight(page, inv.hasAnyWeight ? fmtWt(inv.totalGrossWt) : "-", colX[4] + cols[4].w - 4, y - 11.5, fontBold, 6.8, textDark);
  drawRight(page, inv.hasAnyWeight ? fmtWt(inv.totalStoneWt) : "-", colX[5] + cols[5].w - 4, y - 11.5, fontBold, 6.8, textDark);
  drawRight(page, inv.hasAnyWeight ? fmtWt(inv.totalNetWt) : "-", colX[6] + cols[6].w - 4, y - 11.5, fontBold, 6.8, textDark);
  y -= subH;

  // Grand Item Total Row
  const totH = 19;
  page.drawRectangle({ x: margin, y: y - totH, width: contentWidth, height: totH, color: goldTint, borderColor: borderDark, borderWidth: 0.8 });
  page.drawText(`Total | ${inv.totalPieces} ${inv.totalPieces === 1 ? "pc" : "pcs"}`, { x: colX[0] + 6, y: y - 12.5, size: 7.5, font: fontBold, color: obsidian });
  drawRight(page, fmtNum(inv.makingTotal), colX[8] + cols[8].w - 4, y - 12.5, fontBold, 7, obsidian);
  drawRight(page, fmtNum(inv.metalValueTotal + inv.makingTotal), colX[9] + cols[9].w - 4, y - 12.5, fontBold, 7.2, obsidian);
  y -= totH + 18;

  // 6. 3-Column Summary Section
  const sumTopY = y;

  // Left: PAYMENTS & Amount in Words
  page.drawText("PAYMENTS", { x: margin, y: sumTopY, size: 7.5, font: fontBold, color: textMuted });
  page.drawLine({ start: { x: margin, y: sumTopY - 4 }, end: { x: margin + 185, y: sumTopY - 4 }, thickness: 0.6, color: borderLight });

  page.drawText(`${inv.paymentMethodLabel} | ${inv.paymentDateLabel}`, { x: margin, y: sumTopY - 17, size: 7.5, font: fontRegular, color: textDark });
  drawRight(page, fmtNum(inv.paidAmount), margin + 185, sumTopY - 17, fontBold, 7.5, textDark);

  let payY = sumTopY - 30;
  if (order.payment?.utrNumber) {
    page.drawText(`Ref/UTR: ${order.payment.utrNumber}`.slice(0, 34), { x: margin, y: payY, size: 6.5, font: fontRegular, color: textMuted });
    payY -= 12;
  }

  page.drawText("Balance due", { x: margin, y: payY, size: 7.5, font: fontBold, color: textDark });
  drawRight(page, fmtNum(inv.balanceDue), margin + 185, payY, fontBold, 7.5, inv.balanceDue > 0 ? danger : obsidian);
  payY -= 16;

  wrapText(inv.amountInWords, fontItalic, 7.5, 190).forEach((wl, i) => {
    page.drawText(wl, { x: margin, y: payY - i * 10, size: 7.5, font: fontItalic, color: textDark });
  });

  // Middle: Value Summary
  const midSumX = margin + 206;
  const midSumRight = midSumX + 132;
  let midY = sumTopY - 17;
  page.drawText("Item / Metal value", { x: midSumX, y: midY, size: 7.5, font: fontRegular, color: textMuted });
  drawRight(page, fmtNum(inv.metalValueTotal), midSumRight, midY, fontRegular, 7.5, textDark);
  midY -= 13;
  page.drawText("Making / Finish", { x: midSumX, y: midY, size: 7.5, font: fontRegular, color: textMuted });
  drawRight(page, fmtNum(inv.makingTotal), midSumRight, midY, fontRegular, 7.5, textDark);
  if (inv.stoneTotal > 0) {
    midY -= 13;
    page.drawText("Stone / Gem charges", { x: midSumX, y: midY, size: 7.5, font: fontRegular, color: textMuted });
    drawRight(page, fmtNum(inv.stoneTotal), midSumRight, midY, fontRegular, 7.5, textDark);
  }
  if (inv.discount > 0) {
    midY -= 13;
    page.drawText("Discount", { x: midSumX, y: midY, size: 7.5, font: fontRegular, color: danger });
    drawRight(page, `-${fmtNum(inv.discount)}`, midSumRight, midY, fontRegular, 7.5, danger);
  }
  if (inv.deliveryExGst > 0) {
    midY -= 13;
    page.drawText("Delivery (ex-GST)", { x: midSumX, y: midY, size: 7.5, font: fontRegular, color: textMuted });
    drawRight(page, fmtNum(inv.deliveryExGst), midSumRight, midY, fontRegular, 7.5, textDark);
  }

  // Right: Tax Summary & Grand Total
  const rightSumX = margin + 362;
  const rightSumRight = width - margin;
  page.drawLine({ start: { x: rightSumX, y: sumTopY + 2 }, end: { x: rightSumRight, y: sumTopY + 2 }, thickness: 1.5, color: obsidian });

  let taxY = sumTopY - 12;
  page.drawText("Taxable value", { x: rightSumX, y: taxY, size: 7.8, font: fontBold, color: textDark });
  drawRight(page, fmtNum(inv.taxableValue), rightSumRight, taxY, fontBold, 7.8, textDark);
  taxY -= 13;

  if (inv.isIntraState) {
    page.drawText(`CGST ${inv.cgstRate}%`, { x: rightSumX, y: taxY, size: 7.5, font: fontRegular, color: textMuted });
    drawRight(page, fmtNum(inv.cgstAmount), rightSumRight, taxY, fontRegular, 7.5, textDark);
    taxY -= 13;
    page.drawText(`SGST ${inv.sgstRate}%`, { x: rightSumX, y: taxY, size: 7.5, font: fontRegular, color: textMuted });
    drawRight(page, fmtNum(inv.sgstAmount), rightSumRight, taxY, fontRegular, 7.5, textDark);
    taxY -= 13;
  } else {
    page.drawText(`IGST ${inv.igstRate}%`, { x: rightSumX, y: taxY, size: 7.5, font: fontRegular, color: textMuted });
    drawRight(page, fmtNum(inv.igstAmount), rightSumRight, taxY, fontRegular, 7.5, textDark);
    taxY -= 13;
  }

  page.drawText("Round off", { x: rightSumX, y: taxY, size: 7.5, font: fontRegular, color: textMuted });
  const roundStr = inv.roundOff >= 0 ? fmtNum(inv.roundOff) : `-${fmtNum(Math.abs(inv.roundOff))}`;
  drawRight(page, roundStr, rightSumRight, taxY, fontRegular, 7.5, textDark);
  taxY -= 10;

  page.drawLine({ start: { x: rightSumX, y: taxY }, end: { x: rightSumRight, y: taxY }, thickness: 0.8, color: borderDark });
  taxY -= 16;

  page.drawText("Total", { x: rightSumX, y: taxY, size: 10.5, font: fontBold, color: obsidian });
  drawRight(page, pdfMoney(inv.grandTotal), rightSumRight, taxY - 1, fontBold, 11.5, obsidian);

  // 7. QR Verification & Signatory Footer
  const crypto = await import("crypto");
  const { getAuthSecret } = await import("@/lib/auth/edge-secrets");
  const secret = getAuthSecret();
  const sigToken = crypto.createHmac("sha256", secret).update(`${order.id}:${order.orderNumber}`).digest("hex");
  const appBase = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "https://jyomera.vercel.app";
  const qrPngBuffer = await generateQrPngBuffer(`${appBase}/invoices/${order.id}?sig=${sigToken}`, 200);
  const qrImage = await pdfDoc.embedPng(qrPngBuffer);

  const footerBaseY = 92;
  page.drawRectangle({ x: margin, y: footerBaseY, width: 52, height: 52, color: rgb(1, 1, 1), borderColor: borderLight, borderWidth: 0.8 });
  page.drawImage(qrImage, { x: margin + 3, y: footerBaseY + 3, width: 46, height: 46 });
  page.drawText("VERIFIED DIGITAL COPY", { x: margin + 60, y: footerBaseY + 34, size: 6.8, font: fontBold, color: obsidian });
  page.drawText("Scan QR code to authenticate this", { x: margin + 60, y: footerBaseY + 23, size: 6.2, font: fontRegular, color: textMuted });
  page.drawText("invoice online. Reverse charge: No.", { x: margin + 60, y: footerBaseY + 14, size: 6.2, font: fontRegular, color: textMuted });

  drawRight(page, `For ${inv.businessName}`, width - margin, footerBaseY + 30, fontBold, 8, obsidian);

  const sigLineY = 58;
  page.drawLine({ start: { x: margin, y: sigLineY }, end: { x: margin + 170, y: sigLineY }, thickness: 1, color: borderDark });
  page.drawText("Customer signature", { x: margin, y: sigLineY - 11, size: 7, font: fontRegular, color: textMuted });

  page.drawLine({ start: { x: width - margin - 170, y: sigLineY }, end: { x: width - margin, y: sigLineY }, thickness: 1.2, color: goldLight });
  drawRight(page, "Authorised signatory", width - margin, sigLineY - 11, fontRegular, 7, textMuted);

  drawCenter(
    page,
    `Computer-generated GST Tax Invoice | ${inv.businessName}`,
    width / 2,
    28,
    fontRegular,
    6.5,
    textMuted
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
