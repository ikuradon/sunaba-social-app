import {type PathProps, type SvgProps} from 'react-native-svg'

import {usePalette} from '#/lib/hooks/usePalette'
import {SunabaMark} from '#/view/icons/SunabaMark'

export function Logomark({
  fill,
  ...rest
}: {fill?: PathProps['fill']} & SvgProps) {
  const pal = usePalette('default')
  // @ts-expect-error it's fiiiiine
  const size = parseInt(rest.width || 32)
  const color = fill || pal.text.color

  return <SunabaMark {...rest} size={size} accent={color} ink={color} />
}
