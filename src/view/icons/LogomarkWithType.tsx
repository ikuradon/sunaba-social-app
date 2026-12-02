import Svg, {G, Path, type PathProps, type SvgProps} from 'react-native-svg'

import {MARK_SAND, SunabaMarkShapes} from '#/view/icons/SunabaMark'
import {WORDMARK_20} from '#/view/icons/sunabaWordmark'
import {useTheme} from '#/alf'

const MARK = 31
const GAP = 8
const WIDTH = MARK + GAP + WORDMARK_20.width
const ratio = MARK / WIDTH

export function LogomarkWithType({
  fill,
  ...rest
}: {fill?: PathProps['fill']} & SvgProps) {
  const t = useTheme()
  const size = parseInt(`${rest.width || 32}`)
  const color = fill || t.atoms.text.color
  const accent = fill || t.palette.primary_500

  return (
    <Svg
      fill="none"
      viewBox={`0 0 ${WIDTH} ${MARK}`}
      {...rest}
      width={size}
      height={Number(size) * ratio}>
      <G transform={`scale(${MARK / 64})`}>
        <SunabaMarkShapes
          accent={accent}
          ink={color}
          sand={fill || MARK_SAND[t.scheme]}
          simple
        />
      </G>
      <G
        transform={`translate(${MARK + GAP} ${(MARK - WORDMARK_20.height) / 2 + 3})`}>
        <Path d={WORDMARK_20.d} fill={color} />
      </G>
    </Svg>
  )
}
