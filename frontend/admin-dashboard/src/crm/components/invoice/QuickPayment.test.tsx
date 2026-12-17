import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { QuickPaymentModal as TdsDeductionModal } from "./TdsDeduction";

// INV-2026-006: ₹40,000 already in, ₹2,40,464 still due; the receipt has ₹2,00,000 left.
const inv = {
  id: 6, invoice_number: "INV-2026-006", sub_total: 237681.36, tax_amount: 42782.64, grand_total: 280464,
  balance_amount: 240464, paid_amount: 40000, gst_paid: 6101.69, tds_deducted: 0,
};

describe("the simple payment pop-up (1 Dec 2026)", () => {
  it("starts with the receipt's amount, picks 'Coming later' and saves a part payment", () => {
    const onSave = vi.fn();
    render(<TdsDeductionModal invoice={inv} customerName="HARMAN" available={200000} onClose={() => {}} onSave={onSave} />);
    expect(screen.getByText(/How much did HARMAN pay for INV-2026-006/)).toBeTruthy();
    expect((screen.getByLabelText(/Amount paid for INV-2026-006/) as HTMLInputElement).value).toBe("200000.00");
    expect(screen.getByRole("radio", { name: /Coming later/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Map ₹2,00,000\.00 · ₹40,464\.00 still due/ }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ base: "part", received: 200000 }));
  });

  it("the whole balance is a full payment; a 10% rest is TDS by itself", () => {
    const onSave = vi.fn();
    render(<TdsDeductionModal invoice={inv} customerName="HARMAN" available={300000} onClose={() => {}} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: /Balance less 10% TDS/ }));
    expect(screen.getByRole("radio", { name: /TDS taken off/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Whole balance/ }));
    fireEvent.click(screen.getByRole("button", { name: /invoice Paid/ }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ base: "full", received: 240464 }));
  });

  it("refuses more than the receipt has left", () => {
    render(<TdsDeductionModal invoice={inv} customerName="HARMAN" available={200000} onClose={() => {}} onSave={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Whole balance/ }));
    expect(screen.getByText(/only ₹2,00,000\.00 left to map/)).toBeTruthy();
  });
});
