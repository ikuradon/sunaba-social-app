import {describe, expect, it} from '@jest/globals'

import {createInitialOnboardingState, reducer} from '#/screens/Onboarding/state'

/*
 * sunaba's AppView does not serve the onboarding suggestions (501), so the
 * suggested accounts and starter packs steps must never be reached.
 */
describe('onboarding steps', () => {
  it('goes from interests straight to finished', () => {
    let state = createInitialOnboardingState({
      starterPacksStepEnabled: false,
      findContactsStepEnabled: false,
    })
    const seen = [state.activeStep]
    for (let i = 0; i < 5 && state.activeStep !== 'finished'; i++) {
      state = reducer(state, {type: 'next'})
      seen.push(state.activeStep)
    }
    expect(seen).toEqual(['profile', 'interests', 'finished'])
  })

  it('turns off both suggestion steps by default', () => {
    const {screens} = createInitialOnboardingState()
    expect(screens['suggested-accounts']).toBe(false)
    expect(screens['suggested-starterpacks']).toBe(false)
  })
})
