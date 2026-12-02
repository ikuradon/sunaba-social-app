import {forwardRef} from 'react'
import Svg from 'react-native-svg'

import {SunabaMarkShapes} from '#/view/icons/SunabaMark'
import {type Props, useCommonSVGProps} from '#/components/icons/common'

/**
 * The sunaba mark in one colour, with the same props as the icon components,
 * for places that take an `icon` (menu items) or draw a glyph beside text.
 */
export const SunabaMarkIcon = forwardRef<Svg, Props>(
  function SunabaMarkIconImpl(props, ref) {
    const {fill, width, height, style} = useCommonSVGProps(props, '0 0 64 64')
    return (
      <Svg
        fill="none"
        ref={ref}
        viewBox="0 0 64 64"
        width={width}
        height={height}
        style={[style]}>
        <SunabaMarkShapes
          accent={fill}
          ink={fill}
          simple={Number(width) <= 32}
        />
      </Svg>
    )
  },
)
