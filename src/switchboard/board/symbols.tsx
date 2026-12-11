import type { ReactNode } from 'react';
import { deviceParamSummary, kindMeta } from '../model/catalog';
import { circuitMap, truncateLabel } from '../model/rules';
import type { BoardProject, DeviceItem } from '../model/types';
import {
  DEVICE_HEIGHT_MM,
  ENCLOSURE_PAD_MM,
  LEGEND_HEADER_MM,
  LEGEND_ROW_MM,
  MODULE_MM,
  RAIL_HEIGHT_MM,
  LABEL_STRIP_MM,
  computeLayout,
} from './geometry';
import type { BoardTheme } from './theme';

function Lever({
  x,
  y,
  color,
  on = true,
}: {
  x: number;
  y: number;
  color: string;
  on?: boolean;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={4}
      height={14}
      rx={1}
      fill={color}
      opacity={on ? 1 : 0.4}
      transform={on ? undefined : `rotate(25 ${x + 2} ${y + 14})`}
    />
  );
}

function DeviceShell({
  widthMm,
  theme,
  accent,
  children,
  selected,
}: {
  widthMm: number;
  theme: BoardTheme;
  accent: string;
  children?: ReactNode;
  selected?: boolean;
}) {
  return (
    <g>
      <rect
        x={0.4}
        y={0.4}
        width={widthMm - 0.8}
        height={DEVICE_HEIGHT_MM - 0.8}
        rx={1.2}
        fill={theme.deviceBody}
        stroke={selected ? theme.selection : theme.deviceStroke}
        strokeWidth={selected ? 0.9 : 0.45}
      />
      <rect x={0.4} y={0.4} width={widthMm - 0.8} height={4} fill={accent} opacity={0.85} />
      {children}
    </g>
  );
}

