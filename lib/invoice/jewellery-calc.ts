export type InvoiceOrderItemInput = {
  id: string;
  variantId?: string | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  colourSnapshot: string;
  sizeSnapshot: string;
  quantity: number;
  unitPrice: number | string;
  total: number | string;
  product?: {
    brand?: string | null;
    fabric?: string | null;
    material?: string | null;
    specifications?: Record<string, any> | null;
  } | null;
};

export type InvoiceAddressSnapshot = {
  fullName: string;
  mobileNumber: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  pinCode: string;
  landmark?: string | null;
};

export type InvoiceOrderInput = {
  id: string;
  orderNumber: string;
  createdAt: string | Date;
  status: string;
  subtotal: number | string;
  discount: number | string;
  couponCode?: string | null;
  deliveryCharge: number | string;
  tax: number | string;
  total: number | string;
  paymentMethod: string;
  carrierName?: string | null;
  trackingNumber?: string | null;
  customerNotes?: string | null;
  shippingAddressSnapshot: InvoiceAddressSnapshot;
  items: InvoiceOrderItemInput[];
  user: { name: string; email: string; phone?: string | null };
  payment?: {
    id: string;
    status: string;
    utrNumber?: string | null;
    gatewayName?: string | null;
    paymentChannel?: string | null;
    instrumentDetails?: string | null;
    submittedAt?: string | Date | null;
    verifiedAt?: string | Date | null;
  } | null;
  invoice?: {
    invoiceNumber: string;
    createdAt: string | Date;
  } | null;
};

export type InvoiceBusinessInput = {
  businessName: string;
  businessAddress: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  state?: string | null;
  pan?: string | null;
  bisReg?: string | null;
} | null;

const INDIAN_STATE_CODES: Record<string, string> = {
  "jammu and kashmir": "01",
  "himachal pradesh": "02",
  punjab: "03",
  chandigarh: "04",
  uttarakhand: "05",
  haryana: "06",
  delhi: "07",
  rajasthan: "08",
  "uttar pradesh": "09",
  bihar: "10",
  sikkim: "11",
  "arunachal pradesh": "12",
  nagaland: "13",
  manipur: "14",
  mizoram: "15",
  tripura: "16",
  meghalaya: "17",
  assam: "18",
  "west bengal": "19",
  jharkhand: "20",
  odisha: "21",
  orissa: "21",
  chhattisgarh: "22",
  "madhya pradesh": "23",
  gujarat: "24",
  "dadra and nagar haveli": "26",
  "daman and diu": "26",
  maharashtra: "27",
  "andhra pradesh": "37",
  karnataka: "29",
  goa: "30",
  lakshadweep: "31",
  kerala: "32",
  "tamil nadu": "33",
  puducherry: "34",
  "andaman and nicobar": "35",
  telangana: "36",
  ladakh: "38",
};

const STATE_NAME_BY_CODE: Record<string, string> = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra & Nagar Haveli and Daman & Diu",
  "27": "Maharashtra",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman & Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
};

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function fmtNum(n: number): string {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtWt(n: number): string {
  return n.toFixed(3);
}

export function resolveStateCode(stateName?: string | null, gstin?: string | null): string {
  if (gstin && /^\d{2}[A-Z0-9]{13}$/i.test(gstin)) {
    return gstin.slice(0, 2);
  }
  const key = (stateName || "").trim().toLowerCase();
  if (!key) return "10";
  if (INDIAN_STATE_CODES[key]) return INDIAN_STATE_CODES[key];
  for (const [name, code] of Object.entries(INDIAN_STATE_CODES)) {
    if (key.includes(name) || name.includes(key)) return code;
  }
  return "10";
}

export function parseGrams(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
  const str = String(raw).trim().toLowerCase();
  if (!str) return null;
  const m = str.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gram|grams)?/);
  if (!m) return null;
  const val = parseFloat(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  if (m[2] === "kg") return val * 1000;
  return val;
}

