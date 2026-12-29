import { dinSocketSpec, distSpec, makeFactory, spdSpec, type DeviceModel } from './helpers';

const phoenix = makeFactory('Phoenix Contact');

export const PHOENIX_MODELS: DeviceModel[] = [
  // Bloki rozdzielcze PTFIX & TB-EE-DB
  phoenix('PTFIX 10/6X4-NS35A BU', 'PTFIX', distSpec(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35A GY', 'PTFIX', distSpec(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35A GN', 'PTFIX', distSpec(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35 BU', 'PTFIX', distSpec(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35 GY', 'PTFIX', distSpec(1, 2, 32)),
  phoenix('PTFIX 10/12X4-NS35A BU', 'PTFIX', distSpec(1, 3, 32)),
  phoenix('PTFIX 6/18X2,5-NS35 BU', 'PTFIX', distSpec(1, 2, 24)),
  phoenix('PTFIX 6/18X2,5-NS35 GY', 'PTFIX', distSpec(1, 2, 24)),
  phoenix('TB-EE-DB 80/3+4', 'TB-EE-DB', distSpec(1, 2, 80)),
  phoenix('TB-EE-DB 125/2+6', 'TB-EE-DB', distSpec(1, 2, 125)),
  phoenix('TB-EE-DB 160/2+6', 'TB-EE-DB', distSpec(1, 2, 160)),

  // Ograniczniki przepięć SPD (FLT-SEC, VAL-MS, PLT-SEC)
  phoenix('FLT-SEC-T1+T2-1S-350/25-FM', 'FLT-SEC', spdSpec(2, 'T1+T2', 4)),
  phoenix('FLT-SEC-T1+T2-3S-350/25-FM', 'FLT-SEC', spdSpec(4, 'T1+T2', 8)),
  phoenix('VAL-MS 230/1+1', 'VAL-MS', spdSpec(2, 'T2', 2)),
  phoenix('VAL-MS 230/3+1', 'VAL-MS', spdSpec(4, 'T2', 4)),
  phoenix('PLT-SEC-T3-230-FM-UT', 'PLT-SEC', spdSpec(2, 'T3', 1)),

  // Gniazda serwisowe na szynę DIN (EO)
  phoenix('EO-E/UT', 'EO', dinSocketSpec('E', 3, 16)),
  phoenix('EO-F/UT', 'EO', dinSocketSpec('F', 3, 16)),
];
