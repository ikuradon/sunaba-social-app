import {View} from 'react-native'
import {Trans} from '@lingui/react/macro'

import {useLoggedOutViewControls} from '#/state/shell/logged-out'
import {CenteredView} from '#/view/com/util/Views'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {useHeaderOffset} from '#/components/hooks/useHeaderOffset'
import {SunabaNotice} from '#/components/SunabaNotice'
import {Text} from '#/components/Typography'

/**
 * What a signed-out visitor sees on the home tab. There is no public feed to
 * show yet (sunaba does not run a discovery feed), so this says so and offers
 * sign-in instead of requesting one that does not exist.
 */
export function GuestHome() {
  const t = useTheme()
  const headerOffset = useHeaderOffset()
  const {setShowLoggedOut} = useLoggedOutViewControls()

  return (
    <CenteredView sideBorders style={[a.h_full_vh]}>
      <View
        testID="guestHome"
        style={[
          a.align_center,
          a.gap_lg,
          a.px_xl,
          a.py_3xl,
          {paddingTop: headerOffset + a.py_3xl.paddingTop},
        ]}>
        <Text style={[a.text_xl, a.font_semi_bold, a.text_center]}>
          <Trans>Sign in to see your feed</Trans>
        </Text>
        <Text
          style={[
            a.text_md,
            a.text_center,
            a.leading_snug,
            t.atoms.text_contrast_medium,
            {maxWidth: 340},
          ]}>
          <Trans>
            Posts from the people you follow show up here once you have an
            account.
          </Trans>
        </Text>
        <Button
          label="Sign in"
          size="large"
          variant="solid"
          color="primary"
          onPress={() => setShowLoggedOut(true)}>
          <ButtonText>
            <Trans>Sign in or create an account</Trans>
          </ButtonText>
        </Button>
        <View style={[a.w_full, {maxWidth: 340}]}>
          <SunabaNotice center />
        </View>
      </View>
    </CenteredView>
  )
}