export function numberToIndianWords(num: number): string {
  const n = Math.round(Math.abs(num));
  if (n === 0) return "Rupees Zero Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (x: number): string => {
    if (x < 20) return ones[x];
    const t = Math.floor(x / 10);
    const o = x % 10;
    return `${tens[t]}${o ? ` ${ones[o]}` : ""}`.trim();
  };

  const threeDigits = (x: number): string => {
    const h = Math.floor(x / 100);
    const r = x % 100;
    return `${h ? `${ones[h]} Hundred` : ""}${h && r ? " " : ""}${r ? twoDigits(r) : ""}`.trim();
  };

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `Rupees ${parts.join(" ")} Only`;
}

export type ComputedJewelleryLine = {
  sr: number;
  id: string;
  name: string;
  sku: string;
  huid: string | null;
  variantLabel: string;
  quantity: number;
  hsn: string;
  purityPrimary: string;
  puritySecondary: string | null;
  grossWtGm: number | null;
  stoneWtGm: number | null;
  netWtGm: number | null;
  rateLabel: string;
  rateSub: string | null;
  makingLabel: string;
  makingAmount: number;
  basePieceValue: number;
  lineTotal: number; // pre-tax taxable value for the row
  isPrecious: boolean;
};

export type ComputedJewelleryInvoice = {
  invoiceNumber: string;
  invoiceDateFormatted: string;
  invoiceShortDate: string;
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessEmail: string;
  gstin: string | null;
  pan: string | null;
  bisReg: string | null;
  sellerState: string;
  sellerStateCode: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  customerAddress: string;
  customerState: string;
  customerStateCode: string;
  isIntraState: boolean;
  gstLabel: string;
  lines: ComputedJewelleryLine[];
  totalPieces: number;
  groupLabel: string;
  hasAnyWeight: boolean;
  totalGrossWt: number;
  totalStoneWt: number;
  totalNetWt: number;
  metalValueTotal: number;
  makingTotal: number;
  stoneTotal: number;
  discount: number;
  deliveryCharge: number;
  deliveryExGst: number;
  itemsGrossSubtotal: number;
  taxableValue: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  roundOff: number;
  grandTotal: number;
  paymentMethodLabel: string;
  paymentDateLabel: string;
  isPaid: boolean;
  paidAmount: number;
  balanceDue: number;
  amountInWords: string;
};

