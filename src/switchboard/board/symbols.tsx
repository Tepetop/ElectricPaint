import { deviceParamSummary } from '../model/catalog';
import { findModel } from '../model/models';
import { circuitMap, truncateLabel } from '../model/rules';
import type { BoardProject, DeviceItem } from '../model/types';
import {
  ENCLOSURE_PAD_MM,
  LEGEND_HEADER_MM,
  LEGEND_ROW_MM,
  MODULE_MM,
  RAIL_HEIGHT_MM,
  LABEL_STRIP_MM,
  computeLayout,
} from './geometry';
import type { BoardTheme } from './theme';

export function RailSymbol({
  modules,
  x,
  y,
  theme,
}: {
  modules: number;
  x: number;
  y: number;
  theme: BoardTheme;
}) {
  const w = modules * MODULE_MM;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect x={0} y={0} width={w} height={RAIL_HEIGHT_MM} rx={0.5} fill={theme.rail} />
      {Array.from({ length: modules }, (_, i) => (
        <circle
          key={i}
          cx={(i + 0.5) * MODULE_MM}
          cy={RAIL_HEIGHT_MM / 2}
          r={1.1}
          fill={theme.railHole}
        />
      ))}
    </g>
  );
}

export function LabelStrip({
  devices,
  numbers,
  row,
  modulesPerRow,
  x,
  y,
  theme,
}: {
  devices: DeviceItem[];
  numbers: Map<string, number>;
  row: number;
  modulesPerRow: number;
  x: number;
  y: number;
  theme: BoardTheme;
}) {
  const rowDevices = devices
    .filter((d) => d.row === row)
    .sort((a, b) => a.startModule - b.startModule);

  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={0}
        y={0}
        width={modulesPerRow * MODULE_MM}
        height={LABEL_STRIP_MM}
        fill={theme.labelStripBg}
        stroke={theme.labelStripStroke}
        strokeWidth={0.35}
      />
      {Array.from({ length: modulesPerRow }, (_, i) => (
        <line
          key={i}
          x1={i * MODULE_MM}
          y1={0}
          x2={i * MODULE_MM}
          y2={LABEL_STRIP_MM}
          stroke={theme.moduleTick}
          strokeWidth={0.25}
        />
      ))}
      {rowDevices.map((d) => {
        const num = numbers.get(d.id);
        const text =
          d.kind === 'blank'
            ? ''
            : [num !== undefined ? String(num) : '', d.symbolTag, truncateLabel(d.label, 10)]
                .filter(Boolean)
                .join(' · ');
        return (
          <g key={d.id}>
            <rect
              x={d.startModule * MODULE_MM + 0.3}
              y={0.3}
              width={d.widthModules * MODULE_MM - 0.6}
              height={LABEL_STRIP_MM - 0.6}
              fill="transparent"
              stroke={theme.labelStripStroke}
              strokeWidth={0.25}
            />
            {text ? (
              <text
                x={d.startModule * MODULE_MM + (d.widthModules * MODULE_MM) / 2}
                y={LABEL_STRIP_MM / 2 + 1.2}
                textAnchor="middle"
                fontSize={3.4}
                fontFamily="system-ui,sans-serif"
                fill={theme.labelText}
              >
                {text}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

export function LegendBlock({
  project,
  theme,
  y,
}: {
  project: BoardProject;
  theme: BoardTheme;
  y: number;
}) {
  const numbers = circuitMap(project);
  const rows = [...project.devices]
    .filter((d) => d.kind !== 'blank')
    .sort((a, b) => a.row - b.row || a.startModule - b.startModule);

  const width = project.modulesPerRow * MODULE_MM + ENCLOSURE_PAD_MM * 2;

  return (
    <g transform={`translate(0, ${y})`}>
      <text
        x={ENCLOSURE_PAD_MM}
        y={LEGEND_HEADER_MM - 2}
        fontSize={4.5}
        fontFamily="system-ui,sans-serif"
        fontWeight={700}
        fill={theme.legendText}
      >
        Legenda obwodów
      </text>
      {rows.length === 0 ? (
        <text
          x={ENCLOSURE_PAD_MM}
          y={LEGEND_HEADER_MM + LEGEND_ROW_MM}
          fontSize={3.5}
          fontFamily="system-ui,sans-serif"
          fill={theme.legendText}
          opacity={0.6}
        >
          Brak aparatów
        </text>
      ) : (
        rows.map((d, i) => {
          const n = numbers.get(d.id) ?? i + 1;
          const pos = `R${d.row + 1}.M${d.startModule + 1}`;
          const model = findModel(d.modelId);
          const product = model ? `${model.manufacturer} ${d.modelId} · ` : '';
          const line = `${n}.  ${pos}  ${product}${deviceParamSummary(d)}  —  ${d.label || '(bez opisu)'}`;
          return (
            <text
              key={d.id}
              x={ENCLOSURE_PAD_MM}
              y={LEGEND_HEADER_MM + (i + 1) * LEGEND_ROW_MM}
              fontSize={3.4}
              fontFamily="system-ui,sans-serif"
              fill={theme.legendText}
            >
              {truncateLabel(line, Math.floor(project.modulesPerRow * MODULE_MM / 2))}
            </text>
          );
        })
      )}
      <line
        x1={ENCLOSURE_PAD_MM}
        y1={LEGEND_HEADER_MM}
        x2={width - ENCLOSURE_PAD_MM}
        y2={LEGEND_HEADER_MM}
        stroke={theme.legendLine}
        strokeWidth={0.3}
      />
    </g>
  );
}

export function EnclosureFrame({
  project,
  theme,
}: {
  project: BoardProject;
  theme: BoardTheme;
}) {
  const layout = computeLayout(project);
  return (
    <rect
      x={0.5}
      y={0.5}
      width={layout.enclosureWidthMm - 1}
      height={layout.enclosureHeightMm - 1}
      fill={theme.enclosureFill}
      stroke={theme.enclosureStroke}
      strokeWidth={0.8}
      strokeDasharray="4 2"
      rx={2}
    />
  );
}
