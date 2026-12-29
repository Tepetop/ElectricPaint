import {
  contactorSpec,
  dinSocketSpec,
  distSpec,
  fuseSwitchSpec,
  isolatorSpec,
  lampSpec,
  makeFactory,
  mcbSpec,
  meterSpec,
  rcboSpec,
  rcdSpec,
  spdSpec,
  type DeviceModel,
} from './helpers';

const legrand = makeFactory('Legrand');

// Verified Legrand TX3 / DX3 / CX3 / EMDX3 catalog reference numbers
export const LEGRAND_MODELS: DeviceModel[] = [
  // MCB TX3 S301 1P B (6 kA) — verified sequence 403352..403363
  legrand('403352', 'TX³ S301', mcbSpec(1, 'B', 4, 6)),
  legrand('403353', 'TX³ S301', mcbSpec(1, 'B', 6, 6)),
  legrand('403355', 'TX³ S301', mcbSpec(1, 'B', 10, 6)),
  legrand('403356', 'TX³ S301', mcbSpec(1, 'B', 13, 6)),
  legrand('403357', 'TX³ S301', mcbSpec(1, 'B', 16, 6)),
  legrand('403358', 'TX³ S301', mcbSpec(1, 'B', 20, 6)),
  legrand('403359', 'TX³ S301', mcbSpec(1, 'B', 25, 6)),
  legrand('403360', 'TX³ S301', mcbSpec(1, 'B', 32, 6)),
  legrand('403361', 'TX³ S301', mcbSpec(1, 'B', 40, 6)),
  legrand('403362', 'TX³ S301', mcbSpec(1, 'B', 50, 6)),
  legrand('403363', 'TX³ S301', mcbSpec(1, 'B', 63, 6)),

  // MCB TX3 S302 2P B (6 kA)
  legrand('403385', 'TX³ S302', mcbSpec(2, 'B', 10, 6)),
  legrand('403387', 'TX³ S302', mcbSpec(2, 'B', 16, 6)),
  legrand('403388', 'TX³ S302', mcbSpec(2, 'B', 20, 6)),
  legrand('403389', 'TX³ S302', mcbSpec(2, 'B', 25, 6)),
  legrand('403390', 'TX³ S302', mcbSpec(2, 'B', 32, 6)),
  legrand('403391', 'TX³ S302', mcbSpec(2, 'B', 40, 6)),

  // MCB TX3 S303 3P B (6 kA) — verified sequence 403400..403408
  legrand('403400', 'TX³ S303', mcbSpec(3, 'B', 10, 6)),
  legrand('403401', 'TX³ S303', mcbSpec(3, 'B', 13, 6)),
  legrand('403402', 'TX³ S303', mcbSpec(3, 'B', 16, 6)),
  legrand('403403', 'TX³ S303', mcbSpec(3, 'B', 20, 6)),
  legrand('403404', 'TX³ S303', mcbSpec(3, 'B', 25, 6)),
  legrand('403405', 'TX³ S303', mcbSpec(3, 'B', 32, 6)),
  legrand('403406', 'TX³ S303', mcbSpec(3, 'B', 40, 6)),
  legrand('403407', 'TX³ S303', mcbSpec(3, 'B', 50, 6)),
  legrand('403408', 'TX³ S303', mcbSpec(3, 'B', 63, 6)),

  // MCB TX3 S304 4P B (6 kA)
  legrand('403417', 'TX³ S304', mcbSpec(4, 'B', 16, 6)),
  legrand('403418', 'TX³ S304', mcbSpec(4, 'B', 20, 6)),
  legrand('403419', 'TX³ S304', mcbSpec(4, 'B', 25, 6)),
  legrand('403420', 'TX³ S304', mcbSpec(4, 'B', 32, 6)),
  legrand('403421', 'TX³ S304', mcbSpec(4, 'B', 40, 6)),
  legrand('403422', 'TX³ S304', mcbSpec(4, 'B', 50, 6)),
  legrand('403423', 'TX³ S304', mcbSpec(4, 'B', 63, 6)),

  // MCB TX3 S301 1P C (6 kA) — verified sequence 403430..403440
  legrand('403430', 'TX³ S301', mcbSpec(1, 'C', 6, 6)),
  legrand('403432', 'TX³ S301', mcbSpec(1, 'C', 10, 6)),
  legrand('403433', 'TX³ S301', mcbSpec(1, 'C', 13, 6)),
  legrand('403434', 'TX³ S301', mcbSpec(1, 'C', 16, 6)),
  legrand('403435', 'TX³ S301', mcbSpec(1, 'C', 20, 6)),
  legrand('403436', 'TX³ S301', mcbSpec(1, 'C', 25, 6)),
  legrand('403437', 'TX³ S301', mcbSpec(1, 'C', 32, 6)),
  legrand('403438', 'TX³ S301', mcbSpec(1, 'C', 40, 6)),
  legrand('403439', 'TX³ S301', mcbSpec(1, 'C', 50, 6)),
  legrand('403440', 'TX³ S301', mcbSpec(1, 'C', 63, 6)),

  // MCB TX3 S302 2P C (6 kA)
  legrand('403526', 'TX³ S302', mcbSpec(2, 'C', 10, 6)),
  legrand('403528', 'TX³ S302', mcbSpec(2, 'C', 16, 6)),
  legrand('403529', 'TX³ S302', mcbSpec(2, 'C', 20, 6)),
  legrand('403530', 'TX³ S302', mcbSpec(2, 'C', 25, 6)),
  legrand('403531', 'TX³ S302', mcbSpec(2, 'C', 32, 6)),
  legrand('403532', 'TX³ S302', mcbSpec(2, 'C', 40, 6)),

  // MCB TX3 S303 3P C (6 kA) — verified sequence 403543..403551
  legrand('403543', 'TX³ S303', mcbSpec(3, 'C', 10, 6)),
  legrand('403544', 'TX³ S303', mcbSpec(3, 'C', 13, 6)),
  legrand('403545', 'TX³ S303', mcbSpec(3, 'C', 16, 6)),
  legrand('403546', 'TX³ S303', mcbSpec(3, 'C', 20, 6)),
  legrand('403547', 'TX³ S303', mcbSpec(3, 'C', 25, 6)),
  legrand('403548', 'TX³ S303', mcbSpec(3, 'C', 32, 6)),
  legrand('403549', 'TX³ S303', mcbSpec(3, 'C', 40, 6)),
  legrand('403550', 'TX³ S303', mcbSpec(3, 'C', 50, 6)),
  legrand('403551', 'TX³ S303', mcbSpec(3, 'C', 63, 6)),

  // MCB TX3 S304 4P C (6 kA)
  legrand('403558', 'TX³ S304', mcbSpec(4, 'C', 6, 6)),
  legrand('403560', 'TX³ S304', mcbSpec(4, 'C', 10, 6)),
  legrand('403562', 'TX³ S304', mcbSpec(4, 'C', 16, 6)),
  legrand('403563', 'TX³ S304', mcbSpec(4, 'C', 20, 6)),
  legrand('403564', 'TX³ S304', mcbSpec(4, 'C', 25, 6)),
  legrand('403565', 'TX³ S304', mcbSpec(4, 'C', 32, 6)),
  legrand('403566', 'TX³ S304', mcbSpec(4, 'C', 40, 6)),
  legrand('403567', 'TX³ S304', mcbSpec(4, 'C', 50, 6)),
  legrand('403568', 'TX³ S304', mcbSpec(4, 'C', 63, 6)),

  // MCB DX3 10kA Curve D (1P & 3P)
  legrand('408057', 'DX³ 10kA', mcbSpec(1, 'D', 10, 10)),
  legrand('408059', 'DX³ 10kA', mcbSpec(1, 'D', 16, 10)),
  legrand('408060', 'DX³ 10kA', mcbSpec(1, 'D', 20, 10)),
  legrand('408061', 'DX³ 10kA', mcbSpec(1, 'D', 25, 10)),
  legrand('408129', 'DX³ 10kA', mcbSpec(3, 'D', 16, 10)),
  legrand('408130', 'DX³ 10kA', mcbSpec(3, 'D', 20, 10)),
  legrand('408131', 'DX³ 10kA', mcbSpec(3, 'D', 25, 10)),
  legrand('408132', 'DX³ 10kA', mcbSpec(3, 'D', 32, 10)),
  legrand('408133', 'DX³ 10kA', mcbSpec(3, 'D', 40, 10)),
  legrand('408135', 'DX³ 10kA', mcbSpec(3, 'D', 63, 10)),

  // RCD TX3 P302/P304 & DX3-ID (AC, A, F, B)
  legrand('411509', 'TX³ P302', rcdSpec(2, 25, 'AC', 30)),
  legrand('411510', 'TX³ P302', rcdSpec(2, 40, 'AC', 30)),
  legrand('411511', 'TX³ P302', rcdSpec(2, 63, 'AC', 30)),
  legrand('411559', 'TX³ P302', rcdSpec(2, 25, 'A', 30)),
  legrand('411560', 'TX³ P302', rcdSpec(2, 40, 'A', 30)),
  legrand('411561', 'TX³ P302', rcdSpec(2, 63, 'A', 30)),
  legrand('411707', 'TX³ P304', rcdSpec(4, 25, 'AC', 30)),
  legrand('411708', 'TX³ P304', rcdSpec(4, 40, 'AC', 30)),
  legrand('411709', 'TX³ P304', rcdSpec(4, 63, 'AC', 30)),
  legrand('411764', 'TX³ P304', rcdSpec(4, 25, 'A', 30)),
  legrand('411765', 'TX³ P304', rcdSpec(4, 40, 'A', 30)),
  legrand('411766', 'TX³ P304', rcdSpec(4, 63, 'A', 30)),
  legrand('411772', 'TX³ P304', rcdSpec(4, 40, 'A', 300)),
  legrand('411773', 'TX³ P304', rcdSpec(4, 63, 'A', 300)),
  legrand('411844', 'DX³-ID', rcdSpec(2, 40, 'B', 300)),
  legrand('411845', 'DX³-ID', rcdSpec(2, 63, 'B', 300)),
  legrand('411848', 'DX³-ID', rcdSpec(4, 40, 'B', 30)),
  legrand('411849', 'DX³-ID', rcdSpec(4, 63, 'B', 30)),
  legrand('411660', 'DX³-ID', rcdSpec(2, 40, 'F', 30)),
  legrand('411790', 'DX³-ID', rcdSpec(4, 40, 'F', 30)),

  // RCBO DX3 2P / 1P+N (2M & 4M)
  legrand('411000', 'DX³ RCBO', rcboSpec(10, 'C', 30, 'AC', 2, 2, 6)),
  legrand('411002', 'DX³ RCBO', rcboSpec(16, 'C', 30, 'AC', 2, 2, 6)),
  legrand('411003', 'DX³ RCBO', rcboSpec(20, 'C', 30, 'AC', 2, 2, 6)),
  legrand('411005', 'DX³ RCBO', rcboSpec(32, 'C', 30, 'AC', 2, 2, 6)),
  legrand('411072', 'DX³ RCBO', rcboSpec(10, 'B', 30, 'A', 2, 2, 6)),
  legrand('411074', 'DX³ RCBO', rcboSpec(16, 'B', 30, 'A', 2, 2, 6)),
  legrand('411075', 'DX³ RCBO', rcboSpec(20, 'B', 30, 'A', 2, 2, 6)),
  legrand('411076', 'DX³ RCBO', rcboSpec(25, 'B', 30, 'A', 2, 2, 6)),
  legrand('411158', 'DX³ RCBO', rcboSpec(16, 'C', 30, 'AC', 2, 4, 6)),
  legrand('411172', 'DX³ RCBO', rcboSpec(16, 'C', 300, 'AC', 2, 4, 6)),
  legrand('411174', 'DX³ RCBO', rcboSpec(25, 'C', 300, 'AC', 2, 4, 6)),
  legrand('411175', 'DX³ RCBO', rcboSpec(32, 'C', 300, 'AC', 2, 4, 6)),
  legrand('411176', 'DX³ RCBO', rcboSpec(40, 'C', 300, 'AC', 2, 4, 6)),

  // Rozłączniki izolacyjne FR DX3-IS
  legrand('406437', 'DX³-IS FR', isolatorSpec(2, 40, 2)),
  legrand('406439', 'DX³-IS FR', isolatorSpec(2, 63, 2)),
  legrand('406441', 'DX³-IS FR', isolatorSpec(2, 100, 2)),
  legrand('406466', 'DX³-IS FR', isolatorSpec(3, 40, 3)),
  legrand('406467', 'DX³-IS FR', isolatorSpec(3, 63, 3)),
  legrand('406469', 'DX³-IS FR', isolatorSpec(3, 100, 3)),
  legrand('406470', 'DX³-IS FR', isolatorSpec(3, 125, 3)),
  legrand('406479', 'DX³-IS FR', isolatorSpec(4, 32, 2)),
  legrand('406480', 'DX³-IS FR', isolatorSpec(4, 40, 2)),
  legrand('406481', 'DX³-IS FR', isolatorSpec(4, 63, 4)),
  legrand('406482', 'DX³-IS FR', isolatorSpec(4, 100, 4)),

  // Rozłączniki bezpiecznikowe SP 10x38
  legrand('005801', 'SP 10x38', fuseSwitchSpec(1, '10x38', 32, 1)),
  legrand('005802', 'SP 10x38', fuseSwitchSpec(2, '10x38', 32, 2)),
  legrand('005803', 'SP 10x38', fuseSwitchSpec(3, '10x38', 32, 3)),
  legrand('005804', 'SP 10x38', fuseSwitchSpec(4, '10x38', 32, 4)),

  // Styczniki modułowe CX3
  legrand('412501', 'CX³', contactorSpec(25, '2Z', 1, '230V AC')),
  legrand('412523', 'CX³', contactorSpec(25, '2Z', 1, '230V AC')),
  legrand('412545', 'CX³', contactorSpec(40, '2Z', 2, '230V AC')),
  legrand('412551', 'CX³', contactorSpec(25, '4Z', 2, '230V AC')),
  legrand('412553', 'CX³', contactorSpec(40, '4Z', 3, '230V AC')),
  legrand('412556', 'CX³', contactorSpec(63, '4Z', 3, '230V AC')),

  // Kontrolki faz CX3
  legrand('412904', 'CX³ LED', lampSpec('1')),
  legrand('412905', 'CX³ LED', lampSpec('3')),

  // Ograniczniki przepięć SPD (T1+T2, T2)
  legrand('412250', 'SPD T1+T2', spdSpec(1, 'T1+T2', 1)),
  legrand('412252', 'SPD T1+T2', spdSpec(4, 'T1+T2', 4)),
  legrand('412253', 'SPD T1+T2', spdSpec(4, 'T1+T2', 4)),
  legrand('412270', 'SPD T1+T2', spdSpec(1, 'T1+T2', 2)),
  legrand('412272', 'SPD T1+T2', spdSpec(3, 'T1+T2', 6)),
  legrand('412224', 'SPD T2', spdSpec(2, 'T2', 2)),
  legrand('412242', 'SPD T2', spdSpec(4, 'T2', 4)),

  // Liczniki energii EMDX3
  legrand('412080', 'EMDX³', meterSpec('1F', 63, 2)),
  legrand('412082', 'EMDX³ MID', meterSpec('1F', 63, 2)),
  legrand('412015', 'EMDX³ Netatmo', meterSpec('1F', 80, 1)),
  legrand('412083', 'EMDX³ MID', meterSpec('3F', 63, 4)),

  // Gniazda DIN
  legrand('004280', 'DIN', dinSocketSpec('E', 3, 16)),
  legrand('004285', 'DIN', dinSocketSpec('F', 3, 16)),

  // Bloki rozdzielcze
  legrand('004884', 'Blok 4P', distSpec(4, 6, 125)),
  legrand('004880', 'Blok 4P', distSpec(4, 4, 100)),
];
