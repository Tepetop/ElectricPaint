import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import {
  boardSizePx,
  computeLayout,
  DEVICE_HEIGHT_MM,
  fitBoardView,
  MODULE_MM,
  PX_PER_MM,
} from "./board/geometry";
import { SwitchboardWorkspace } from "./SwitchboardWorkspace";
import { dispatchBoard, getBoardState, resetBoardForTests } from "./state/boardStore";

const clientWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
const clientHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");

function mockBoardViewport(width: number, height: number) {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return (this as HTMLElement).classList.contains("sb-board-viewport") ? width : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get() {
      return (this as HTMLElement).classList.contains("sb-board-viewport") ? height : 0;
    },
  });
}

function mockBoardSvg(container: HTMLElement) {
  const state = getBoardState();
  const svg = container.querySelector(".board-svg") as SVGSVGElement;
  const size = boardSizePx(state.history.present);
  svg.getBoundingClientRect = () =>
    ({
      left: state.pan.x,
      top: state.pan.y,
      width: size.width * state.scale,
      height: size.height * state.scale,
      right: state.pan.x + size.width * state.scale,
      bottom: state.pan.y + size.height * state.scale,
      x: state.pan.x,
      y: state.pan.y,
      toJSON() {
        return {};
      },
    }) as DOMRect;
  return svg;
}

function emptyModulePoint(row: number, startModule: number) {
  const state = getBoardState();
  const layout = computeLayout(state.history.present);
  const xMm = layout.moduleX(startModule) + MODULE_MM / 2;
  const yMm = layout.deviceY(row) + DEVICE_HEIGHT_MM / 2;
  return {
    clientX: state.pan.x + xMm * PX_PER_MM * state.scale,
    clientY: state.pan.y + yMm * PX_PER_MM * state.scale,
  };
}

function clickBoard(target: Element, point: { clientX: number; clientY: number }) {
  const init = { bubbles: true, cancelable: true, button: 0, ...point };
  fireEvent(target, new MouseEvent("pointerdown", init));
  fireEvent(target, new MouseEvent("pointerup", init));
}

