/** Mobile-first breakpoints in px. Mirrors --bp-* in tokens.css (CSS @media needs literals). */
export const BREAKPOINTS = { tablet: 640, desktop: 1024 } as const;

export const mediaQueries = {
  tablet: `(min-width: ${BREAKPOINTS.tablet}px)`,
  desktop: `(min-width: ${BREAKPOINTS.desktop}px)`,
} as const;
