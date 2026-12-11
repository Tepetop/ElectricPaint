import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { SwitchboardWorkspace } from "./SwitchboardWorkspace";
import { dispatchBoard, getBoardState, resetBoardForTests } from "./state/boardStore";

describe("SwitchboardWorkspace", () => {
  afterEach(() => {
    cleanup();
    resetBoardForTests();
  });

  it("pokazuje katalog i pozwala edytować opis zaznaczonego aparatu", async () => {
    const user = userEvent.setup();
    dispatchBoard({ type: "ADD_DEVICE", kind: "mcb", row: 0, startModule: 0 });
    render(<SwitchboardWorkspace active />);

    expect(screen.getByRole("button", { name: /MCB/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Wyłącznik nadprądowy" })).toBeInTheDocument();

    const label = screen.getByRole("textbox", { name: "Opis obwodu" });
    await user.clear(label);
    await user.type(label, "Gniazda kuchnia");
    expect(getBoardState().history.present.devices[0]!.label).toBe("Gniazda kuchnia");
  });

  it("zachowuje stan przy ukryciu workspace", () => {
    dispatchBoard({ type: "ADD_DEVICE", kind: "rcd", row: 0, startModule: 0 });
    const { rerender } = render(<SwitchboardWorkspace active />);
    expect(screen.getByTestId("switchboard-workspace")).not.toHaveAttribute("hidden");
    rerender(<SwitchboardWorkspace active={false} />);
    expect(screen.getByTestId("switchboard-workspace")).toHaveAttribute("hidden");
    expect(getBoardState().history.present.devices).toHaveLength(1);
  });
});