describe("SwitchboardWorkspace", () => {
  afterEach(() => {
    cleanup();
    resetBoardForTests();
    if (clientWidthDesc) Object.defineProperty(HTMLElement.prototype, "clientWidth", clientWidthDesc);
    if (clientHeightDesc) Object.defineProperty(HTMLElement.prototype, "clientHeight", clientHeightDesc);
  });

  it("pokazuje samą rozdzielnicę bez katalogu i filtrów", () => {
    render(<SwitchboardWorkspace active />);
    expect(screen.queryByRole("heading", { name: "Katalog" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Wybór aparatu" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Producent" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Właściwości" })).toBeNull();
    expect(screen.getByRole("button", { name: "Dopasuj" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eksport" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Legenda" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Zapisz jako" })).toBeNull();
    expect(screen.queryByRole("button", { name: "PDF" })).toBeNull();
  });

  it("chowa Zapisz jako w menu Plik i eksport SVG/PNG w menu Eksport", async () => {
    const user = userEvent.setup();
    render(<SwitchboardWorkspace active />);

    await user.click(screen.getByRole("button", { name: "Plik" }));
    expect(screen.getByRole("menuitem", { name: "Zapisz jako" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Eksport" }));
    expect(screen.getByRole("menuitem", { name: "SVG" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "PNG" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /PDF/ })).toBeNull();
  });

  it("pozwala wpisać z klawiatury liczbę modułów i rzędów", async () => {
    const user = userEvent.setup();
    render(<SwitchboardWorkspace active />);
    const modules = screen.getByRole("spinbutton", { name: "Moduły" });
    const rows = screen.getByRole("spinbutton", { name: "Rzędy" });

    await user.clear(modules);
    await user.type(modules, "1");
    expect(getBoardState().history.present.modulesPerRow).toBe(12);
    await user.type(modules, "8");
    expect(modules).toHaveValue(18);
    expect(getBoardState().history.present.modulesPerRow).toBe(18);

    await user.clear(rows);
    await user.type(rows, "6");
    expect(rows).toHaveValue(6);
    expect(getBoardState().history.present.rows).toBe(6);

    fireEvent.change(modules, { target: { value: "19" } });
    expect(getBoardState().history.present.modulesPerRow).toBe(19);

    await user.clear(modules);
    await user.type(modules, "99");
    await user.tab();
    expect(getBoardState().history.present.modulesPerRow).toBe(36);
    expect(modules).toHaveValue(36);
  });

  it("otwiera filtry po kliknięciu pustej szyny i wstawia wybrany aparat", async () => {
    const user = userEvent.setup();
    const { container } = render(<SwitchboardWorkspace active />);
    const svg = mockBoardSvg(container);
    clickBoard(svg, emptyModulePoint(0, 0));

    expect(screen.getByRole("heading", { name: "Wybór aparatu" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Kategoria urządzenia" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Producent" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nazwa, seria, model" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Załaduj więcej" })).toBeInTheDocument();

    await user.selectOptions(screen.getByRole("combobox", { name: "Kategoria urządzenia" }), "mcb");
    await user.selectOptions(screen.getByRole("combobox", { name: "Producent" }), "Hager");
    await user.type(screen.getByRole("textbox", { name: "Nazwa, seria, model" }), "B16 1p");
    await user.click(screen.getByRole("button", { name: /MBN116E/ }));

    const device = getBoardState().history.present.devices[0]!;
    expect(device.modelId).toBe("MBN116E");
    expect(device.row).toBe(0);
    expect(device.startModule).toBe(0);
    expect(screen.getByRole("heading", { name: "Wyłącznik nadprądowy" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Wybór aparatu" })).toBeNull();
  });

  it("pokazuje właściwości i pozwala edytować opis zaznaczonego aparatu", async () => {
    const user = userEvent.setup();
    dispatchBoard({ type: "ADD_DEVICE", kind: "mcb", row: 0, startModule: 0 });
    render(<SwitchboardWorkspace active />);

    expect(screen.queryByRole("heading", { name: "Katalog" })).toBeNull();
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

  it("filtruje modele, blokuje kolizję i pozwala wrócić do edycji ręcznej", async () => {
    const user = userEvent.setup();
    dispatchBoard({ type: "ADD_DEVICE", kind: "mcb", row: 0, startModule: 2 });
    dispatchBoard({ type: "ADD_DEVICE", kind: "rcd", row: 0, startModule: 0 });
    const { container } = render(<SwitchboardWorkspace active />);
    await user.selectOptions(screen.getByRole("combobox", { name: "Producent" }), "Hager");
    expect(screen.getByRole("option", { name: /CDA440J.*brak miejsca/ })).toBeDisabled();
    expect(screen.queryByRole("option", { name: /MBN116E|A9Z21240/ })).toBeNull();
    await user.selectOptions(screen.getByRole("combobox", { name: "Model" }), "CDA263J");
    expect(container.querySelector(".board-svg [data-model='CDA263J']")).toHaveTextContent("63A");
    expect(screen.queryByRole("combobox", { name: "Prąd" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /Odłącz model/ }));
    expect(screen.getByRole("combobox", { name: "Prąd" })).toHaveValue("63");
    expect(container.querySelector(".board-svg [data-model]")).toBeNull();
  });

  it("dopasowuje i centruje rozdzielnicę przy otwarciu", () => {
    mockBoardViewport(800, 600);
    render(<SwitchboardWorkspace active />);
    const state = getBoardState();
    const expected = fitBoardView({ width: 800, height: 600 }, boardSizePx(state.history.present));
    expect(expected).not.toBeNull();
    expect(state.needsFit).toBe(false);
    expect(state.scale).toBeCloseTo(expected!.scale);
    expect(state.pan.x).toBeCloseTo(expected!.pan.x);
    expect(state.pan.y).toBeCloseTo(expected!.pan.y);
  });

  it("zachowuje widok po ukryciu i ponownym pokazaniu", () => {
    mockBoardViewport(800, 600);
    const { rerender } = render(<SwitchboardWorkspace active />);
    const fitted = getBoardState();
    rerender(<SwitchboardWorkspace active={false} />);
    rerender(<SwitchboardWorkspace active />);
    expect(getBoardState().scale).toBeCloseTo(fitted.scale);
    expect(getBoardState().pan).toEqual(fitted.pan);
    expect(getBoardState().needsFit).toBe(false);
  });

  it("zostawia wybór aparatu po przełączeniu legendy i zamyka menu Escape bez odznaczania", async () => {
    const user = userEvent.setup();
    const { container } = render(<SwitchboardWorkspace active />);
    const svg = mockBoardSvg(container);
    clickBoard(svg, emptyModulePoint(0, 0));
    expect(screen.getByRole("heading", { name: "Wybór aparatu" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Legenda" }));
    expect(screen.getByRole("heading", { name: "Wybór aparatu" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Eksport" }));
    expect(screen.getByRole("menuitem", { name: "SVG" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menuitem", { name: "SVG" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Wybór aparatu" })).toBeInTheDocument();
  });

  it("dopasowuje widok przyciskiem Dopasuj po zmianie skali", async () => {
    const user = userEvent.setup();
    mockBoardViewport(800, 600);
    render(<SwitchboardWorkspace active />);
    const fitted = getBoardState();
    await user.click(screen.getByRole("button", { name: "Powiększ" }));
    expect(getBoardState().scale).toBeGreaterThan(fitted.scale);
    await user.click(screen.getByRole("button", { name: "Dopasuj" }));
    const expected = fitBoardView({ width: 800, height: 600 }, boardSizePx(getBoardState().history.present));
    expect(getBoardState().scale).toBeCloseTo(expected!.scale);
    expect(getBoardState().pan.x).toBeCloseTo(expected!.pan.x);
    expect(getBoardState().pan.y).toBeCloseTo(expected!.pan.y);
  });

  it("przybliża kółkiem względem kursora", () => {
    mockBoardViewport(800, 600);
    const { container } = render(<SwitchboardWorkspace active />);
    const viewport = container.querySelector(".sb-board-viewport") as HTMLElement;
    viewport.getBoundingClientRect = () =>
      ({
        left: 10,
        top: 20,
        width: 800,
        height: 600,
        right: 810,
        bottom: 620,
        x: 10,
        y: 20,
        toJSON() {
          return {};
        },
      }) as DOMRect;

    const before = getBoardState();
    const point = { x: 250, y: 180 };
    const world = {
      x: (point.x - before.pan.x) / before.scale,
      y: (point.y - before.pan.y) / before.scale,
    };
    fireEvent.wheel(viewport, {
      deltaY: -100,
      clientX: 10 + point.x,
      clientY: 20 + point.y,
    });
    const after = getBoardState();
    expect(after.scale).toBeGreaterThan(before.scale);
    expect(after.pan.x + world.x * after.scale).toBeCloseTo(point.x);
    expect(after.pan.y + world.y * after.scale).toBeCloseTo(point.y);
  });
});
