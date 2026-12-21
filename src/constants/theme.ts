/** Cores da marca ICPPD (mesmas do site: --primary #C99A3D, --primary-foreground #201B15). */
export const colors = {
  primary: '#201B15',
  primaryText: '#FFFFFF',
  gold: '#C99A3D',
  goldDark: '#8A6420',
  goldLight: '#F4E4B8',
  background: '#FAF7F0',
  surface: '#FFFFFF',
  text: '#201B15',
  muted: '#6B6358',
  danger: '#B91C1C',
  dangerSurface: '#FEF2F2',
  info: '#1E40AF',
  infoSurface: '#EFF6FF',
  success: '#15803D',
  border: '#E7DFCF',
  skeleton: '#EDE6D8',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;

export const font = { sm: 13, md: 15, lg: 17, xl: 22, xxl: 26 } as const;

/** Área mínima de toque recomendada (Material: 48dp). */
export const minTouchSize = 48;
