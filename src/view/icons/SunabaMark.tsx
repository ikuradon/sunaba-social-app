import Svg, {
  G,
  Path,
  type PathProps,
  Rect,
  type SvgProps,
} from 'react-native-svg'

/**
 * The sunaba mark (logo d3): a bucket seen from the front with its handle, a
 * shovel stood nearly upright in it (the blade is inside, out of sight), a
 * little sand showing at the rim, and an arc of sand as the ground, in a 64x64
 * box. The geometry is shared with `scripts/sunaba-brand.mjs`, which draws the
 * same mark into the favicons, app icons and social cards. Keep the two in
 * step.
 */
export const MARK_BUCKET =
  'M14 32.5h36l-3.8 19.5a3.6 3.6 0 0 1-3.6 3H21.4a3.6 3.6 0 0 1-3.6-3z'

/**
 * The sand showing above the rim, lighter than the bucket so that the two read
 * as separate things.
 */
export const MARK_SAND = {light: '#F2C879', dark: '#FFD596'}

/** Below this size the simple version (no handle, thicker strokes) is used. */
export const MARK_SIMPLE_MAX_SIZE = 32

/**
 * The mark's shapes, to be placed inside an existing `<Svg>` (the lockups do
 * this). `accent` colours the bucket and the ground, `ink` the shovel, rim and
 * handle, `sand` the sand showing above the rim (it defaults to `accent`).
 */
export function SunabaMarkShapes({
  accent,
  ink,
  sand = accent,
  simple = false,
}: {
  accent: PathProps['fill']
  ink: PathProps['fill']
  sand?: PathProps['fill']
  simple?: boolean
}) {
  if (simple) {
    return (
      <>
        <Path
          d="M2 60.5q30-6 60 0"
          stroke={accent}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <Path d={MARK_BUCKET} transform="translate(0 -1)" fill={accent} />
        <Path d="M14 26C19 17 27 17 32 20C37 17 45 17 50 26z" fill={sand} />
        <G transform="translate(35 1) rotate(7)">
          <Rect x="-3.2" y="0" width="6.4" height="30" rx="3.2" fill={ink} />
          <Rect x="-8" y="-1" width="16" height="7" rx="3.5" fill={ink} />
        </G>
        <Rect x="10" y="25" width="44" height="7" rx="3.5" fill={ink} />
      </>
    )
  }
  return (
    <>
      <Path
        d="M3 61q29-6 58 0"
        stroke={accent}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <Path
        d="M15 26C15 6 49 6 49 26"
        stroke={ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Path d={MARK_BUCKET} fill={accent} />
      <Path
        d="M16 26C20 19 26 18 31 20C35 21.5 38 18.5 42 20C45 21.5 47 23.5 48 26z"
        fill={sand}
      />
      <G transform="translate(35 2) rotate(7)">
        <Rect x="-2.4" y="0" width="4.8" height="29" rx="2.4" fill={ink} />
        <Rect x="-6.5" y="-1.5" width="13" height="5" rx="2.5" fill={ink} />
      </G>
      <Rect x="12" y="25.5" width="40" height="5.5" rx="2.75" fill={ink} />
    </>
  )
}

export function SunabaMark({
  accent,
  ink,
  sand,
  size,
  ...rest
}: {
  accent: PathProps['fill']
  ink: PathProps['fill']
  sand?: PathProps['fill']
  size: number
} & Omit<SvgProps, 'width' | 'height'>) {
  return (
    <Svg fill="none" viewBox="0 0 64 64" {...rest} width={size} height={size}>
      <SunabaMarkShapes
        accent={accent}
        ink={ink}
        sand={sand}
        simple={size <= MARK_SIMPLE_MAX_SIZE}
      />
    </Svg>
  )
}
