import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CharCounter, charCounterState } from "./CharCounter";

describe("CharCounter", () => {
  it("renders length over max", () => {
    render(<CharCounter value="hola" min={2} max={60} />);
    expect(screen.getByTestId("char-counter-value")).toHaveTextContent("4/60");
  });

  it("classifies ranges", () => {
    expect(charCounterState(10, 30, 60)).toBe("short");
    expect(charCounterState(40, 30, 60)).toBe("ok");
    expect(charCounterState(71, 30, 60)).toBe("long");
  });
});