export function DeviceSymbol({
  device,
  theme,
  selected,
}: {
  device: DeviceItem;
  theme: BoardTheme;
  selected?: boolean;
}) {
  const w = device.widthModules * MODULE_MM;
  const meta = kindMeta(device.kind);
  const accent = device.customColor ?? meta.accent;
  const poles = device.poles ?? 1;
  const summary = deviceParamSummary(device);

  switch (device.kind) {
    case 'mcb':
    case 'switch':
    case 'rcbo': {
      const leverColor = device.kind === 'switch' ? '#f97316' : '#22c55e';
      const levers = Array.from({ length: Math.min(poles, device.widthModules) }, (_, i) => {
        const cx = (i + 0.5) * (w / Math.min(poles, device.widthModules));
        return <Lever key={i} x={cx - 2} y={18} color={leverColor} />;
      });
      return (
        <DeviceShell widthMm={w} theme={theme} accent={accent} selected={selected}>
          {levers}
          {device.kind === 'rcbo' ? (
            <circle cx={w - 5} cy={28} r={2.2} fill="#06b6d4" stroke={theme.deviceStroke} strokeWidth={0.3} />
          ) : null}
          <text
            x={w / 2}
            y={48}
            textAnchor="middle"
            fontSize={5.5}
            fontFamily="system-ui,sans-serif"
            fontWeight={700}
            fill={theme.deviceText}
          >
            {device.kind === 'mcb'
              ? `${device.curve ?? ''}${device.currentA ?? ''}`
              : device.kind === 'switch'
                ? `${device.currentA ?? ''}A`
                : `${device.curve ?? ''}${device.currentA ?? ''}`}
          </text>
          <text
            x={w / 2}
            y={56}
            textAnchor="middle"
            fontSize={3.8}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.75}
          >
            {device.kind === 'rcbo'
              ? `${device.sensitivityMa ?? ''}mA`
              : `${poles}P`}
          </text>
          <text
            x={w / 2}
            y={78}
            textAnchor="middle"
            fontSize={3.2}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.55}
          >
            {meta.shortLabel}
          </text>
        </DeviceShell>
      );
    }
    case 'rcd': {
      const levers = Array.from({ length: Math.min(2, device.widthModules) }, (_, i) => {
        const cx = ((i + 0.5) * w) / Math.min(2, device.widthModules);
        return <Lever key={i} x={cx - 2} y={18} color="#22c55e" />;
      });
      return (
        <DeviceShell widthMm={w} theme={theme} accent={accent} selected={selected}>
          {levers}
          <circle cx={w / 2} cy={40} r={4} fill="#3b82f6" stroke={theme.deviceStroke} strokeWidth={0.35} />
          <text
            x={w / 2}
            y={42}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={3.5}
            fontFamily="system-ui,sans-serif"
            fontWeight={700}
            fill="#fff"
          >
            T
          </text>
          <text
            x={w / 2}
            y={55}
            textAnchor="middle"
            fontSize={4.5}
            fontFamily="system-ui,sans-serif"
            fontWeight={700}
            fill={theme.deviceText}
          >
            {device.sensitivityMa ?? ''}mA
          </text>
          <text
            x={w / 2}
            y={62}
            textAnchor="middle"
            fontSize={3.5}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.7}
          >
            {device.currentA ?? ''}A typ {device.rcdType ?? ''}
          </text>
          <text
            x={w / 2}
            y={78}
            textAnchor="middle"
            fontSize={3.2}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.55}
          >
            RCD {poles}P
          </text>
        </DeviceShell>
      );
    }
    case 'phase_light': {
      const three = (device.phaseLightVariant ?? '1') === '3';
      const colors = three ? ['#ef4444', '#eab308', '#22c55e'] : ['#eab308'];
      return (
        <DeviceShell widthMm={w} theme={theme} accent={accent} selected={selected}>
          {colors.map((c, i) => (
            <circle
              key={c}
              cx={w / 2}
              cy={22 + i * 16}
              r={5}
              fill={c}
              stroke={theme.deviceStroke}
              strokeWidth={0.4}
            />
          ))}
          <text
            x={w / 2}
            y={78}
            textAnchor="middle"
            fontSize={3.2}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.55}
          >
            {three ? 'L1 L2 L3' : 'L'}
          </text>
        </DeviceShell>
      );
    }
    case 'spd':
      return (
        <DeviceShell widthMm={w} theme={theme} accent={accent} selected={selected}>
          <path
            d={`M ${w / 2 - 3} 22 L ${w / 2 + 1} 40 L ${w / 2 - 1} 40 L ${w / 2 + 3} 58`}
            fill="none"
            stroke="#a855f7"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <text
            x={w / 2}
            y={70}
            textAnchor="middle"
            fontSize={4}
            fontFamily="system-ui,sans-serif"
            fontWeight={700}
            fill={theme.deviceText}
          >
            {device.spdClass ?? 'T2'}
          </text>
          <text
            x={w / 2}
            y={78}
            textAnchor="middle"
            fontSize={3.2}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.55}
          >
            SPD
          </text>
        </DeviceShell>
      );
    case 'dist_block':
      return (
        <DeviceShell widthMm={w} theme={theme} accent={accent} selected={selected}>
          {Array.from({ length: device.widthModules }, (_, i) => (
            <rect
              key={i}
              x={2 + i * MODULE_MM}
              y={20}
              width={MODULE_MM - 4}
              height={40}
              rx={0.8}
              fill="#cbd5e1"
              stroke={theme.deviceStroke}
              strokeWidth={0.35}
            />
          ))}
          <text
            x={w / 2}
            y={72}
            textAnchor="middle"
            fontSize={4}
            fontFamily="system-ui,sans-serif"
            fontWeight={700}
            fill={theme.deviceText}
          >
            {device.currentA ?? ''}A
          </text>
        </DeviceShell>
      );
    case 'blank':
      return (
        <g>
          <rect
            x={0.4}
            y={0.4}
            width={w - 0.8}
            height={DEVICE_HEIGHT_MM - 0.8}
            rx={1}
            fill="#94a3b8"
            fillOpacity={0.35}
            stroke={selected ? theme.selection : theme.deviceStroke}
            strokeWidth={selected ? 0.9 : 0.4}
            strokeDasharray="2 1.5"
          />
          <text
            x={w / 2}
            y={DEVICE_HEIGHT_MM / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={4}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.5}
          >
            {device.widthModules}M
          </text>
        </g>
      );
    case 'custom':
      return (
        <DeviceShell widthMm={w} theme={theme} accent={accent} selected={selected}>
          <text
            x={w / 2}
            y={40}
            textAnchor="middle"
            fontSize={6}
            fontFamily="system-ui,sans-serif"
            fontWeight={700}
            fill={theme.deviceText}
          >
            {device.symbolTag || meta.shortLabel}
          </text>
          <text
            x={w / 2}
            y={52}
            textAnchor="middle"
            fontSize={3.5}
            fontFamily="system-ui,sans-serif"
            fill={theme.deviceText}
            opacity={0.7}
          >
            {truncateLabel(summary, 14)}
          </text>
        </DeviceShell>
      );
  }
}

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
          const line = `${n}.  ${pos}  ${deviceParamSummary(d)}  —  ${d.label || '(bez opisu)'}`;
          return (
            <text
              key={d.id}
              x={ENCLOSURE_PAD_MM}
              y={LEGEND_HEADER_MM + (i + 1) * LEGEND_ROW_MM}
              fontSize={3.4}
              fontFamily="system-ui,sans-serif"
              fill={theme.legendText}
            >
              {line.length > 110 ? line.slice(0, 109) + '…' : line}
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
