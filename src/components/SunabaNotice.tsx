import {View} from 'react-native'
import {Trans} from '@lingui/react/macro'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'

/** Brand ink, for text on the always-light welcome artwork. */
const ON_LIGHT_INK = '#3B2A1A'
const ON_LIGHT_BORDER = 'rgba(59, 42, 26, 0.25)'

/**
 * States that this is sunaba.network and not Bluesky's own app. It sits on the
 * landing page, in the right rail and in the drawer, so that the notice is
 * visible whichever way someone arrives.
 *
 * `onLight` is for the welcome modal, whose card is always the light sand
 * artwork whatever the theme is: the theme's greys would be pale on pale in
 * dark mode, so it uses the brand ink on the light artwork instead.
 *
 * The Japanese line is the fixed wording sunaba uses everywhere (web templates
 * included), so it is not run through translation.
 */
export function SunabaNotice({
  center = false,
  onLight = false,
}: {
  center?: boolean
  onLight?: boolean
}) {
  const t = useTheme()
  const style = [
    a.text_xs,
    a.leading_snug,
    onLight ? {color: ON_LIGHT_INK} : t.atoms.text_contrast_medium,
    center && a.text_center,
  ]

  return (
    <View
      testID="sunabaNotice"
      style={[
        a.gap_2xs,
        a.pt_md,
        a.border_t,
        onLight ? {borderColor: ON_LIGHT_BORDER} : t.atoms.border_contrast_low,
      ]}>
      <Text style={style}>
        これは sunaba.network です。Bluesky 公式のアプリではありません。
      </Text>
      <Text style={style}>
        <Trans>
          This is sunaba.network. It is not an official Bluesky app.
        </Trans>
      </Text>
    </View>
  )
}
