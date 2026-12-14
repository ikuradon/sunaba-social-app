import {describe, expect, it, jest} from '@jest/globals'

import {
  Features,
  features,
  getTargetedFeatures,
  isOnForBetaUser,
} from '#/analytics/features'

jest.mock('#/analytics/features/bootstrap', () => ({
  readFeatureBootstrap: () => undefined,
}))

describe('gates that are on without GrowthBook', () => {
  it('turns on post editing', () => {
    expect(features.isOn(Features.PostEditingEnable)).toBe(true)
  })

  it('leaves every other gate off', () => {
    const on = Object.values(Features).filter(key => features.isOn(key))
    expect(on).toEqual([Features.PostEditingEnable])
  })

  it('does not treat them as beta features', () => {
    expect(isOnForBetaUser(Features.PostEditingEnable)).toBe(false)
    expect(getTargetedFeatures({_: () => ''} as never)).toEqual([])
  })
})
