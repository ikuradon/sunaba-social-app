import {forwardRef} from 'react'
import {type TextProps} from 'react-native'
import {type PathProps, type SvgProps} from 'react-native-svg'

import {MARK_SAND, SunabaMark} from '#/view/icons/SunabaMark'
import {flatten, useTheme} from '#/alf'

type Props = {
  /**
   * Kept for the callers that used to opt out of the mascot variants. sunaba
   * has none, so it has no effect.
   */
  allowVariants?: boolean
  /**
   * Draws the whole mark in one colour. Without it the bucket is the theme's
   * accent, the shovel is the text colour and the sand is a lighter tone.
   */
  fill?: PathProps['fill']
  style?: TextProps['style']
} & Omit<SvgProps, 'style'>

export const Logo = forwardRef(function LogoImpl(props: Props, ref) {
  const t = useTheme()
  const {allowVariants: _allowVariants, fill, ...rest} = props
  const styles = flatten(props.style)
  // @ts-expect-error it's fiiiiine
  const size = parseInt(rest.width || 32, 10)
  const color = fill && fill !== 'sky' ? fill : styles?.color

  return (
    <SunabaMark
      // @ts-expect-error it's fiiiiine
      ref={ref}
      {...rest}
      size={size}
      accent={color || t.palette.primary_500}
      ink={color || t.atoms.text.color}
      sand={color || MARK_SAND[t.scheme]}
      style={[{width: size, height: size}, styles]}
    />
  )
})
