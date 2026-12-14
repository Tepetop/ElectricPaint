import {
  CURVES,
  DIST_CURRENTS,
  MCB_CURRENTS,
  RCBO_CURRENTS,
  RCD_CURRENTS,
  RCD_TYPES,
  SENSITIVITIES,
  SPD_CLASSES,
  SWITCH_CURRENTS,
  canEditWidth,
  kindMeta,
  polesOptions,
  widthRange,
} from "../model/catalog";
import type { ProjectAction } from "../model/reducer";
import { findFirstFreeSlot, placeWithNewWidth } from "../model/rules";
import { ModelPicker } from "./ModelPicker";
import type {
  BoardProject,
  Curve,
  DeviceItem,
  PoleCount,
  RcdType,
  SpdClass,
} from "../model/types";

interface InspectorProps {
  project: BoardProject;
  selectedId: string | null;
  pending: DeviceItem | null;
  onPendingModel: (modelId?: string) => void;
  onCancelPending: () => void;
  dispatch: (action: ProjectAction) => void;
}

export function Inspector({ project, selectedId, pending, onPendingModel, onCancelPending, dispatch }: InspectorProps) {
  const device = project.devices.find((d) => d.id === selectedId) ?? null;

  if (pending) {
    return (
      <aside className="sb-inspector">
        <h2>{kindMeta(pending.kind).label}</h2>
        <ModelPicker
          key={`pending-${pending.kind}-${pending.modelId}`}
          device={pending}
          canFit={width => !!findFirstFreeSlot(project, width)}
          onChange={onPendingModel}
        />
        <p className="sb-inspector-summary">
          {findFirstFreeSlot(project, pending.widthModules)
            ? "Kliknij na szynie, aby wstawić aparat."
            : "Brak wolnego miejsca na szynie."}
        </p>
        <button type="button" onClick={onCancelPending}>Anuluj</button>
      </aside>
    );
  }

  if (!device) {
    return (
      <aside className="sb-inspector">
        <h2>Właściwości</h2>
        <p className="sb-inspector-empty">Zaznacz aparat na planszy</p>
      </aside>
    );
  }

  const meta = kindMeta(device.kind);
  const patch = (p: Partial<DeviceItem>) =>
    dispatch({ type: "UPDATE_DEVICE", id: device.id, patch: p });

  const canWidth = (w: number) =>
    !!placeWithNewWidth(project, device, w) || w === device.widthModules;

  return (
    <aside className="sb-inspector">
      <h2>{meta.label}</h2>
      <ModelPicker
        key={`${device.id}-${device.modelId}`}
        device={device}
        canFit={canWidth}
        onChange={modelId => patch({ modelId })}
      />

      <label className="sb-insp-field">
        Opis obwodu
        <input
          value={device.label}
          onChange={(e) => patch({ label: e.target.value })}
          placeholder="np. Gniazda kuchnia"
          aria-label="Opis obwodu"
        />
      </label>

      <label className="sb-insp-field">
        Oznaczenie
        <input
          value={device.symbolTag ?? ""}
          onChange={(e) => patch({ symbolTag: e.target.value })}
          placeholder="np. Q1"
        />
      </label>

      {device.modelId ? (
        <button type="button" onClick={() => patch({ modelId: undefined })}>
          Odłącz model i edytuj parametry
        </button>
      ) : (
        <ManualParameters device={device} project={project} patch={patch} canWidth={canWidth} />
      )}

      <div className="sb-insp-actions">
        <button
          type="button"
          onClick={() => dispatch({ type: "DUPLICATE_DEVICE", id: device.id })}
          title="Ctrl+D"
        >
          Duplikuj
        </button>
        <button
          type="button"
          className="danger"
          onClick={() => dispatch({ type: "DELETE_DEVICE", id: device.id })}
          title="Delete"
        >
          Usuń
        </button>
      </div>
    </aside>
  );
}

