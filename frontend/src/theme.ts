// Pet-Life Check theme tokens (mirrors /app/design_guidelines.json)
export const theme = {
  colors: {
    surface: '#FAFAF7',
    onSurface: '#0B2B1F',
    surfaceSecondary: '#F2F2ED',
    onSurfaceSecondary: '#153F2E',
    surfaceTertiary: '#E8E8E3',
    onSurfaceTertiary: '#23503A',
    surfaceInverse: '#0A4030',
    onSurfaceInverse: '#F6EED8',
    brand: '#0A4030',
    brandPrimary: '#0A4030',
    onBrandPrimary: '#F6EED8',
    brandSecondary: '#D4AF37',
    onBrandSecondary: '#0A4030',
    brandTertiary: '#EEDDB3',
    onBrandTertiary: '#0A4030',
    success: '#285A42',
    warning: '#B58E2A',
    error: '#8B2E2E',
    border: '#E1E1DA',
    borderStrong: '#C8C8C0',
    divider: '#E8E8E3',
    muted: '#5C6B62',
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 },
  radius: { sm: 6, md: 12, lg: 20, pill: 999 },
  // System fonts with weights to approximate the elegant Cormorant/Satoshi vibe
  font: {
    display: 'Georgia',
    text: 'System',
  },
} as const;
