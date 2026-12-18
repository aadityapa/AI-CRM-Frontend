import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { TdsDeductionModal } from "./TdsDeduction";

// 17 Dec 2026 (Aptiv): KRNX26-27-45-CT — invoice ₹3,03,354, TDS ₹5,141.59 already in
// from Received TDS, no cash yet. Ticking it must still ask: Paid in full or Partially Paid.
const inv = {
  id: 45, invoice_number: "KRNX26-27-45-CT", sub_total: 257079.66, tax_amount: 46274.34, grand_total: 303354,
  balance_amount: 298212.41, paid_amount: 0, gst_paid: 0, tds_deducted: 5141.59,
};

describe("an invoice whose TDS is already on record (17 Dec 2026)", () => {
  it("opens on Paid in full and maps the open balance as cash — no new TDS", () => {
    const onSave = vi.fn();
    render(<TdsDeductionModal invoice={inv} customerName="APTIV" onClose={() => {}} onSave={onSave} />);
    expect(screen.getAllByText(/already recorded/).length).toBeGreaterThan(0);
    expect(screen.getByRole("radio", { name: /Paid in full/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByRole("radio", { name: /Paid Amount \(TDS pending\)/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Map ₹2,98,212\.41 from the bank · invoice reads Paid/ }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ base: "full", amount: 0, received: 298212.41 }));
  });

  it("offers Partially Paid as cash only", () => {
    render(<TdsDeductionModal invoice={inv} customerName="APTIV" onClose={() => {}} onSave={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: /Partially Paid/ }));
    expect(screen.getByRole("radio", { name: /Partially Paid/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getAllByText(/this payment is cash only/).length).toBeGreaterThan(0);
  });

  it("an amount typed under Partially Paid that clears the balance settles in full (18 Dec 2026)", () => {
    const onSave = vi.fn();
    render(<TdsDeductionModal invoice={inv} customerName="APTIV" onClose={() => {}} onSave={onSave} />);
    fireEvent.click(screen.getByRole("radio", { name: /Partially Paid/ }));
    fireEvent.change(screen.getByLabelText(/Paid now by APTIV/), { target: { value: "298212.41" } });
    fireEvent.click(screen.getByRole("button", { name: /Map ₹2,98,212\.41 from the bank · invoice reads Paid/ }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ base: "full", received: 298212.41 }));
  });
});