function ManualParameters({ device, project, patch, canWidth }: {
  device: DeviceItem;
  project: BoardProject;
  patch: (p: Partial<DeviceItem>) => void;
  canWidth: (w: number) => boolean;
}) {
  const polesList = polesOptions(device.kind);
  const wr = widthRange(device.kind);

  const widthChoices = Array.from(
    { length: wr.max - wr.min + 1 },
    (_, i) => wr.min + i,
  ).filter((w) => {
    if (device.kind === "rcbo" && device.poles === 2) return w === 1 || w === 2;
    if (device.kind === "rcbo" && device.poles === 4) return w === 4;
    return true;
  });

  return (
    <>
      {polesList.length > 0 ? (
        <label className="sb-insp-field">
          Bieguny
          <select
            value={device.poles ?? polesList[0]}
            onChange={(e) => patch({ poles: Number(e.target.value) as PoleCount })}
          >
            {polesList.map((p) => {
              const disabled =
                p !== device.poles &&
                !placeWithNewWidth(
                  project,
                  { ...device, poles: p },
                  device.kind === "rcbo" && p === 2 ? (device.widthModules === 1 ? 1 : 2) : p,
                );
              return (
                <option key={p} value={p} disabled={disabled}>
                  {p}P{disabled ? " (brak miejsca)" : ""}
                </option>
              );
            })}
          </select>
        </label>
      ) : null}

      {canEditWidth(device.kind) ? (
        <label className="sb-insp-field">
          Szerokość (moduły)
          <select
            value={device.widthModules}
            onChange={(e) => patch({ widthModules: Number(e.target.value) })}
          >
            {widthChoices.map((w) => (
              <option key={w} value={w} disabled={!canWidth(w)}>
                {w}M{!canWidth(w) ? " (brak miejsca)" : ""}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {device.kind === "mcb" || device.kind === "rcbo" ? (
        <label className="sb-insp-field">
          Charakterystyka
          <select
            value={device.curve ?? "B"}
            onChange={(e) => patch({ curve: e.target.value as Curve })}
          >
            {(device.kind === "rcbo" ? (["B", "C"] as Curve[]) : CURVES).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {device.kind === "mcb" ? (
        <CurrentSelect
          value={device.currentA ?? 16}
          options={MCB_CURRENTS}
          onChange={(v) => patch({ currentA: v })}
        />
      ) : null}
      {device.kind === "rcd" ? (
        <CurrentSelect
          value={device.currentA ?? 40}
          options={RCD_CURRENTS}
          onChange={(v) => patch({ currentA: v })}
        />
      ) : null}
      {device.kind === "rcbo" ? (
        <CurrentSelect
          value={device.currentA ?? 16}
          options={RCBO_CURRENTS}
          onChange={(v) => patch({ currentA: v })}
        />
      ) : null}
      {device.kind === "switch" ? (
        <CurrentSelect
          value={device.currentA ?? 63}
          options={SWITCH_CURRENTS}
          onChange={(v) => patch({ currentA: v })}
        />
      ) : null}
      {device.kind === "dist_block" ? (
        <CurrentSelect
          value={device.currentA ?? 100}
          options={DIST_CURRENTS}
          onChange={(v) => patch({ currentA: v })}
        />
      ) : null}

      {device.kind === "rcd" || device.kind === "rcbo" ? (
        <>
          <label className="sb-insp-field">
            Czułość
            <select
              value={device.sensitivityMa ?? 30}
              onChange={(e) =>
                patch({ sensitivityMa: Number(e.target.value) as 30 | 100 | 300 })
              }
            >
              {SENSITIVITIES.map((s) => (
                <option key={s} value={s}>
                  {s} mA
                </option>
              ))}
            </select>
          </label>
          <label className="sb-insp-field">
            Typ RCD
            <select
              value={device.rcdType ?? "A"}
              onChange={(e) => patch({ rcdType: e.target.value as RcdType })}
            >
              {(device.kind === "rcbo" ? (["AC", "A"] as RcdType[]) : RCD_TYPES).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}

      {device.kind === "spd" ? (
        <label className="sb-insp-field">
          Klasa
          <select
            value={device.spdClass ?? "T2"}
            onChange={(e) => patch({ spdClass: e.target.value as SpdClass })}
          >
            {SPD_CLASSES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {device.kind === "phase_light" ? (
        <label className="sb-insp-field">
          Wariant
          <select
            value={device.phaseLightVariant ?? "1"}
            onChange={(e) =>
              patch({ phaseLightVariant: e.target.value as "1" | "3" })
            }
          >
            <option value="1">1 lampka (L)</option>
            <option value="3">3 lampki (L1/L2/L3)</option>
          </select>
        </label>
      ) : null}

      {device.kind === "custom" ? (
        <label className="sb-insp-field">
          Kolor akcentu
          <input
            type="color"
            value={device.customColor ?? "#ec4899"}
            onChange={(e) => patch({ customColor: e.target.value })}
          />
        </label>
      ) : null}

    </>
  );
}

function CurrentSelect({
  value,
  options,
  onChange,
}: {
  value: number;
  options: readonly number[];
  onChange: (v: number) => void;
}) {
  return (
    <label className="sb-insp-field">
      Prąd
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((a) => (
          <option key={a} value={a}>
            {a} A
          </option>
        ))}
      </select>
    </label>
  );
}
