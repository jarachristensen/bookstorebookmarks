import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { PackingSlipClient } from "@/components/admin/PackingSlipClient";

describe("PackingSlipClient Component", () => {
  it("renders collector info, itemized bookmark checklist, quantities, duplicate notes, and print action", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    render(
      <PackingSlipClient
        proposalId="trade-101"
        collectorName="Sam Bookseller"
        collectorEmail="sam@bookshop.org"
        status="pending"
        createdAt="2026-12-01T14:00:00Z"
        offeredItems="2 vintage Strand bookmarks and 1 Powell's bookmark"
        items={[
          {
            id: "bm-1",
            title: "City Lights Pocket Poets",
            source: "City Lights Books",
            accessionNo: "BM-010",
            frontImageUrl: "/test1.jpg",
            quantity: 2,
            tradeCondition: "Copy 1 has light corner rub",
          },
          {
            id: "bm-2",
            title: "Gotham Wise Men Fish Here",
            source: "Gotham Book Mart",
            accessionNo: "BM-001",
            frontImageUrl: "/test2.jpg",
            quantity: 1,
            tradeCondition: null,
          },
        ]}
      />
    );

    expect(screen.getByText(/Trade Packing Slip/i)).toBeDefined();
    expect(screen.getByText("Sam Bookseller")).toBeDefined();
    expect(screen.getByText("sam@bookshop.org")).toBeDefined();
    expect(screen.getByText("City Lights Pocket Poets")).toBeDefined();
    expect(screen.getByText("×2")).toBeDefined();
    expect(screen.getByText("×1")).toBeDefined();
    expect(screen.getByText(/Copy 1 has light corner rub/i)).toBeDefined();
    expect(screen.getByText(/3 copies \(2 titles\)/i)).toBeDefined();

    // Check off an item
    fireEvent.click(screen.getByLabelText(/Check off City Lights Pocket Poets/i));
    expect(screen.getByRole("button", { name: /Reset Checks/i })).toBeDefined();

    // Trigger Print button
    fireEvent.click(screen.getByRole("button", { name: /Print Packing Slip/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    printSpy.mockRestore();
  });
});
