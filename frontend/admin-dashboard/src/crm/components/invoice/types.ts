/** Tax Invoice typed models — mapped from GET /api/invoices/{id} detail payload. */

export interface PartyDetails {
  name?: string | null;
  legal_name?: string | null;
  branch_name?: string | null;
  address?: string | null;
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  state?: string | null;
  state_code?: string | null;
  pincode?: string | null;
  country?: string | null;
  gstin?: string | null;
  pan?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface SellerDetails extends PartyDetails {
  tagline?: string | null;
  website?: string | null;
  contact_email?: string | null;
  cin?: string | null;
  logo_url?: string | null;
  seal_url?: string | null;
  declaration?: string | null;
  /** 11 Sep 2026 — Settings ▸ Invoice: service defaults + footer. */
  sac_code?: string | null;
  service_description?: string | null;
  signatory_line?: string | null;
  footer_website_url?: string | null;
  footer_text?: string | null;
}

export interface BankDetails {
  bank_name?: string | null;
  account_name?: string | null;
  account_number?: string | null;
  ifsc?: string | null;
  branch?: string | null;
  account_type?: string | null;
  swift_code?: string | null;
  micr_code?: string | null;
  upi_id?: string | null;
  bank_address?: string | null;
  /** customer (Sales' pick) · default · settings — where the account came from. */
  source?: string | null;
}

export interface GSTBreakup {
  inter_state: boolean;
  tax_slab?: number | null;
  cgst_percent?: number | null;
  sgst_percent?: number | null;
  igst_percent?: number | null;
  cgst: number;
  sgst: number;
  igst: number;
  total_gst: number;
  sub_total: number;
  grand_total: number;
  /** Set when the grand total is rounded to the rupee (0120); null/absent = not rounded. */
  round_off?: number | null;
}

export interface InvoiceLine {
  id?: number;
  s_no: number;
  description: string;
  sac_code?: string | null;
  qty: number;
  rate: number;
  amount: number;
  billing_hours?: number | null;
  rate_per_hour?: number | null;
  /** Billing breakdown (11 Sep 2026): present on the first line of a
      timesheet-raised invoice. */
  period_label?: string | null;
  monthly_cost?: number | null;
  leave_days?: number | null;
  rate_per_day?: number | null;
  qty_days?: number | null;
}

/** Column wording per billing unit — server-resolved (UNIT_COLUMNS). */
export interface BillingColumns {
  cost: string;
  qty: string;
  leave: string;
  per_day: string;
  amount: string;
}

/** Client-specific column choice (B-V2 `services/invoice_format.py`, 23 Sep 2026):
    false hides that optional column on every output. */
export interface InvoiceFormat {
  sac?: boolean;
  leave?: boolean;
  per_day?: boolean;
}

export const INVOICE_FORMAT_COLUMNS: { key: keyof InvoiceFormat; label: string; hint: string }[] = [
  { key: "sac", label: "SAC Code", hint: "Service accounting code column" },
  { key: "leave", label: "Leave (Days)", hint: "Leave deducted in the period" },
  { key: "per_day", label: "Rate Per Day", hint: "Rate/Hour × Hours/Day (or Monthly Cost ÷ days)" },
];

export type InvoiceKind = "Proforma" | "Tax";

export interface BillingBreakdown {
  billing_unit: string;
  columns: BillingColumns;
  invoice_format?: InvoiceFormat | null;
  monthly_cost: number;
  qty: number;
  leave_days: number;
  rate_per_day: number | null;
  rate_per_unit: number;
  working_days_in_period: number;
  amount: number;
  period_start?: string | null;
  period_end?: string | null;
  period_label?: string | null;
}

export interface InvoiceData {
  id: number;
  invoice_number: string;
  invoice_date?: string | null;
  due_date?: string | null;
  sub_total: number;
  tax_amount: number;
  grand_total: number;
  payment_status?: string | null;
  /** Proforma → Tax lifecycle (23 Sep 2026). Absent on old payloads = Tax. */
  kind?: InvoiceKind | null;
  proforma_number?: string | null;
  invoice_format?: InvoiceFormat | null;
  returned_reason?: string | null;
  returned_at?: string | null;
  timesheet_id?: number | null;
  po_id?: number | null;
  po_number?: string | null;
  po_date?: string | null;
  project_id?: number | null;
  project_name?: string | null;
  customer_id?: number | null;
  customer_name?: string | null;
  /** Download names from the server (24 Nov 2026): `<Employee>_<number>`,
      `Proforma_…` / `EInvoice_…` — the same as the Word file. */
  file_stem?: string | null;
  einvoice_file_stem?: string | null;
  /** 0173 — "INR" | "USD"; GST 0 % (export under LUT) and its printed line. */
  currency?: string | null;
  zero_rated?: boolean;
  lut_line?: string | null;
  lut_number?: string | null;
  lut_note?: string | null;
  /** Rupees for 1 unit of `currency` (a dollar tax invoice) and its value in ₹. */
  exchange_rate?: number | null;
  grand_total_inr?: number | null;
  /** Set on the RUPEE copy of a dollar invoice (rupeeInvoice.toRupeeInvoice):
      the currency, rate and value it was converted from. */
  converted_from?: { currency: string; rate: number; grand_total: number } | null;
  sac_code?: string | null;
  /** Qty/Rate column labels from the PE billing unit (e.g. "Billed Qty
      (Months)" / "Rate/Month (INR)") — server-resolved so the on-screen view
      matches the PDF. Absent on old cached payloads → hourly fallback. */
  qty_label?: string | null;
  rate_label?: string | null;
  /** Billing-unit breakdown behind the line (null for manual invoices). */
  billing?: BillingBreakdown | null;
  lines: InvoiceLine[];
  seller: SellerDetails;
  buyer: PartyDetails;
  shipping: PartyDetails;
  bank: BankDetails;
  gst: GSTBreakup;
  /** "Scan to view" (3 Sep 2026): the public signed link and its QR image. */
  share?: ShareLinks | null;
  /** The e-invoice band (22 Oct 2026) — sent to Finance / Admin / CEO only,
      once the IRN is recorded. */
  einvoice?: EInvoiceIds | null;
}

export interface EInvoiceIds {
  irn?: string | null;
  ack_number?: string | null;
  ack_date?: string | null;
}

export interface ShareLinks {
  token: string;
  view_url: string;
  data_url: string;
  pdf_url: string;
  /** What the QR encodes — this app's public page, or the hosted viewer. */
  qr_target: string;
  /** data:image/svg+xml;base64,… rendered server-side. */
  qr_svg?: string | null;
  /** The public e-invoice page and its QR (only once the IRN exists). */
  einvoice_url?: string | null;
  einvoice_pdf_url?: string | null;
  einvoice_qr_svg?: string | null;
}
