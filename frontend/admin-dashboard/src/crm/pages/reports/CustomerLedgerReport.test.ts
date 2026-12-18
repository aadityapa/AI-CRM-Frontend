import { describe, expect, it } from "vitest";

import { EMPTY_LEDGER_FILTERS, activeFilterCount, approvalViewWords, fyLabelOf, ledgerQuery, money, shiftAnchor, tdsClosingOf } from "./CustomerLedgerReport";
import { attentionOrder, weekLogged, type TeamRow } from "../MyTeam";
import { logStreak } from "../dashboard/EmployeeDashboard";

describe("customer ledger — the query and the words (27 Nov 2026)", () => {
  it("sends the period as fy / quarter / month with its anchor, or custom dates, or nothing", () => {
    const f = { ...EMPTY_LEDGER_FILTERS, anchor: "2026-11-27", customer_id: "4", status: ["overdue", "due_soon"] };
    const q = ledgerQuery(f, 2);
    expect(q.period).toBe("fy"); expect(q.anchor).toBe("2026-11-27"); expect(q.customer_id).toBe("4");
    expect(q.status).toBe("overdue,due_soon"); expect(q.page).toBe(2); expect(q.date_from).toBeUndefined();
    const c = ledgerQuery({ ...f, mode: "custom", from: "2026-04-01", to: "" });
    expect(c.period).toBeUndefined(); expect(c.date_from).toBe("2026-04-01"); expect(c.date_to).toBeUndefined();
    expect(ledgerQuery({ ...f, mode: "all" }).period).toBeUndefined();
  });
  it("counts the narrowing filters, never the period or the sort", () => {
    expect(activeFilterCount(EMPTY_LEDGER_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...EMPTY_LEDGER_FILTERS, customer_id: "1", tds: "pending", status: ["paid"], search: " x " , sort: "grand", mode: "month" })).toBe(4);
  });
  it("names the Indian financial year and steps the anchor", () => {
    expect(fyLabelOf("2026-11-27")).toBe("FY 2026-27");
    expect(fyLabelOf("2026-02-01")).toBe("FY 2025-26");
    expect(shiftAnchor("2026-11-27", "fy", 1)).toBe("2027-11-01");
    expect(shiftAnchor("2026-11-27", "quarter", -1)).toBe("2026-08-01");
    expect(shiftAnchor("2026-01-15", "month", -1)).toBe("2025-12-01");
    expect(money(118000)).toBe("1,18,000.00"); expect(money(0)).toBe("0.00"); expect(money(null)).toBe("—");
  });
});

describe("customer ledger — the approval switch (16 Dec 2026)", () => {
  it("opens on customer approved, sends the choice, and never counts it as a filter", () => {
    expect(EMPTY_LEDGER_FILTERS.approved).toBe("true");
    expect(ledgerQuery(EMPTY_LEDGER_FILTERS).approved).toBe("true");
    expect(ledgerQuery({ ...EMPTY_LEDGER_FILTERS, approved: "false" }).approved).toBe("false");
    expect(ledgerQuery({ ...EMPTY_LEDGER_FILTERS, approved: "" }).approved).toBeUndefined();
    expect(activeFilterCount({ ...EMPTY_LEDGER_FILTERS, approved: "false" })).toBe(0);
    expect(approvalViewWords("false")).toMatch(/not yet approved/);
  });
});

describe("my team + the employee dashboard helpers", () => {
  it("puts overdue tasks, then missing logs, first", () => {
    const row = (o: Partial<TeamRow>): TeamRow => ({ id: 1, name: "A", tasks_overdue: 0, logged_today: true, level: 1, ...o } as TeamRow);
    const out = attentionOrder([row({ id: 1, name: "Calm" }), row({ id: 2, name: "Late", tasks_overdue: 2 }), row({ id: 3, name: "Quiet", logged_today: false })]);
    expect(out.map((r) => r.name)).toEqual(["Late", "Quiet", "Calm"]);
    expect(weekLogged([{ logged: true, weekend: false }, { logged: false, weekend: false }, { logged: false, weekend: true }])).toEqual({ logged: 1, working: 2 });
  });
  it("counts a streak of logged working days back from today", () => {
    // Fri 27 Nov 2026; Thu 26, Wed 25 logged; Tue 24 not.
    expect(logStreak([{ date: "2026-11-27" }, { date: "2026-11-26" }, { date: "2026-11-25" }], "2026-11-27")).toBe(3);
    // Today not yet logged → count from yesterday; the weekend is skipped (Mon 23 ← Fri 20).
    expect(logStreak([{ date: "2026-11-23" }, { date: "2026-11-20" }], "2026-11-24")).toBe(2);
    expect(logStreak([], "2026-11-27")).toBe(0);
  });
});

describe("customer ledger — TDS closing (17 Dec 2026)", () => {
  it("is opening pending + deducted − received (16A); the server's figure wins", () => {
    const r = { opening: { tds_pending: 600 }, totals: { tds_deducted: 2500, tds_received: 500 } };
    expect(tdsClosingOf(r)).toEqual({ opening_pending: 600, deducted: 2500, received: 500, closing_pending: 2600 });
    expect(tdsClosingOf(r, false).closing_pending).toBe(2000);
    const server = { opening_pending: 1, deducted: 2, received: 0, closing_pending: 3 };
    expect(tdsClosingOf({ ...r, tds_closing: server })).toBe(server);
  });
});


import { foreignWords } from "./CustomerLedgerReport";
describe("a dollar invoice on the ledger (18 Dec 2026)", () => {
  it("names the customer's dollar amount and the rate", () => {
    expect(foreignWords({ currency: "USD", rate: 91.9857, grand_total: 8640, balance: 8640 })).toBe("USD 8,640.00 at ₹91.9857");
    expect(foreignWords(null)).toBe("");
  });
});
