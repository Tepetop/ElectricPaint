import { describe, expect, it } from "vitest";
import {
  catalogPickerItems,
  filterPickerItems,
  PICKER_PAGE_SIZE,
  pickerManufacturers,
} from "./picker";

describe("katalog wyboru aparatów", () => {
  const items = catalogPickerItems("1F");

  it("filtruje po kategorii, producencie i słowach kluczowych B16 oraz 1p", () => {
    const mcb = filterPickerItems(items, { kind: "mcb", manufacturer: "", query: "" });
    expect(mcb.length).toBeGreaterThan(PICKER_PAGE_SIZE);
    expect(mcb.every((item) => item.kind === "mcb")).toBe(true);

    const hager = filterPickerItems(items, { kind: "mcb", manufacturer: "Hager", query: "" });
    expect(hager.every((item) => item.manufacturer === "Hager")).toBe(true);
    expect(pickerManufacturers(items, "blank")).toEqual([]);
    expect(pickerManufacturers(items, "mcb")).toEqual(["Hager", "Schneider Electric"]);
    expect(pickerManufacturers(items, "dist_block")).toEqual([
      "Hager", "PAWBOL", "Phoenix Contact", "Schneider Electric",
    ]);
    const pawbol = filterPickerItems(items, { kind: "dist_block", manufacturer: "PAWBOL", query: "E.4150" });
    expect(pawbol.map((item) => item.modelId)).toEqual(["E.4150/N", "E.4150/SZ", "E.4150/Ż-Z"]);
    expect(pawbol.every((item) => item.summary.includes("1P") && item.summary.includes("160A"))).toBe(true);

    const b16 = filterPickerItems(items, { kind: "all", manufacturer: "", query: "B16, 1p" });
    expect(b16.length).toBeGreaterThan(0);
    expect(b16.every((item) => item.kind === "mcb" && item.summary.includes("B16") && item.summary.includes("1P"))).toBe(true);
    expect(b16.some((item) => item.modelId === "MBN116E")).toBe(true);
  });

  it("zostawia zaślepkę i aparat własny bez producenta", () => {
    const extras = filterPickerItems(items, { kind: "all", manufacturer: "", query: "" })
      .filter((item) => item.kind === "blank" || item.kind === "custom");
    expect(extras.map((item) => item.kind)).toEqual(["blank", "custom"]);
    expect(filterPickerItems(items, { kind: "blank", manufacturer: "Hager", query: "" })).toEqual([]);
  });
});
