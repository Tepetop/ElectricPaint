import {
  BREAKING_CAPACITIES,
  COIL_VOLTAGES,
  CONTACTOR_CONTACTS,
  CONTACTOR_CURRENTS,
  CURVES,
  DIN_SOCKET_TYPES,
  DIST_CURRENTS,
  FUSE_SIZES,
  FUSE_SWITCH_CURRENTS,
  MCB_CURRENTS,
  METER_CURRENTS,
  METER_PHASES,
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
import { placeWithNewWidth } from "../model/rules";
import { ModelPicker } from "./ModelPicker";
import type {
  BoardProject,
  BreakingCapacityKa,
  CoilVoltage,
  ContactorContacts,
  Curve,
  DeviceItem,
  DinSocketType,
  FuseSize,
  MeterPhases,
  PoleCount,
  RcdType,
  SpdClass,
} from "../model/types";

interface InspectorProps {
  project: BoardProject;
  selectedId: string | null;
  dispatch: (action: ProjectAction) => void;
}

export function Inspector({ project, selectedId, dispatch }: InspectorProps) {
  const device = project.devices.find((d) => d.id === selectedId) ?? null;

  if (!device) return null;

  const meta = kindMeta(device.kind);
  const patch = (p: Partial<DeviceItem>) =>
    dispatch({ type: "UPDATE_DEVICE", id: device.id, patch: p });

  const canWidth = (w: number) =>
    !!placeWithNewWidth(project, device, w) || w === device.widthModules;

  return (
    <aside className="sb-inspector">
      <h2 className="panel-title">{meta.label}</h2>
      <ModelPicker
        key={`${device.id}-${device.modelId}`}
        device={device}
        canFit={canWidth}
        onChange={modelId => patch({ modelId })}
      />

      <label className="field">
        Opis obwodu
        <input
          value={device.label}
          onChange={(e) => patch({ label: e.target.value })}
          placeholder="np. Gniazda kuchnia"
          aria-label="Opis obwodu"
        />
      </label>

      <label className="field">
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

      <div className="row sb-insp-actions">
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
        <label className="field">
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
        <label className="field">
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
        <>
          <label className="field">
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
          <label className="field">
            Zdolność zwarciowa
            <select
              value={device.breakingCapacityKa ?? 6}
              onChange={(e) =>
                patch({ breakingCapacityKa: Number(e.target.value) as BreakingCapacityKa })
              }
            >
              {BREAKING_CAPACITIES.map((ka) => (
                <option key={ka} value={ka}>
                  {ka} kA
                </option>
              ))}
            </select>
          </label>
        </>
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
      {device.kind === "fuse_switch" ? (
        <>
          <label className="field">
            Rozmiar wkładki
            <select
              value={device.fuseSize ?? "10x38"}
              onChange={(e) => patch({ fuseSize: e.target.value as FuseSize })}
            >
              {FUSE_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
          <CurrentSelect
            value={device.currentA ?? 32}
            options={FUSE_SWITCH_CURRENTS}
            onChange={(v) => patch({ currentA: v })}
          />
        </>
      ) : null}
      {device.kind === "contactor" ? (
        <>
          <CurrentSelect
            value={device.currentA ?? 25}
            options={CONTACTOR_CURRENTS}
            onChange={(v) => patch({ currentA: v })}
          />
          <label className="field">
            Układ styków
            <select
              value={device.contactConfig ?? "2Z"}
              onChange={(e) => patch({ contactConfig: e.target.value as ContactorContacts })}
            >
              {CONTACTOR_CONTACTS.map((cfg) => (
                <option key={cfg} value={cfg}>
                  {cfg}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Napięcie cewki
            <select
              value={device.coilVoltage ?? "230V AC"}
              onChange={(e) => patch({ coilVoltage: e.target.value as CoilVoltage })}
            >
              {COIL_VOLTAGES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
      {device.kind === "energy_meter" ? (
        <>
          <label className="field">
            Układ sieci
            <select
              value={device.meterPhases ?? "1F"}
              onChange={(e) => patch({ meterPhases: e.target.value as MeterPhases })}
            >
              {METER_PHASES.map((ph) => (
                <option key={ph} value={ph}>
                  {ph === "3F" ? "3-fazowy (3F)" : "1-fazowy (1F)"}
                </option>
              ))}
            </select>
          </label>
          <CurrentSelect
            value={device.currentA ?? 63}
            options={METER_CURRENTS}
            onChange={(v) => patch({ currentA: v })}
          />
        </>
      ) : null}
      {device.kind === "din_socket" ? (
        <label className="field">
          Standard gniazda
          <select
            value={device.socketType ?? "E"}
            onChange={(e) => patch({ socketType: e.target.value as DinSocketType })}
          >
            {DIN_SOCKET_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "E" ? "Typ E (z bolcem 2P+Z)" : "Typ F (Schuko)"}
              </option>
            ))}
          </select>
        </label>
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
          <label className="field">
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
          <label className="field">
            Typ RCD
            <select
              value={device.rcdType ?? "A"}
              onChange={(e) => patch({ rcdType: e.target.value as RcdType })}
            >
              {(device.kind === "rcbo" ? (["AC", "A", "F"] as RcdType[]) : RCD_TYPES).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}

      {device.kind === "spd" ? (
        <label className="field">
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
        <label className="field">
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
        <label className="field">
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
    <label className="field">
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
