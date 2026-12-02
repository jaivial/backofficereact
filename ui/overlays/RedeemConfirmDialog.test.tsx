import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("lucide-react", () => {
  const I = () => React.createElement("span", { "data-testid": "icon" });
  return { AlertTriangle: I, Check: I, Loader2: I, Ticket: I, X: I };
});

import { RedeemConfirmDialog } from "./RedeemConfirmDialog";

describe("RedeemConfirmDialog", () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  beforeEach(() => {
    onConfirm.mockReset();
    onCancel.mockReset();
  });

  it("calls onConfirm without reason in normal mode", () => {
    render(<RedeemConfirmDialog open description="x" onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.click(screen.getByTestId("redeem-confirm"));
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it("requires a reason in override mode", () => {
    render(<RedeemConfirmDialog open requireReason description="x" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByTestId("redeem-confirm")).toBeDisabled();
    fireEvent.change(screen.getByTestId("redeem-reason"), { target: { value: "Gerencia autoriza" } });
    fireEvent.click(screen.getByTestId("redeem-confirm"));
    expect(onConfirm).toHaveBeenCalledWith("Gerencia autoriza");
  });

  it("renders nothing when closed", () => {
    render(<RedeemConfirmDialog open={false} description="x" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.queryByTestId("redeem-confirm-dialog")).not.toBeInTheDocument();
  });
});
