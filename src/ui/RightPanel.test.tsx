import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { resetEditorForTests } from "../state/editorStore";
import { RightPanel } from "./RightPanel";

describe("RightPanel", () => {
  afterEach(() => {
    cleanup();
    resetEditorForTests();
  });

  it("pokazuje jedną sekcję panelu naraz", async () => {
    const user = userEvent.setup();
    render(<RightPanel />);
    expect(screen.getByText("Zaznacz element, aby edytować właściwości.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nowa grupa" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dodaj" })).not.toBeInTheDocument();
    expect(screen.queryByText("Legenda tras")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Grupy" }));
    expect(screen.getByRole("button", { name: "Nowa grupa" })).toBeInTheDocument();
    expect(screen.queryByText("Zaznacz element, aby edytować właściwości.")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Warstwy" }));
    expect(screen.getByRole("button", { name: "Dodaj" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Trasy" }));
    expect(screen.getByText("Legenda tras")).toBeInTheDocument();
  });
});
