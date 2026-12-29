import { memo, useId } from 'react';
import { deviceParamSummary, kindMeta } from '../model/catalog';
import { findModel, type DeviceModel } from '../model/models';
import { truncateLabel } from '../model/rules';
import type { DeviceItem } from '../model/types';
import { DEVICE_HEIGHT_MM, MODULE_MM } from './geometry';
import type { BoardTheme } from './theme';

type Brand = DeviceModel['manufacturer'] | undefined;
const ink = '#222b31';
const blue = '#009bd2';
const green = '#008541';

// All dimensions are in board millimetres. Local paint servers keep previews and
// standalone exports independent, even when several SVGs are mounted at once.
const finishes = {
  case: ['#fff', '#e7e9e9', '#d4d7d7', '#f3f4f3', '#c2c6c7'],
  face: ['#fff', '#fafaf8', '#eeefed', '#f8f9f7', '#d5d9da'],
  drum: ['#abb1b4', '#f5f6f5', '#fff', '#c2c7c9', '#747c80'],
  metal: ['#fff', '#adb3b7', '#e4e5e5', '#828a91', '#c7ccce'],
  lever: ['#737780', '#4f545d', '#343740', '#292b34', '#171924'],
  glass: ['#fff', '#dceff5', '#edf6f9', '#cfe4ec', '#91aebc'],
};

function Paints({ id }: { id: string }) {
  return (
    <defs>
      {Object.entries(finishes).map(([name, stops]) => (
        <linearGradient key={name} id={`${id}-${name}`} x2="0" y2="1">
          {stops.map((color, i) => <stop key={i} offset={i / (stops.length - 1)} stopColor={color} />)}
        </linearGradient>
      ))}
    </defs>
  );
}

type Paint = (name: keyof typeof finishes) => string;

function Terminal({ x, y, paint, angle }: { x: number; y: number; paint: Paint; angle: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cy={0.45} r={4.45} fill="#fff" />
      <circle r={4.28} fill="#565f64" stroke="#a5aaad" strokeWidth={0.35} />
      <circle cy={-0.18} r={3.8} fill="#25292d" />
      <g transform={`translate(0 .35) rotate(${angle})`}>
        <circle r={3.08} fill={paint('metal')} stroke="#737b7f" strokeWidth={0.25} />
        <path d="M-2.93 .25H2.93 M0-1.7V2" stroke="#f7f8f8" strokeWidth={1.2} />
        <path d="M-3 0H3 M0-1.69V1.69" stroke="#303437" strokeWidth={1.1} />
        <circle r={0.91} fill="#1c2022" />
      </g>
    </g>
  );
}

function Terminals({ device: d, paint, brand }: FrontProps) {
  const se = brand === 'Schneider Electric';
  const w = d.widthModules * MODULE_MM;
  const compact = d.kind === 'rcbo' && (d.widthModules === 1 || (se && d.poles === 2));
  const count = compact ? 2 : d.widthModules;
  const pitch = compact ? MODULE_MM / 2 : w / count;
  const residual = d.kind === 'rcd' || d.kind === 'rcbo';
  return (
    <>
      {[false, true].map(bottom => (
        <g key={String(bottom)} transform={`translate(0 ${bottom ? 66 : 0})`}>
          {Array.from({ length: count }, (_, i) => {
            const x = (i + .5) * pitch + (bottom && compact ? w - MODULE_MM : 0);
            const neutral = residual && i === (se ? 0 : count - 1);
            const phaseIndex = residual && se ? i - 1 : i;
            const mark = neutral ? 'N' : phaseIndex * 2 + (bottom ? 2 : 1);
            if (d.kind === 'spd' && ((se && bottom && i > 0) || (!bottom && d.modelId === 'SPN415' && i < 2))) return null;
            return (
              <g key={i} transform={`translate(${x} ${bottom ? 10.7 : 8.3})`}>
                {!compact && <rect x={-7.98} y={-7.6} width={15.96} height={15.2} rx={1} fill="#fff" opacity={.28} />}
                <g transform={`scale(${compact ? .78 : 1})`}>
                  <Terminal x={0} y={0} angle={((i * 37 + (bottom ? 72 : 29)) % 95) - 46} paint={paint} />
                </g>
                {d.kind !== 'spd' && d.kind !== 'phase_light' && d.kind !== 'energy_meter' && (
                  <text x={compact ? 0 : -6.2} y={bottom ? 6.9 : -4.7} fontSize={2.55} fontWeight={600}
                    textAnchor="middle" fill={neutral ? '#247197' : '#50575b'}>{mark}</text>
                )}
                {!compact && <rect x={-3.7} y={bottom ? -9.5 : 7.7} width={7.4} height={1.65} rx={.4} fill="#777e82" />}
              </g>
            );
          })}
        </g>
      ))}
    </>
  );
}

