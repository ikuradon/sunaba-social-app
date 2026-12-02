import Svg, {Path, type PathProps, type SvgProps} from 'react-native-svg'

import {usePalette} from '#/lib/hooks/usePalette'
import {WORDMARK_17} from '#/view/icons/sunabaWordmark'

const ratio = WORDMARK_17.height / WORDMARK_17.width

export function Logotype({
  fill,
  ...rest
}: {fill?: PathProps['fill']} & SvgProps) {
  const pal = usePalette('default')
  // @ts-expect-error it's fiiiiine
  const size = parseInt(rest.width || 32)

  return (
    <Svg
      fill="none"
      viewBox={`0 0 ${WORDMARK_17.width} ${WORDMARK_17.height}`}
      {...rest}
      width={size}
      height={Number(size) * ratio}>
      <Path d={WORDMARK_17.d} fill={fill || pal.text.color} />
    </Svg>
  )
}
