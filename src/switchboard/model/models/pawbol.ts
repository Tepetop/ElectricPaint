import { distSpec, makeFactory, type DeviceModel } from './helpers';

const pawbol = makeFactory('PAWBOL');

const PAWBOL_COLORS = [
  { suffix: 'N', series: 'N' },
  { suffix: 'SZ', series: 'L' },
  { suffix: 'Ż-Z', series: 'PE' },
] as const;

function pawbolFamily(base: string, widthModules: number, currentA: number): DeviceModel[] {
  return PAWBOL_COLORS.map(({ suffix, series }) =>
    pawbol(`${base}/${suffix}`, series, distSpec(1, widthModules, currentA)),
  );
}

export const PAWBOL_MODELS: DeviceModel[] = [
  ...pawbolFamily('E.4150', 2, 160),
  ...pawbolFamily('E.4090', 5, 160),
  ...pawbolFamily('E.4094', 4, 160),
  ...pawbolFamily('E.4095', 4, 100),
  pawbol('E.4096/80', 'SPLIT', distSpec(1, 4, 80)),
  pawbol('E.4096/125', 'SPLIT', distSpec(1, 5, 125)),
  pawbol('E.4096/160', 'SPLIT', distSpec(1, 5, 160)),
  pawbol('E.4101', 'LZ', distSpec(1, 2, 125)),
];
