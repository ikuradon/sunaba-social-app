import {
  createTheme,
  DEFAULT_PALETTE,
  DEFAULT_SUBDUED_PALETTE,
  invertPalette,
  type Palette,
} from '@bsky.app/alf'

/*
 * sunaba's colours, "A: sand and amber". The accent is amber #D9822B on light and
 * #F0A04B on dark; neutrals are warm sand and umber instead of ALF's blue-greys.
 * Positive/negative (green/red), pink and yellow keep ALF's values.
 *
 * Unlike ALF's own themes the dark ones are written out instead of inverted
 * from the light palette, because the sand-to-umber ramp does not invert into
 * a good dark surface.
 */

const LIGHT_NEUTRAL = {
  contrast_0: '#FBF6EC',
  contrast_25: '#F6EFE1',
  contrast_50: '#F0E6D3',
  contrast_100: '#EADFCB',
  contrast_200: '#DACDB5',
  contrast_300: '#C4B598',
  contrast_400: '#A8957A',
  contrast_500: '#8A7663',
  contrast_600: '#76634F',
  contrast_700: '#65523F',
  contrast_800: '#56442F',
  contrast_900: '#4A3826',
  contrast_950: '#433120',
  contrast_975: '#3E2D1D',
  contrast_1000: '#3B2A1A',
}

const LIGHT_PRIMARY = {
  primary_25: '#FEF7F0',
  primary_50: '#FDEDDD',
  primary_100: '#FADBBD',
  primary_200: '#F4C494',
  primary_300: '#ECAB69',
  primary_400: '#E39445',
  primary_500: '#D9822B',
  primary_600: '#BD6E1F',
  primary_700: '#98591B',
  primary_800: '#724517',
  primary_900: '#4E3013',
  primary_950: '#33210F',
  primary_975: '#22170B',
}

/*
 * The dark ramps run from the page background (0) to text (1000). `primary_500`
 * is the accent used by buttons and links; the rest of the scale is the light
 * ramp read backwards, as ALF does, so tinted surfaces stay dark.
 */
const DARK_NEUTRAL = {
  contrast_0: '#1E1913',
  contrast_25: '#231D16',
  contrast_50: '#2A231B',
  contrast_100: '#3A332A',
  contrast_200: '#4A4237',
  contrast_300: '#5E5446',
  contrast_400: '#7A6E5E',
  contrast_500: '#8F8171',
  contrast_600: '#A89A88',
  contrast_700: '#BFB2A0',
  contrast_800: '#D0C4B2',
  contrast_900: '#DED3C1',
  contrast_950: '#E8DECD',
  contrast_975: '#EFE5D4',
  contrast_1000: '#F3E9DA',
}

const DIM_NEUTRAL = {
  ...DARK_NEUTRAL,
  contrast_0: '#272019',
  contrast_25: '#2C251D',
  contrast_50: '#332B22',
  contrast_100: '#413829',
}

const DARK_PRIMARY = {
  primary_25: LIGHT_PRIMARY.primary_975,
  primary_50: LIGHT_PRIMARY.primary_950,
  primary_100: LIGHT_PRIMARY.primary_900,
  primary_200: LIGHT_PRIMARY.primary_800,
  primary_300: LIGHT_PRIMARY.primary_700,
  primary_400: LIGHT_PRIMARY.primary_600,
  primary_500: '#F0A04B',
  primary_600: LIGHT_PRIMARY.primary_400,
  primary_700: LIGHT_PRIMARY.primary_300,
  primary_800: LIGHT_PRIMARY.primary_200,
  primary_900: LIGHT_PRIMARY.primary_100,
  primary_950: LIGHT_PRIMARY.primary_50,
  primary_975: LIGHT_PRIMARY.primary_25,
}

const lightPalette_: Palette = {
  ...DEFAULT_PALETTE,
  ...LIGHT_NEUTRAL,
  ...LIGHT_PRIMARY,
}

const darkPalette_: Palette = {
  ...invertPalette(DEFAULT_PALETTE),
  ...DARK_NEUTRAL,
  ...DARK_PRIMARY,
}

const dimPalette_: Palette = {
  ...invertPalette(DEFAULT_SUBDUED_PALETTE),
  ...DIM_NEUTRAL,
  ...DARK_PRIMARY,
}

const DEFAULT_THEMES = {
  light: createTheme({scheme: 'light', name: 'light', palette: lightPalette_}),
  dark: createTheme({
    scheme: 'dark',
    name: 'dark',
    palette: darkPalette_,
    options: {shadowOpacity: 0.4},
  }),
  dim: createTheme({
    scheme: 'dark',
    name: 'dim',
    palette: dimPalette_,
    options: {shadowOpacity: 0.4},
  }),
}

export const themes = {
  lightPalette: DEFAULT_THEMES.light.palette,
  darkPalette: DEFAULT_THEMES.dark.palette,
  dimPalette: DEFAULT_THEMES.dim.palette,
  light: DEFAULT_THEMES.light,
  dark: DEFAULT_THEMES.dark,
  dim: DEFAULT_THEMES.dim,
}

/**
 * @deprecated use ALF and access palette from `useTheme()`
 */
export const lightPalette = DEFAULT_THEMES.light.palette
/**
 * @deprecated use ALF and access palette from `useTheme()`
 */
export const darkPalette = DEFAULT_THEMES.dark.palette
/**
 * @deprecated use ALF and access palette from `useTheme()`
 */
export const dimPalette = DEFAULT_THEMES.dim.palette
/**
 * @deprecated use ALF and access theme from `useTheme()`
 */
export const light = DEFAULT_THEMES.light
/**
 * @deprecated use ALF and access theme from `useTheme()`
 */
export const dark = DEFAULT_THEMES.dark
/**
 * @deprecated use ALF and access theme from `useTheme()`
 */
export const dim = DEFAULT_THEMES.dim
