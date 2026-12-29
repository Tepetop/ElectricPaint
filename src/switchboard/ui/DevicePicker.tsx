import { useEffect, useMemo, useState } from "react";
import { DeviceSymbol } from "../board/DeviceSymbol";
import { DEVICE_HEIGHT_MM, MODULE_MM } from "../board/geometry";
import { DARK_THEME } from "../board/theme";
import { KIND_META } from "../model/catalog";
import {
  catalogPickerItems,
  filterPickerItems,
  PICKER_PAGE_SIZE,
  pickerCurrents,
  pickerManufacturers,
  pickerPoles,
  type PickerItem,
} from "../model/picker";
import { canPlace } from "../model/rules";
import type { BoardProject, DeviceKind } from "../model/types";

interface DevicePickerProps {
  project: BoardProject;
  slot: { row: number; startModule: number };
  onPick: (item: PickerItem) => void;
}

export function DevicePicker({ project, slot, onPick }: DevicePickerProps) {
  const items = useMemo(() => catalogPickerItems(project.supply), [project.supply]);
  const [kind, setKind] = useState<DeviceKind | "all">("all");
  const [manufacturer, setManufacturer] = useState("");
  const [poles, setPoles] = useState<number | null>(null);
  const [currentA, setCurrentA] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PICKER_PAGE_SIZE);

  const manufacturers = useMemo(() => pickerManufacturers(items, kind), [items, kind]);
  const polesList = useMemo(() => pickerPoles(items, kind, manufacturer), [items, kind, manufacturer]);
  const currentsList = useMemo(
    () => pickerCurrents(items, kind, manufacturer, poles),
    [items, kind, manufacturer, poles],
  );
  const filtered = useMemo(
    () => filterPickerItems(items, { kind, manufacturer, query, poles, currentA }),
    [items, kind, manufacturer, query, poles, currentA],
  );
  const visible = filtered.slice(0, visibleCount);

  useEffect(() => {
    setVisibleCount(PICKER_PAGE_SIZE);
  }, [kind, manufacturer, poles, currentA, query]);

  useEffect(() => {
    if (manufacturer && !manufacturers.includes(manufacturer)) setManufacturer("");
  }, [manufacturer, manufacturers]);

  useEffect(() => {
    if (poles !== null && !polesList.includes(poles)) setPoles(null);
  }, [poles, polesList]);

  useEffect(() => {
    if (currentA !== null && !currentsList.includes(currentA)) setCurrentA(null);
  }, [currentA, currentsList]);

  const canFit = (item: PickerItem) =>
    canPlace(project, {
      ...item.device,
      id: "__picker__",
      row: slot.row,
      startModule: slot.startModule,
    });

  const showSubfilters = kind !== "all" && (polesList.length > 1 || currentsList.length > 1);

  return (
    <aside className="sb-picker">
      <h2 className="panel-title">Wybór aparatu</h2>
      <label className="field">
        Kategoria urządzenia
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as DeviceKind | "all")}
        >
          <option value="all">Wszystkie</option>
          {KIND_META.map((meta) => (
            <option key={meta.kind} value={meta.kind}>{meta.label}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Producent
        <select value={manufacturer} onChange={(e) => setManufacturer(e.target.value)}>
          <option value="">Wszyscy</option>
          {manufacturers.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
      </label>
      {showSubfilters ? (
        <div className="sb-picker-subfilters">
          {polesList.length > 1 ? (
            <label className="field">
              Bieguny
              <select
                value={poles ?? ""}
                onChange={(e) => setPoles(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Wszystkie</option>
                {polesList.map((p) => (
                  <option key={p} value={p}>{p}P</option>
                ))}
              </select>
            </label>
          ) : null}
          {currentsList.length > 1 ? (
            <label className="field">
              Prąd
              <select
                value={currentA ?? ""}
                onChange={(e) => setCurrentA(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Wszystkie</option>
                {currentsList.map((a) => (
                  <option key={a} value={a}>{a} A</option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
      <label className="field">
        Nazwa, seria, model
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="np. 1p, 3p, B16, 1M, T1+T2"
          aria-label="Nazwa, seria, model"
        />
      </label>
      <p className="sb-picker-count">
        Wyników: {filtered.length}
      </p>
      <ul className="sb-picker-list">
        {visible.map((item) => {
          const fits = canFit(item);
          return (
            <li key={item.key}>
              <button
                type="button"
                className="sb-picker-item"
                disabled={!fits}
                onClick={() => onPick(item)}
              >
                <svg
                  className="sb-picker-swatch"
                  aria-hidden="true"
                  viewBox={`0 0 ${item.device.widthModules * MODULE_MM} ${DEVICE_HEIGHT_MM}`}
                >
                  <DeviceSymbol device={item.device} theme={DARK_THEME} />
                </svg>
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {[item.manufacturer, item.series, item.summary, `${item.device.widthModules}M`]
                      .filter(Boolean)
                      .join(" · ")}
                    {fits ? "" : " · brak miejsca"}
                  </small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {filtered.length === 0 ? (
        <p className="legend">Brak elementów dla tych filtrów.</p>
      ) : null}
      {visibleCount < filtered.length ? (
        <button
          type="button"
          className="sb-picker-more"
          onClick={() => setVisibleCount((count) => count + PICKER_PAGE_SIZE)}
        >
          Załaduj więcej
        </button>
      ) : null}
    </aside>
  );
}
