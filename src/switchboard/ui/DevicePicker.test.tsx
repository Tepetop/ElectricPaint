import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyProject } from "../model/catalog";
import { DevicePicker } from "./DevicePicker";

describe("DevicePicker", () => {
  afterEach(() => cleanup());

  it("pokazuje 10 elementów i dokłada kolejne przez Załaduj więcej", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<DevicePicker project={emptyProject()} slot={{ row: 0, startModule: 0 }} onPick={onPick} />);

    expect(screen.getByRole("combobox", { name: "Kategoria urządzenia" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Producent" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nazwa, seria, model" })).toBeInTheDocument();
    expect(document.querySelectorAll(".sb-picker-item")).toHaveLength(10);

    await user.click(screen.getByRole("button", { name: "Załaduj więcej" }));
    expect(document.querySelectorAll(".sb-picker-item").length).toBeGreaterThan(10);
  });

  it("filtruje listę po kategorii, producencie, parametrach i wstawia wybrany model", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<DevicePicker project={emptyProject()} slot={{ row: 0, startModule: 0 }} onPick={onPick} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Kategoria urządzenia" }), "mcb");
    await user.selectOptions(screen.getByRole("combobox", { name: "Producent" }), "Hager");
    await user.selectOptions(screen.getByRole("combobox", { name: "Bieguny" }), "1");
    await user.selectOptions(screen.getByRole("combobox", { name: "Prąd" }), "16");
    await user.type(screen.getByRole("textbox", { name: "Nazwa, seria, model" }), "B16");
    const match = screen.getByRole("button", { name: /MBN116E/ });
    await user.click(match);
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ modelId: "MBN116E", kind: "mcb" }));
  });

  it("umożliwia wybór aparatów z nowych kategorii i nowych marek", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<DevicePicker project={emptyProject()} slot={{ row: 0, startModule: 0 }} onPick={onPick} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Kategoria urządzenia" }), "energy_meter");
    await user.selectOptions(screen.getByRole("combobox", { name: "Producent" }), "ABB");
    const meter = screen.getByRole("button", { name: /B23 112-100/ });
    await user.click(meter);
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ modelId: "B23 112-100", kind: "energy_meter" }));
  });
});
