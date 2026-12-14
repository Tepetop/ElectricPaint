import type { PointerEvent as ReactPointerEvent } from 'react';
import { circuitMap } from '../model/rules';
import type { BoardProject, DeviceItem } from '../model/types';
import {
  DEVICE_HEIGHT_MM,
  ENCLOSURE_PAD_MM,
  MODULE_MM,
  PX_PER_MM,
  computeLayout,
} from './geometry';
import { DeviceSymbol } from './DeviceSymbol';
import {
  EnclosureFrame,
  LabelStrip,
  LegendBlock,
  RailSymbol,
} from './symbols';
import type { BoardTheme } from './theme';

export interface GhostPreview {
  row: number;
  startModule: number;
  widthModules: number;
  ok: boolean;
}

interface BoardSceneProps {
  project: BoardProject;
  theme: BoardTheme;
  selectedId?: string | null;
  ghost?: GhostPreview | null;
  pending?: DeviceItem | null;
  interactive?: boolean;
  onDevicePointerDown?: (id: string, e: ReactPointerEvent) => void;
  onBackgroundPointerDown?: (e: ReactPointerEvent) => void;
}

export function BoardScene({
  project,
  theme,
  selectedId = null,
  ghost = null,
  pending,
  interactive = false,
  onDevicePointerDown,
  onBackgroundPointerDown,
}: BoardSceneProps) {
  const layout = computeLayout(project);
  const numbers = circuitMap(project);
  const widthPx = layout.totalWidthMm * PX_PER_MM;
  const heightPx = layout.totalHeightMm * PX_PER_MM;

  return (
    <svg
      className="board-svg"
      width={widthPx}
      height={heightPx}
      viewBox={`0 0 ${layout.totalWidthMm} ${layout.totalHeightMm}`}
      xmlns="http://www.w3.org/2000/svg"
      data-export-root="1"
      onPointerDown={interactive ? onBackgroundPointerDown : undefined}
      style={{ background: theme.bg, display: 'block', userSelect: 'none', touchAction: 'none' }}
    >
      <EnclosureFrame project={project} theme={theme} />

      {Array.from({ length: project.rows }, (_, row) => (
        <g key={row}>
          <LabelStrip
            devices={project.devices}
            numbers={numbers}
            row={row}
            modulesPerRow={project.modulesPerRow}
            x={ENCLOSURE_PAD_MM}
            y={layout.labelY(row)}
            theme={theme}
          />
          <RailSymbol
            modules={project.modulesPerRow}
            x={ENCLOSURE_PAD_MM}
            y={layout.railY(row)}
            theme={theme}
          />
        </g>
      ))}

      {project.devices.map((d) => (
        <DeviceGroup
          key={d.id}
          device={d}
          theme={theme}
          selected={d.id === selectedId}
          interactive={interactive}
          onPointerDown={onDevicePointerDown}
          x={layout.moduleX(d.startModule)}
          y={layout.deviceY(d.row)}
        />
      ))}

      {ghost && pending && ghost.ok && (
        <g transform={`translate(${layout.moduleX(ghost.startModule)} ${layout.deviceY(ghost.row)})`}
          opacity={.8} pointerEvents="none">
          <DeviceSymbol device={pending} theme={theme} />
        </g>
      )}
      {ghost ? (
        <rect
          x={layout.moduleX(ghost.startModule)}
          y={layout.deviceY(ghost.row)}
          width={ghost.widthModules * MODULE_MM}
          height={DEVICE_HEIGHT_MM}
          fill={ghost.ok ? theme.ghostOk : theme.ghostBad}
          stroke={ghost.ok ? '#22c55e' : '#ef4444'}
          strokeWidth={0.6}
          rx={1}
          pointerEvents="none"
        />
      ) : null}

      {project.showLegend ? (
        <LegendBlock project={project} theme={theme} y={layout.legendStartY} />
      ) : null}
    </svg>
  );
}

function DeviceGroup({
  device,
  theme,
  selected,
  interactive,
  onPointerDown,
  x,
  y,
}: {
  device: DeviceItem;
  theme: BoardTheme;
  selected: boolean;
  interactive: boolean;
  onPointerDown?: (id: string, e: ReactPointerEvent) => void;
  x: number;
  y: number;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      style={{ cursor: interactive ? 'grab' : undefined }}
      onPointerDown={
        interactive && onPointerDown
          ? (e) => {
              e.stopPropagation();
              onPointerDown(device.id, e);
            }
          : undefined
      }
    >
      <DeviceSymbol device={device} theme={theme} selected={selected} />
    </g>
  );
}
