/**
 * Value before GST and GST — what was received and what is still due on an
 * invoice (30 Nov 2026, 0168). Reads the server's `money_parts`
 * (`services/payment_split.invoice_parts` + `expected_next`): each cash payment
 * records its GST part, TDS and a settlement count on the value before GST.
 */
import { Hourglass } from "lucide-react";

export type MoneyParts = {
  base_received: number; base_due: number; gst_received: number; gst_due: number;
  base_cash: number; gst_cash: number;
  expected_next?: { rate: number; tds: number; cash: number }[];
};

const inr = (v: number | null | undefined) =>
  v == null ? "—" : `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** PURE — the one-line words for one payment's split. */
export function paymentSplitText(p: { gst_part?: number | null; base_part?: number | null }) {
  if (p.gst_part == null || p.base_part == null) return null;
  const g = Number(p.gst_part) || 0;
  const b = Number(p.base_part) || 0;
  if (g > 0 && b <= 0) return "GST only";
  if (b > 0 && g <= 0) return "Value before GST only";
  return `GST ${inr(g)} · before GST ${inr(b)}`;
}

/** PURE — the row's share bar (received ÷ invoice) for one side, 0–100. */
export function sharePct(received: number, due: number) {
  const t = (Number(received) || 0) + (Number(due) || 0);
  return t > 0 ? Math.round(((Number(received) || 0) * 100) / t) : 0;
}

function Side({ label, received, due, tone }: { label: string; received: number; due: number; tone: "emerald" | "sky" }) {
  const pct = sharePct(received, due);
  const bar = tone === "emerald" ? "bg-emerald-500" : "bg-sky-500";
  return (
    <div className="rounded-control border border-subtle bg-surface-1 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</span>
        <span className="text-xs text-muted">{pct}% received</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full ${bar}`} style={{ width: `${pct}%` }} />
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <div><dt className="text-[11px] text-muted">Received</dt><dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{inr(received)}</dd></div>
        <div><dt className="text-[11px] text-muted">Still due</dt>
          <dd className={`font-semibold tabular-nums ${due > 0 ? "text-amber-700 dark:text-amber-300" : "text-secondary"}`}>{inr(due)}</dd></div>
      </dl>
    </div>
  );
}

export function MoneyPartsCard({ parts, tdsBooked }: { parts: MoneyParts; tdsBooked: number }) {
  const due = (parts.base_due || 0) + (parts.gst_due || 0);
  const next = (parts.expected_next || []).filter((n) => n.cash > 0);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Side label="Value before GST" received={parts.base_received} due={parts.base_due} tone="emerald" />
        <Side label="GST" received={parts.gst_received} due={parts.gst_due} tone="sky" />
      </div>
      <p className="text-xs text-muted">
        Value before GST received = cash on it {inr(parts.base_cash)}{tdsBooked > 0 ? <> + TDS {inr(tdsBooked)}</> : null}.
        {" "}GST received in cash {inr(parts.gst_cash)}. A payment equal to the GST still open counts as GST; any other part
        payment is split in the invoice's own ratio.
      </p>
      {due > 0.5 && next.length > 0 && (
        <div className="flex items-start gap-2 rounded-control bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <Hourglass size={14} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            <b>Still to come:</b>{" "}
            {next.map((n, i) => (
              <span key={n.rate}>{i > 0 && " · "}at {n.rate}% TDS ({inr(n.tds)}) expect <b>{inr(n.cash)}</b> in the bank</span>
            ))}
            {" "}— map it to this invoice in Received Amount and say whether TDS was taken off.
          </span>
        </div>
      )}
    </div>
  );
}