function Imprint({ brand, width, label, blockTop }: {
  brand: Brand; width: number; label: string; blockTop?: boolean;
}) {
  if (brand === 'Hager') {
    const left = width >= 50;
    return (
      <g fill={blue}>
        <rect x={left ? 15 : 1.1} y={21.6} width={width - 16.1} height={1.7} rx={.35} />
        <text x={left ? 1.3 : width - 13.9} y={23.7} fontSize={4.8} fontWeight={700}
          textLength={12.6} lengthAdjust="spacingAndGlyphs">hager</text>
      </g>
    );
  }
  if (brand === 'Schneider Electric') {
    return (
      <g fill={green} fontWeight={700}>
        <text x={1.1} y={23.1} fontSize={3.1} textLength={14.7} lengthAdjust="spacingAndGlyphs">Schneider</text>
        <text x={6.5} y={25.25} fontSize={2.2} textLength={9.3} lengthAdjust="spacingAndGlyphs">Electric</text>
        {width > 20 && <rect x={17.3} y={21} width={width - 19} height={1.65} rx={.3} />}
      </g>
    );
  }
  if (brand === 'Eaton') {
    return (
      <g fill="#005eb8" fontWeight={800}>
        <text x={1.3} y={24} fontSize={3.9} textLength={Math.min(14.5, width - 2.6)} lengthAdjust="spacingAndGlyphs">EATON</text>
        {width > 20 && <rect x={17.2} y={21.4} width={width - 18.8} height={1.7} rx={.3} />}
      </g>
    );
  }
  if (brand === 'Legrand') {
    return (
      <g fill="#e2001a" fontWeight={700}>
        <rect x={1.1} y={20.8} width={width - 2.2} height={1.15} rx={.25} />
        <text x={1.3} y={24.8} fontSize={3.5} textLength={Math.min(14.4, width - 2.6)} lengthAdjust="spacingAndGlyphs">legrand</text>
      </g>
    );
  }
  if (brand === 'ABB') {
    return (
      <g fill="#ff000f" fontWeight={800}>
        <text x={1.5} y={24.4} fontSize={4.6} textLength={Math.min(11.5, width - 3)} lengthAdjust="spacingAndGlyphs">ABB</text>
        {width > 20 && <rect x={14.5} y={21.8} width={width - 16} height={1.35} rx={.25} fill="#50585e" />}
      </g>
    );
  }
  if (brand === 'ETI') {
    return (
      <g fontWeight={800}>
        <rect x={1.1} y={20.8} width={width - 2.2} height={1.1} rx={.25} fill="#f37021" />
        <text x={1.6} y={24.9} fontSize={4.2} fill="#00549f">ETI</text>
        {width > 20 && <rect x={10.5} y={22.8} width={width - 12} height={1.2} rx={.25} fill="#00549f" />}
      </g>
    );
  }
  if (brand === 'PAWBOL') {
    return (
      <text x={1.4} y={blockTop ? 8.2 : 24.4} fontSize={3.2} fontWeight={700} fill="#1d4f91">PAWBOL</text>
    );
  }
  if (brand === 'Phoenix Contact') {
    return (
      <g fill="#e87722" fontWeight={700}>
        <text x={1.2} y={blockTop ? 8 : 24.2} fontSize={width < 40 ? 2.3 : 2.9}>PHOENIX</text>
        {!blockTop && width > 20 && <rect x={15.5} y={21.8} width={width - 17} height={1.3} rx={.25} />}
      </g>
    );
  }
  return (
    <g>
      <rect x={1.1} y={20.8} width={width - 2.2} height={1.2} fill="#566d7c" />
      <text x={1.4} y={25.6} fontSize={3.4} fontWeight={700}>{label}</text>
    </g>
  );
}

function LabelWindow({ width, paint }: { width: number; paint: Paint }) {
  return (
    <g transform="translate(0 53)">
      <rect x={.9} width={width - 1.8} height={12} rx={.9} fill={paint('glass')} stroke="#879da7" strokeWidth={.45} />
      <rect x={2} y={1.5} width={width - 4} height={8.8} rx={.4} fill="#f6fbfc" stroke="#b0cad4" strokeWidth={.3} />
      <path d={`M1.5 1H${width - 1.5} M1.6 11.3H${width - 1.6}`} stroke="white" strokeWidth={.5} />
    </g>
  );
}

