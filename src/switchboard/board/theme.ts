export type BoardThemeName = 'dark' | 'print';

export interface BoardTheme {
  name: BoardThemeName;
  bg: string;
  enclosureStroke: string;
  enclosureFill: string;
  rail: string;
  railHole: string;
  labelStripBg: string;
  labelStripStroke: string;
  labelText: string;
  deviceBody: string;
  deviceStroke: string;
  deviceText: string;
  legendText: string;
  legendLine: string;
  selection: string;
  ghostOk: string;
  ghostBad: string;
  moduleTick: string;
}

export const DARK_THEME: BoardTheme = {
  name: 'dark',
  bg: '#0f1419',
  enclosureStroke: '#64748b',
  enclosureFill: '#1a2332',
  rail: '#94a3b8',
  railHole: '#1a2332',
  labelStripBg: '#243044',
  labelStripStroke: '#475569',
  labelText: '#e2e8f0',
  deviceBody: '#f8fafc',
  deviceStroke: '#334155',
  deviceText: '#0f172a',
  legendText: '#cbd5e1',
  legendLine: '#334155',
  selection: '#38bdf8',
  ghostOk: 'rgba(34, 197, 94, 0.35)',
  ghostBad: 'rgba(239, 68, 68, 0.35)',
  moduleTick: '#334155',
};

export const PRINT_THEME: BoardTheme = {
  name: 'print',
  bg: '#ffffff',
  enclosureStroke: '#111827',
  enclosureFill: '#ffffff',
  rail: '#6b7280',
  railHole: '#ffffff',
  labelStripBg: '#f3f4f6',
  labelStripStroke: '#9ca3af',
  labelText: '#111827',
  deviceBody: '#ffffff',
  deviceStroke: '#111827',
  deviceText: '#111827',
  legendText: '#111827',
  legendLine: '#d1d5db',
  selection: '#2563eb',
  ghostOk: 'rgba(34, 197, 94, 0.35)',
  ghostBad: 'rgba(239, 68, 68, 0.35)',
  moduleTick: '#e5e7eb',
};

export function themeByName(name: BoardThemeName): BoardTheme {
  return name === 'print' ? PRINT_THEME : DARK_THEME;
}