export function computeJewelleryInvoiceData(
  order: InvoiceOrderInput,
  business: InvoiceBusinessInput
): ComputedJewelleryInvoice {
  const addr = order.shippingAddressSnapshot;

  // Build financial year bill format fallback if invoice record doesn't exist yet
  const created = new Date(order.createdAt);
  const fyStart = created.getMonth() >= 3 ? created.getFullYear() : created.getFullYear() - 1;
  const fyShort = `${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;
  const seq = order.orderNumber.replace(/[^0-9]/g, "").slice(-5).padStart(5, "0");
  const invoiceNumber = order.invoice?.invoiceNumber ?? `INV/${fyShort}/${seq}`;

  const invoiceDateFormatted = created.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const paymentDateObj = order.payment?.verifiedAt || order.payment?.submittedAt || order.createdAt;
  const paymentDateLabel = new Date(paymentDateObj).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });

  // Clean GSTIN / PAN (only display real configured values; derive PAN from valid 15-char GSTIN)
  const rawGstin =
    business?.gstin && !business.gstin.startsWith("STORE_CTRL:") && business.gstin.trim().length <= 20
      ? business.gstin.trim().toUpperCase()
      : null;
  const derivedPan =
    business?.pan?.trim().toUpperCase() ||
    (rawGstin && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(rawGstin)
      ? rawGstin.slice(2, 12)
      : null);
  const bisReg = business?.bisReg?.trim() || null;

  const businessName = business?.businessName?.trim() || "JYOMERA Fine Jewellery";
  const businessAddress = business?.businessAddress?.trim() || "Sonar Toli, Siwan, Bihar - 841226";
  const businessPhone = business?.phone?.trim() || "+91 97710 39201";
  const businessEmail = business?.email?.trim() || "jyomera.support@gmail.com";

  // Resolve Seller & Customer GST State Codes
  const inferredSellerState =
    business?.state ||
    (rawGstin ? STATE_NAME_BY_CODE[rawGstin.slice(0, 2)] : null) ||
    (businessAddress.toLowerCase().includes("maharashtra")
      ? "Maharashtra"
      : businessAddress.toLowerCase().includes("karnataka")
      ? "Karnataka"
      : "Bihar");
  const sellerStateCode = resolveStateCode(inferredSellerState, rawGstin);
  const sellerState = STATE_NAME_BY_CODE[sellerStateCode] || inferredSellerState;

  const customerState = addr.state || sellerState;
  const customerStateCode = resolveStateCode(customerState);
  const isIntraState = sellerStateCode === customerStateCode;
  const gstLabel = isIntraState ? `CGST + SGST (${customerStateCode})` : `IGST (${customerStateCode})`;

  // Real monetary values from order
  const itemsGrossSubtotal = round2(Number(order.subtotal) || 0);
  const discount = round2(Number(order.discount) || 0);
  const deliveryCharge = round2(Number(order.deliveryCharge) || 0);
  const rawOrderTotal = round2(Number(order.total) || 0);
  const grandTotal = Math.round(rawOrderTotal);

  // Authentic Jewellery GST is 3% inclusive (1.5% CGST + 1.5% SGST intra-state, or 3% IGST inter-state)
  const taxableValue = round2(rawOrderTotal / 1.03);
  const totalGst = round2(rawOrderTotal - taxableValue);
  const cgstAmount = isIntraState ? round2(totalGst / 2) : 0;
  const sgstAmount = isIntraState ? round2(totalGst - cgstAmount) : 0;
  const igstAmount = isIntraState ? 0 : totalGst;
  const roundOff = round2(grandTotal - (taxableValue + totalGst));

  const deliveryExGst = deliveryCharge > 0 ? round2(deliveryCharge / 1.03) : 0;
  const itemsTaxablePool = round2(Math.max(0, taxableValue - deliveryExGst));

  // Build line items proportionally so they reconcile EXACTLY with itemsTaxablePool
  const rawSum = order.items.reduce((acc, it) => acc + (Number(it.total) || 0), 0) || 1;
  let runningAllocated = 0;
  let hasAnyWeight = false;
  let hasPrecious = false;
  let totalGrossWt = 0;
  let totalStoneWt = 0;
  let totalNetWt = 0;
  let makingTotal = 0;
  let stoneTotal = 0;
  let metalValueTotal = 0;
  let totalPieces = 0;

  const snapMap = ((order.shippingAddressSnapshot as unknown as Record<string, any>)?._jewelleryPricing || {}) as Record<
    string,
    any
  >;

  const lines: ComputedJewelleryLine[] = order.items.map((item, idx) => {
    const specs = (item.product?.specifications as Record<string, any>) || {};
    const snap = item.variantId ? snapMap[item.variantId] : null;
    const qty = Math.max(1, Number(item.quantity) || 1);
    totalPieces += qty;

    const itemGross = Number(item.total) || 0;
    const isLast = idx === order.items.length - 1;
    const lineTaxable = isLast
      ? round2(Math.max(0, itemsTaxablePool - runningAllocated))
      : round2((itemGross / rawSum) * itemsTaxablePool);
    runningAllocated = round2(runningAllocated + lineTaxable);

    // Check for genuine purity/HUID/weights from immutable order pricing snapshot OR product specifications
    const rawPurity = snap?.purityLabel || specs.purity || specs.karatage || null;
    const isPrecious = Boolean(
      (snap && (snap.segment === "GOLD" || snap.segment === "SILVER")) ||
        (rawPurity && /(24k|22k|21k|20k|18k|14k|916|750|999|925|hallmark)/i.test(String(rawPurity)))
    );
    if (isPrecious) hasPrecious = true;

    const hsn = snap?.hsnCode || (specs.hsn_code ? String(specs.hsn_code) : isPrecious ? "7113" : "7117");
    const purityPrimary = rawPurity ? String(rawPurity) : specs.plating ? String(specs.plating).split(" ")[0] : "Fashion";
    const puritySecondary = specs.fineness || (rawPurity ? null : item.colourSnapshot || "Crafted");

    const singleGrossWt =
      snap?.grossWeightGm !== null && snap?.grossWeightGm !== undefined
        ? Number(snap.grossWeightGm)
        : parseGrams(specs.weight_grams ?? specs.gross_weight ?? specs.weight);
    const singleStoneWt =
      snap?.stoneWeightGm !== null && snap?.stoneWeightGm !== undefined
        ? Number(snap.stoneWeightGm)
        : parseGrams(specs.stone_weight_grams ?? specs.stone_weight);
    const explicitSingleNetWt =
      snap?.netWeightGm !== null && snap?.netWeightGm !== undefined
        ? Number(snap.netWeightGm)
        : parseGrams(specs.net_weight_grams ?? specs.net_weight);

    const grossWtGm = singleGrossWt ? round2(singleGrossWt * qty) : null;
    const stoneWtGm = singleStoneWt ? round2(singleStoneWt * qty) : null;
    const netWtGm =
      explicitSingleNetWt !== null
        ? round2(explicitSingleNetWt * qty)
        : grossWtGm !== null
        ? round2(Math.max(0, grossWtGm - (stoneWtGm || 0)))
        : null;

    if (grossWtGm !== null || netWtGm !== null) {
      hasAnyWeight = true;
      totalGrossWt += grossWtGm ?? netWtGm ?? 0;
      totalStoneWt += stoneWtGm || 0;
      totalNetWt += netWtGm ?? grossWtGm ?? 0;
    }

    const lineStoneAmount =
      snap && Number(snap.stoneChargeAmount) > 0
        ? round2(Number(snap.stoneChargeAmount) * qty)
        : parseGrams(specs.stone_charges ?? specs.stone_charge)
        ? round2((parseGrams(specs.stone_charges ?? specs.stone_charge) || 0) * qty)
        : 0;

    // Exact making breakup from snapshot OR explicit percentage/charge spec OR proportional fallback
    const snapMaking = snap && typeof snap.makingChargeAmount === "number" ? round2(snap.makingChargeAmount * qty) : null;
    const explicitMakingFlat = Number(specs.making_charge);
    const makingPctSpec =
      snap && typeof snap.makingChargePercent === "number"
        ? snap.makingChargePercent
        : parseGrams(specs.making_charge_percent ?? specs.making_percent);

    let makingAmount: number;
    if (snapMaking !== null && snapMaking >= 0) {
      makingAmount = round2(Math.min(lineTaxable, snapMaking));
    } else if (Number.isFinite(explicitMakingFlat) && explicitMakingFlat >= 0) {
      makingAmount = round2(Math.min(lineTaxable, explicitMakingFlat * qty));
    } else if (makingPctSpec !== null && makingPctSpec >= 0) {
      makingAmount = round2(Math.max(0, lineTaxable - lineStoneAmount) * (makingPctSpec / (100 + makingPctSpec)));
    } else {
      makingAmount = round2(Math.max(0, lineTaxable - lineStoneAmount) * 0.14);
    }

    const stoneEffective = round2(Math.min(Math.max(0, lineTaxable - makingAmount), lineStoneAmount));
    const basePieceValue = round2(Math.max(0, lineTaxable - makingAmount - stoneEffective));

    makingTotal = round2(makingTotal + makingAmount);
    stoneTotal = round2(stoneTotal + stoneEffective);
    metalValueTotal = round2(metalValueTotal + basePieceValue);

    const lockedRatePerGm = snap?.metalRatePerGram ? Number(snap.metalRatePerGram) : null;
    const rateNumeric = lockedRatePerGm
      ? lockedRatePerGm
      : netWtGm && netWtGm > 0
      ? round2(basePieceValue / netWtGm)
      : round2(Number(item.unitPrice) || 0);
    const rateLabel = fmtNum(rateNumeric);
    const rateSub = lockedRatePerGm || (netWtGm && netWtGm > 0) ? "/gm" : "/pc";

    const makingLabel =
      makingPctSpec !== null && makingPctSpec !== undefined
        ? `${makingPctSpec}%`
        : netWtGm && netWtGm > 0
        ? `${fmtNum(round2(makingAmount / netWtGm))}/gm`
        : "Craft";

    const huid = snap?.huid || (specs.huid ? String(specs.huid) : null);

    return {
      sr: idx + 1,
      id: item.id,
      name: item.productNameSnapshot,
      sku: item.skuSnapshot,
      huid,
      variantLabel: `${item.colourSnapshot}${item.sizeSnapshot ? ` · ${item.sizeSnapshot}` : ""}`,
      quantity: qty,
      hsn,
      purityPrimary,
      puritySecondary,
      grossWtGm,
      stoneWtGm,
      netWtGm,
      rateLabel,
      rateSub,
      makingLabel,
      makingAmount,
      basePieceValue,
      lineTotal: lineTaxable,
      isPrecious,
    };
  });

  const groupLabel = hasPrecious ? "Precious Jewellery" : "Atelier Jewellery";

  const isPaid =
    order.payment?.status === "VERIFIED" ||
    order.status === "CONFIRMED" ||
    order.status === "PROCESSING" ||
    order.status === "PACKED" ||
    order.status === "SHIPPED" ||
    order.status === "DELIVERED";

  // Note: COD orders stay confirmed but payment is collected on delivery unless payment.status === VERIFIED
  const isCodPendingCollection =
    order.paymentMethod.toUpperCase().includes("COD") && order.payment?.status !== "VERIFIED";
  const effectivePaid = isPaid && !isCodPendingCollection;
  const paidAmount = effectivePaid ? grandTotal : 0;
  const balanceDue = effectivePaid ? 0 : grandTotal;

  const paymentMethodLabel = order.payment?.paymentChannel
    ? order.payment.paymentChannel
    : order.paymentMethod.toUpperCase().includes("COD")
    ? "Cash on Delivery"
    : order.paymentMethod.toUpperCase().includes("ONLINE")
    ? "Online / UPI"
    : "UPI";

  const customerAddress = [
    addr.addressLine1,
    addr.addressLine2,
    `${addr.city} - ${addr.pinCode}`,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    invoiceNumber,
    invoiceDateFormatted,
    invoiceShortDate: paymentDateLabel,
    businessName,
    businessAddress,
    businessPhone,
    businessEmail,
    gstin: rawGstin,
    pan: derivedPan,
    bisReg,
    sellerState,
    sellerStateCode,
    customerName: addr.fullName,
    customerMobile: addr.mobileNumber,
    customerEmail: order.user.email,
    customerAddress,
    customerState,
    customerStateCode,
    isIntraState,
    gstLabel,
    lines,
    totalPieces,
    groupLabel,
    hasAnyWeight,
    totalGrossWt: round2(totalGrossWt),
    totalStoneWt: round2(totalStoneWt),
    totalNetWt: round2(totalNetWt),
    metalValueTotal,
    makingTotal,
    stoneTotal,
    discount,
    deliveryCharge,
    deliveryExGst,
    itemsGrossSubtotal,
    taxableValue,
    cgstRate: 1.5,
    sgstRate: 1.5,
    igstRate: 3.0,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    roundOff,
    grandTotal,
    paymentMethodLabel,
    paymentDateLabel,
    isPaid: effectivePaid,
    paidAmount,
    balanceDue,
    amountInWords: numberToIndianWords(grandTotal),
  };
}