function Toggle({ width, count, paint, brand, isolator }: {
  width: number; count: number; paint: Paint; brand: Brand; isolator: boolean;
}) {
  const hager = brand === 'Hager';
  const eaton = brand === 'Eaton';
  const eti = brand === 'ETI';
  const light = hager || isolator || eaton || eti;
  const leverTint = isolator
    ? '#eeeae0'
    : eaton
      ? '#4b6584'
      : eti
        ? '#5b7285'
        : '#9daab5';
  const indicatorBg = hager && !isolator
    ? '#757f88'
    : brand === 'ABB'
      ? '#008f4c'
      : brand === 'Eaton'
        ? '#0072ce'
        : brand === 'ETI'
          ? '#f37021'
          : '#008153';
  const pitch = width / count;
  return (
    <g transform={`translate(0 ${hager ? 34.8 : 44})`}>
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${(i + .5) * pitch} 0)`}>
          <rect x={-6.6} width={13.2} height={17.3} rx={3.3} fill="#bcc0c2" />
          <rect x={-5.9} y={.5} width={11.8} height={16.5} rx={3} fill="#343b3e" />
          <rect x={-5.15} y={.85} width={10.3} height={15.6} rx={2.5} fill={paint('drum')} />
          <rect x={-4.88} y={1.75} width={9.76} height={3.65} rx={.65} fill={indicatorBg} />
          <text y={4.52} textAnchor="middle" fill="#fff" fontSize={2.55} fontWeight={700}>{hager ? 'O' : 'O-OFF'}</text>
        </g>
      ))}
      <rect x={1.2} y={hager ? 8.2 : 13.4} width={width - 2.4} height={6.4} rx={1} fill="#2e343a" opacity={.36} />
      <rect x={1} y={hager ? 7 : 12} width={width - 2} height={6.2} rx={.8} stroke={light ? '#78828b' : '#1e2128'}
        strokeWidth={.45} fill={light ? paint('metal') : paint('lever')} />
      {light && <rect x={1.1} y={hager ? 7.2 : 12.2} width={width - 2.2} height={5.3} rx={.65}
        fill={leverTint} opacity={.83} />}
      <path d={`M1.6 ${hager ? 7.8 : 12.8}H${width - 1.6}`} stroke="white" opacity={.55} strokeWidth={.4} />
    </g>
  );
}

interface FrontProps {
  device: DeviceItem;
  paint: Paint;
  brand: Brand;
  series: string;
}

function Breaker({ device: d, brand, series, paint }: FrontProps) {
  const w = d.widthModules * MODULE_MM;
  const hager = brand === 'Hager';
  const se = brand === 'Schneider Electric';
  const residual = d.kind === 'rcd' || d.kind === 'rcbo';
  const testLeft = se && d.kind === 'rcd';
  const compact = residual && w === MODULE_MM;
  const mainX = testLeft ? 17.8 : 1.4;
  const testX = testLeft ? 3 : w - 14;
  const rating = `${d.curve ?? ''}${d.currentA ?? ''}${d.curve ? '' : 'A'}`;
  const count = residual ? 1 : d.widthModules;
  return (
    <>
      {!residual && Array.from({ length: count - 1 }, (_, i) => (
        <path key={i} d={`M${(i + 1) * MODULE_MM} 19V66`} stroke="#b4b8b9" strokeWidth={.35} />
      ))}
      <g transform={testLeft ? 'translate(17.5 0)' : undefined}>
        <Imprint brand={brand} width={testLeft ? w - MODULE_MM : w} label={kindMeta(d.kind).shortLabel} />
      </g>
      <text x={mainX} y={hager ? 27.3 : 29.1} fontSize={2.7} fontWeight={600}>
        {hager ? d.modelId : series || `${d.poles}P`}
      </text>
      <text x={mainX} y={hager ? 32.7 : 35.2} fontSize={4.85} fontWeight={700}>{rating}</text>
      {!hager && <text x={mainX} y={38.4} fontSize={2.44}>{d.modelId || (compact ? `${d.sensitivityMa}mA ${d.rcdType}` : '')}</text>}
      {residual && !compact && (
        <>
          <text x={hager ? 17 : testLeft ? 2.1 : 18.2} y={hager ? 27 : 37.9} fontWeight={600} fontSize={2.7}>
            {d.sensitivityMa}mA {d.rcdType}
          </text>
          <g transform={`translate(${hager && w >= 50 ? 21 : testX} ${hager ? 28.2 : 27})`}>
            <rect x={-.4} y={.2} width={11.8} height={6.5} rx={1.1} fill="#747d83" />
            <rect width={11} height={5.9} rx={.8} fill={hager ? '#389adc' : se ? '#fff' : '#ffc542'} stroke="#818b93" strokeWidth={.3} />
            <path d="M.8 .7H10.2" stroke="#fff" strokeWidth={.5} opacity={.55} />
            <text x={5.5} y={4.3} textAnchor="middle" fontSize={3.7} fontWeight={700} fill={hager ? '#fff' : ink}>T</text>
          </g>
        </>
      )}
      {hager ? (
        <>
          <rect x={.6} y={35} width={w - 1.2} height={13.7} fill={paint('drum')} />
          <LabelWindow width={d.kind === 'rcbo' ? MODULE_MM : w} paint={paint} />
          {d.kind === 'rcbo' && <rect x={19} y={60} width={13.8} height={4} fill={blue} />}
        </>
      ) : (
        <path d={`M.4 40H${w - .4} M.4 42.7H${w - .4}`} stroke="#afb4b5" strokeWidth={.38} />
      )}
      <Toggle width={count * MODULE_MM} count={count} paint={paint} brand={brand} isolator={d.kind === 'switch'} />
      {compact && (
        <g transform="translate(13.4 29.6)">
          <circle r={2.75} fill="#f7b63a" stroke="#636466" strokeWidth={.32} />
          <text y={1.4} textAnchor="middle" fontSize={4}>T</text>
        </g>
      )}
      {d.kind === 'rcbo' && !compact && !hager ? (
        <g transform="translate(17.5 0)">
          <Toggle width={MODULE_MM} count={1} paint={paint} brand={brand} isolator />
          <rect x={-2} y={60} width={6} height={2.2} fill="#383c44" />
        </g>
      ) : residual && !compact && (
        <g transform={`translate(18.8 ${hager ? 37 : 46})`}>
          <rect width={11.8} height={3} rx={.35} fill="#51565b" />
          <rect x={.6} y={.52} width={10.6} height={2} rx={.2} fill="#259463" />
          <rect y={4.5} width={8} height={4.2} rx={.45} fill="none" stroke={ink} strokeWidth={.3} />
          <path d="M.6 6.6q1.7-3.2 3.4 0t3.4 0" fill="none" stroke={ink} strokeWidth={.42} />
          <text x={9.2} y={8.1} fontSize={3.45} fontWeight={700}>{d.rcdType}</text>
          <text y={14} fontSize={2.8}>{d.poles}P</text>
        </g>
      )}
      {residual && w >= 4 * MODULE_MM && (
        <g transform={`translate(38 ${hager ? 36 : 46})`} stroke="#525a60" strokeWidth={.36} fill="none">
          {[0, 6, 12, 18].map(x => (
            <g key={x} transform={`translate(${x} 0)`}>
              <path d="M0 0V3 M-2 3.5L0 8V15" />
              <circle cy={3} r={.55} />
              <circle cy={8} r={.55} />
            </g>
          ))}
          <path d="M-3 5.6H20" strokeDasharray="1 .6" />
          <rect x={-2.4} y={10.2} width={22.8} height={2.6} rx={1.3} />
          <path d="M20.4 11.5H23V9H28V14H23V11.5" />
        </g>
      )}
    </>
  );
}

function Indicator({ brand, device: d, paint, series }: FrontProps) {
  const three = d.phaseLightVariant === '3';
  const se = brand === 'Schneider Electric';
  const colors = three ? ['#119359', '#ff821c', '#c92331'] : ['#ce2431'];
  return (
    <>
      <Imprint brand={brand} width={MODULE_MM} label="LED" />
      <text x={1.4} y={29} fontSize={2.55}>{d.modelId ?? (three ? 'L1 L2 L3' : 'L')}</text>
      {se ? (
        <>
          <text x={1.4} y={33} fontSize={3}>{series}</text>
          <ellipse cx={8.75} cy={53} rx={5.4} ry={10.1} fill="#8c161f" stroke="#b7bab9" strokeWidth={.7} />
          <ellipse cx={8.75} cy={50} rx={4.1} ry={6.6} fill="#df2632" />
          <path d="M3.35 53H14.15Q13.6 63 8.75 63T3.35 53" fill={three ? '#9e1528' : '#eee'} stroke="#bbb" strokeWidth={.35} />
        </>
      ) : (
        <>
          {colors.map((color, i) => (
            <g key={color} transform={`translate(2.5 ${three ? 30.5 + i * 7.5 : 37})`}>
              <rect width={12.5} height={6.4} rx={1} fill="#545a60" />
              <rect x={.55} y={.55} width={11.4} height={5.25} rx={.85} fill={color} />
              <rect x={1.2} y={1.1} width={10} height={1.35} rx={.5} fill="#fff" opacity={.35} />
            </g>
          ))}
          <LabelWindow width={MODULE_MM} paint={paint} />
        </>
      )}
    </>
  );
}

function SurgeProtector({ device: d, brand, series, paint }: FrontProps) {
  const se = brand === 'Schneider Electric';
  return Array.from({ length: d.widthModules }, (_, i) => (
    <g key={i} transform={`translate(${i * MODULE_MM} 0)`}>
      <rect x={.3} y={19} width={16.9} height={47} rx={.8} fill={paint('face')} stroke="#9ca2a4" strokeWidth={.4} />
      <Imprint brand={brand} width={MODULE_MM} label="SPD" />
      <rect x={1.9} y={se ? 58 : 26.6} width={13.7} height={4.7} rx={.45} fill="#555d62" />
      <rect x={2.5} y={se ? 58.8 : 27.4} width={12.5} height={3.3} fill="#369955" />
      <text x={1.3} y={se ? 29 : 35.6} fontSize={2.55} fontWeight={600}>{d.modelId}</text>
      <text x={1.3} y={33} fontSize={2.7}>{series}</text>
      <text x={1.3} y={41} fontSize={3.7} fontWeight={700}>{d.spdClass}</text>
      <path d="M10.3 42.7 5 48.5H8L6.5 52.2 12.4 46.6H9Z" />
      {d.modelId === 'SPN415' && <LabelWindow width={MODULE_MM} paint={paint} />}
    </g>
  ));
}

function pawbolCover(modelId?: string) {
  if (modelId?.includes('Ż-Z')) return { lid: '#d4de3a', hole: '#8aa31a', mark: 'PE', body: '#7dbe4a' };
  if (modelId?.endsWith('/N')) return { lid: '#4aa3dc', hole: '#2b6ea8', mark: 'N', body: '#c5c9cc' };
  if (modelId?.startsWith('E.4096')) return { lid: '#d7e6f5', hole: '#6f93b5', mark: '', body: '#eef1f3' };
  return { lid: '#c5c9cc', hole: '#8b9196', mark: 'L', body: '#b7bcc0' };
}

function ptfixFill(modelId?: string) {
  if (modelId?.includes(' BU')) return '#1f6fbf';
  if (modelId?.includes(' GN')) return '#3d9a4a';
  return '#9aa1a6';
}

function PawbolBlock({ device: d }: { device: DeviceItem }) {
  const w = d.widthModules * MODULE_MM;
  const cover = pawbolCover(d.modelId);
  const cols = Math.max(2, Math.min(4, d.widthModules + 1));
  const rows = d.modelId?.startsWith('E.4150') ? 2 : 3;
  return (
    <>
      <rect x={.6} y={2} width={w - 1.2} height={81} rx={1.2} fill={cover.body} stroke="#8b9196" strokeWidth={.4} />
      <rect x={1.4} y={11} width={w - 2.8} height={28} rx={1} fill={cover.lid} />
      {Array.from({ length: rows * cols }, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        return (
          <circle
            key={i}
            cx={((col + .5) * (w - 4)) / cols + 2}
            cy={16 + row * 8.2}
            r={2.15}
            fill={cover.hole}
          />
        );
      })}
      <rect x={2.2} y={44} width={w - 4.4} height={22} rx={1} fill="#d5d8da" />
      <rect x={4} y={48} width={(w - 10) / 2} height={14} rx={1.2} fill="#9aa1a6" />
      <rect x={6 + (w - 10) / 2} y={48} width={(w - 10) / 2} height={14} rx={1.2} fill="#9aa1a6" />
      <Imprint brand="PAWBOL" width={w} label="Blok" blockTop />
      <text x={2} y={78} fontSize={3.1} fontWeight={700}>{d.currentA}A {cover.mark}</text>
    </>
  );
}

function PtfixBlock({ device: d }: { device: DeviceItem }) {
  const w = d.widthModules * MODULE_MM;
  const fill = ptfixFill(d.modelId);
  const holes = d.modelId?.includes('12X4') ? 6 : d.modelId?.includes('18X') ? 8 : 4;
  return (
    <>
      <rect x={.8} y={3} width={w - 1.6} height={79} rx={1.4} fill={fill} />
      <Imprint brand="Phoenix Contact" width={w} label="Blok" blockTop />
      {Array.from({ length: holes }, (_, i) => (
        <g key={i}>
          <rect x={3} y={14 + i * 7.2} width={w - 6} height={5.4} rx={.7} fill="#0f2744" opacity={.28} />
          <circle cx={w / 2} cy={16.7 + i * 7.2} r={1.7} fill="#f4f7f8" />
        </g>
      ))}
      <text x={w / 2} y={80} textAnchor="middle" fontSize={3} fontWeight={700} fill="#fff">{d.currentA}A</text>
    </>
  );
}

function TbEeDbBlock({ device: d, paint }: { device: DeviceItem; paint: Paint }) {
  const w = d.widthModules * MODULE_MM;
  return (
    <>
      <rect x={.7} y={3} width={w - 1.4} height={79} rx={1} fill="#4b5156" />
      <Imprint brand="Phoenix Contact" width={w} label="Blok" blockTop />
      {[18, 34, 50].map((y, row) => (
        <g key={y}>
          {Array.from({ length: row === 0 ? 2 : 3 }, (_, i) => (
            <g key={i} transform={`translate(${(i + .5) * (w / (row === 0 ? 2 : 3))} ${y})`}>
              <circle r={3.1} fill={paint('metal')} stroke="#2b3034" strokeWidth={.3} />
              <path d="M-1.6 0H1.6 M0-1.6V1.6" stroke="#2b3034" strokeWidth={.45} />
            </g>
          ))}
        </g>
      ))}
      <text x={w / 2} y={78} textAnchor="middle" fontSize={3.1} fontWeight={700} fill="#f3f4f4">{d.currentA}A</text>
    </>
  );
}

function DistributionBlock({ device: d, paint, brand, series }: FrontProps) {
  const w = d.widthModules * MODULE_MM;
  const se = brand === 'Schneider Electric';
  if (brand === 'PAWBOL') return <PawbolBlock device={d} />;
  if (brand === 'Phoenix Contact' && d.modelId?.startsWith('PTFIX')) return <PtfixBlock device={d} />;
  if (brand === 'Phoenix Contact') return <TbEeDbBlock device={d} paint={paint} />;
  const poles = d.poles ?? 4;
  const rating = `${poles}P ${d.currentA}A`;
  return (
    <>
      {brand ? (
        <>
          <rect x={.6} y={2} width={w - 1.2} height={81} rx={1} fill={se ? '#414251' : paint('case')} />
          <rect x={.4} y={19} width={w - .8} height={47} rx={1} fill={se ? paint('lever') : paint('face')} />
          <Imprint brand={brand} width={w} label="Blok" />
          <g fill={se ? 'white' : ink}>
            <text x={3} y={33} fontSize={w < 50 ? 2.6 : 4}>{series} {d.modelId}</text>
            <text x={3} y={42} fontSize={5} fontWeight={700}>{rating}</text>
            <path d={`M3 46H${w - 3} M3 55H${w - 3} M3 61H${w - 3}`} stroke="currentColor" color={se ? 'white' : ink} strokeWidth={.35} />
          </g>
          {w >= 50 && <rect x={w - 45} y={31} width={40} height={12} fill="#fff" stroke="#92979d" strokeWidth={.4} />}
        </>
      ) : (
        <>
          {[8, 24, 40, 56].map(y => (
            <g key={y}>
              <rect x={2} y={y} width={w - 4} height={12} rx={1} fill="#b68e4d" stroke="#645331" />
              {Array.from({ length: d.widthModules }, (_, i) =>
                <Terminal key={i} x={(i + .5) * MODULE_MM} y={y + 6} paint={paint} angle={25} />)}
            </g>
          ))}
          <rect x={1} y={2} width={w - 2} height={70} rx={1} fill="#337a9e" fillOpacity={.25} stroke="#67889e" />
          <text x={3} y={80} fontSize={4.5} fontWeight={700}>{d.currentA}A</text>
        </>
      )}
    </>
  );
}

function FuseSwitch({ device: d, brand, series, paint }: FrontProps) {
  const w = d.widthModules * MODULE_MM;
  const poles = d.poles ?? 1;
  const pitch = w / poles;
  const isD0 = d.fuseSize === 'D01' || d.fuseSize === 'D02';
  return (
    <>
      <Imprint brand={brand} width={w} label="RB" />
      <text x={1.4} y={28.5} fontSize={2.45} fontWeight={600}>
        {truncateLabel(d.modelId || series || 'RB', Math.max(8, Math.floor(w / 1.9)))}
      </text>
      <text x={1.4} y={32.2} fontSize={2.5} fill="#525b60">
        {d.fuseSize ?? '10x38'} · {d.currentA ?? 32}A
      </text>
      {Array.from({ length: poles }, (_, i) => {
        const cx = (i + 0.5) * pitch;
        return (
          <g key={i}>
            {i > 0 && <path d={`M${i * pitch} 19V66`} stroke="#b4b8b9" strokeWidth={0.35} />}
            <rect
              x={cx - Math.min(6.4, pitch * 0.38)}
              y={35}
              width={Math.min(12.8, pitch * 0.76)}
              height={26.5}
              rx={1.1}
              fill={paint('drum')}
              stroke="#7e878d"
              strokeWidth={0.45}
            />
            {isD0 ? (
              <>
                <circle cx={cx} cy={46.5} r={4.4} fill="#ecefef" stroke="#6f787e" strokeWidth={0.45} />
                <circle cx={cx} cy={46.5} r={2.2} fill={d.fuseSize === 'D02' ? '#d97706' : '#3b82f6'} />
                <rect x={cx - 4.2} y={54} width={8.4} height={4.4} rx={0.7} fill="#464d54" />
              </>
            ) : (
              <>
                <rect x={cx - 3.6} y={37.5} width={7.2} height={15.5} rx={0.8} fill="#d7dbdd" stroke="#7d868c" strokeWidth={0.35} />
                <rect x={cx - 2.2} y={39.2} width={4.4} height={12} rx={0.5} fill="#f8f9fa" stroke="#9aa3a8" strokeWidth={0.3} />
                <rect x={cx - 4.4} y={55} width={8.8} height={4.5} rx={0.8} fill={paint('lever')} />
              </>
            )}
          </g>
        );
      })}
    </>
  );
}

function Contactor({ device: d, brand, series, paint }: FrontProps) {
  const w = d.widthModules * MODULE_MM;
  return (
    <>
      <Imprint brand={brand} width={w} label="KM" />
      <text x={1.4} y={28.8} fontSize={2.45} fontWeight={600}>
        {truncateLabel(d.modelId || series || 'KM', Math.max(8, Math.floor(w / 1.85)))}
      </text>
      <text x={1.4} y={33.6} fontSize={3.6} fontWeight={700}>
        {d.currentA ?? 25}A {d.contactConfig ?? '2Z'}
      </text>
      {/* Status flag window */}
      <g transform={`translate(${Math.max(2, w / 2 - 6.5)} 37)`}>
        <rect width={13} height={9.5} rx={1.1} fill="#40474d" stroke="#7f888e" strokeWidth={0.4} />
        <rect x={1.2} y={1.3} width={5.2} height={6.9} rx={0.5} fill="#1f9d5c" />
        <rect x={6.6} y={1.3} width={5.2} height={6.9} rx={0.5} fill="#d9dde0" />
        <text x={3.8} y={6} textAnchor="middle" fontSize={3.6} fontWeight={700} fill="#fff">0</text>
        <text x={9.2} y={6} textAnchor="middle" fontSize={3.6} fontWeight={700} fill="#2d3439">I</text>
      </g>
      <text x={w / 2} y={52.5} textAnchor="middle" fontSize={2.5} fill="#4d565c">
        {d.coilVoltage ?? '230V AC'}
      </text>
      <LabelWindow width={w} paint={paint} />
    </>
  );
}

function EnergyMeter({ device: d, brand, series }: FrontProps) {
  const w = d.widthModules * MODULE_MM;
  const lcdX = 2.2;
  const lcdW = w - 4.4;
  return (
    <>
      <Imprint brand={brand} width={w} label="kWh" />
      <text x={1.6} y={28.5} fontSize={2.4} fontWeight={600}>
        {truncateLabel(d.modelId || series || 'kWh', Math.max(7, Math.floor(w / 1.8)))}
      </text>
      {/* LCD screen */}
      <rect x={lcdX} y={30.5} width={lcdW} height={15.5} rx={1.1} fill="#4b5359" stroke="#80898f" strokeWidth={0.45} />
      <rect x={lcdX + 1.1} y={31.7} width={lcdW - 2.2} height={13.1} rx={0.6} fill="#b7cfc2" />
      <text
        x={lcdX + lcdW - 2.2}
        y={39.4}
        textAnchor="end"
        fontSize={w < 22 ? 3.2 : 4.6}
        fontFamily="monospace"
        fontWeight={700}
        fill="#1b2b23"
      >
        {w < 22 ? '142.8' : '00142.8'}
      </text>
      <text x={lcdX + lcdW - 2.2} y={43.6} textAnchor="end" fontSize={2.3} fontWeight={700} fill="#253b30">
        kWh
      </text>
      {/* Pulse LED & info */}
      <circle cx={4.2} cy={51.5} r={1.45} fill="#dc2626" stroke="#7f1d1d" strokeWidth={0.3} />
      <text x={7} y={52.5} fontSize={2.3} fill="#475157">
        {d.meterPhases ?? '1F'} {d.currentA ?? 63}A
      </text>
      {/* Push button */}
      <rect x={w / 2 - 4} y={56.5} width={8} height={5.2} rx={1.1} fill="#606970" stroke="#3b4247" strokeWidth={0.35} />
      <rect x={w / 2 - 3.2} y={57.3} width={6.4} height={3.6} rx={0.7} fill="#9aa3a9" />
    </>
  );
}

function DinSocket({ device: d, brand, series, paint }: FrontProps) {
  const w = d.widthModules * MODULE_MM;
  const cx = w / 2;
  const cy = 44.5;
  const r = Math.min(16.5, w * 0.37);
  const typeE = (d.socketType ?? 'E') === 'E';
  return (
    <>
      <rect x={0.6} y={2} width={w - 1.2} height={81} rx={1.4} fill={paint('case')} stroke="#8f979d" strokeWidth={0.45} />
      <rect x={1.4} y={14} width={w - 2.8} height={60} rx={1.2} fill={paint('face')} stroke="#b2b8bc" strokeWidth={0.4} />
      <g transform="translate(0 -13)">
        <Imprint brand={brand} width={w} label="GN" />
      </g>
      <text x={w - 2} y={11.2} textAnchor="end" fontSize={2.4} fill="#50585e">
        {truncateLabel(d.modelId || series || 'DIN', 10)}
      </text>
      {/* Socket well */}
      <circle cx={cx} cy={cy} r={r + 1.8} fill="#d6dadd" stroke="#9aa2a7" strokeWidth={0.45} />
      <circle cx={cx} cy={cy} r={r} fill="#ecefee" stroke="#7d868c" strokeWidth={0.55} />
      <circle cx={cx} cy={cy} r={r - 1.6} fill="#e2e6e8" />
      {/* L & N pin holes */}
      <circle cx={cx - r * 0.42} cy={cy} r={2.35} fill="#202529" stroke="#646d73" strokeWidth={0.35} />
      <circle cx={cx + r * 0.42} cy={cy} r={2.35} fill="#202529" stroke="#646d73" strokeWidth={0.35} />
      {typeE ? (
        /* Type E grounding pin */
        <g transform={`translate(${cx} ${cy - r * 0.46})`}>
          <circle r={2.25} fill="#7e878d" />
          <circle r={1.65} fill={paint('metal')} stroke="#50585e" strokeWidth={0.3} />
        </g>
      ) : (
        /* Type F Schuko side earth clips */
        <>
          <rect x={cx - 1.6} y={cy - r + 0.5} width={3.2} height={4.2} rx={0.6} fill={paint('metal')} stroke="#5e676d" strokeWidth={0.3} />
          <rect x={cx - 1.6} y={cy + r - 4.7} width={3.2} height={4.2} rx={0.6} fill={paint('metal')} stroke="#5e676d" strokeWidth={0.3} />
        </>
      )}
      <text x={cx} y={79.8} textAnchor="middle" fontSize={3.1} fontWeight={700} fill="#3f474d">
        {d.currentA ?? 16}A · typ {typeE ? 'E' : 'F'}
      </text>
    </>
  );
}

function Front(props: FrontProps) {
  const { device: d, paint } = props;
  const w = d.widthModules * MODULE_MM;
  switch (d.kind) {
    case 'blank':
      return Array.from({ length: d.widthModules }, (_, i) => (
        <rect key={i} x={i * MODULE_MM + .2} y={19} width={MODULE_MM - .4} height={47}
          rx={.6} fill={paint('face')} stroke="#aeb3b7" strokeWidth={.4} />
      ));
    case 'dist_block':
      return <DistributionBlock {...props} />;
    case 'din_socket':
      return <DinSocket {...props} />;
    case 'fuse_switch':
      return <FuseSwitch {...props} />;
    case 'contactor':
      return <Contactor {...props} />;
    case 'energy_meter':
      return <EnergyMeter {...props} />;
    case 'custom':
      return (
        <>
          <rect x={1} y={20} width={w - 2} height={4} fill={d.customColor ?? '#ec4899'} />
          <text x={w / 2} y={42} textAnchor="middle" fontSize={4.1} fontWeight={700}>
            {truncateLabel(d.symbolTag || 'AUX', 5 * d.widthModules)}
          </text>
          <LabelWindow width={w} paint={paint} />
        </>
      );
    case 'phase_light':
      return <Indicator {...props} />;
    case 'spd':
      return <SurgeProtector {...props} />;
    default:
      return <Breaker {...props} />;
  }
}

export const DeviceSymbol = memo(function DeviceSymbol({ device, theme, selected }: {
  device: DeviceItem; theme: BoardTheme; selected?: boolean;
}) {
  const id = useId();
  const paint: Paint = name => `url(#${id}-${name})`;
  const w = device.widthModules * MODULE_MM;
  const model = findModel(device.modelId);
  const props = { device, paint, brand: model?.manufacturer, series: model?.series ?? '' };
  const blank = device.kind === 'blank';
  const fullBody = device.kind === 'dist_block' || device.kind === 'din_socket';
  return (
    <g fontFamily="Arial, sans-serif" fill={ink} data-model={model?.specs.modelId}>
      <title>{`${model ? `${model.manufacturer} ${device.modelId} · ` : ''}${deviceParamSummary(device)}`}</title>
      <Paints id={id} />
      <rect x={.25} y={.3} width={w - .5} height={DEVICE_HEIGHT_MM - .6} rx={1}
        fill={blank ? 'transparent' : paint('case')} stroke={blank ? 'none' : '#969fa5'} strokeWidth={.45} />
      {!blank && !fullBody && (
        <>
          <Terminals {...props} />
          <rect x={.25} y={19} width={w - .5} height={47} rx={.6} fill={paint('face')} stroke="#a6aaab" strokeWidth={.4} />
          <path d={`M.5 66.4H${w - .5}`} stroke="#4a545d" opacity={.24} strokeWidth={1} />
        </>
      )}
      <Front {...props} />
      {selected && <rect x={.5} y={.5} width={w - 1} height={DEVICE_HEIGHT_MM - 1} rx={1}
        fill="none" stroke={theme.selection} strokeWidth={1} />}
    </g>
  );
});
