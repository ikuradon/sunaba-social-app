import {overwriteSavedFeeds} from '@bsky/sdk'

import {DISCOVER_FEED_URI, VIDEO_FEED_URI} from '#/lib/constants'

const mockCall = jest.fn()

jest.mock('@atproto/lex-password-session', () => ({
  PasswordSession: {
    createAccount: jest.fn(() =>
      Promise.resolve({
        session: {
          did: 'did:plc:newaccount234567abcdefg',
          handle: 'new.sunaba.test',
          service: 'https://pds.sunaba.test',
          accessJwt: 'a',
          refreshJwt: 'r',
        },
      }),
    ),
  },
}))
jest.mock('../session-core', () => ({
  buildBundle: () => ({pdsClient: {call: mockCall}, appviewClient: {}}),
  finishPreparation: () =>
    Promise.resolve({did: 'did:plc:newaccount234567abcdefg'}),
  makeSessionHooks: () => ({arm: jest.fn(), kill: jest.fn()}),
  registerBundleKillSwitch: jest.fn(),
}))
jest.mock('../session-data', () => ({
  sessionDataToSessionAccount: (s: object) => ({...s, active: true}),
}))
jest.mock('../moderation', () => ({configureModerationForAccount: jest.fn()}))
jest.mock('#/state/birthdate', () => ({
  snoozeBirthdateUpdateAllowedForDid: jest.fn(),
}))
jest.mock('#/state/queries/messages/restrictChatSettings', () => ({
  restrictChatSettings: jest.fn(),
}))
jest.mock('#/state/shell/reminders', () => ({
  snoozeEmailConfirmationPrompt: jest.fn(),
}))
jest.mock('#/ageAssurance/data', () => ({
  prefetchAgeAssuranceServerData: () => Promise.resolve(),
  setBirthdateForDid: jest.fn(),
  setCreatedAtForDid: jest.fn(),
}))
jest.mock('#/ageAssurance/state', () => ({
  unsafeGetAndComputeAgeAssurance: () => ({flags: {}}),
}))
jest.mock('#/analytics', () => ({
  features: {refresh: () => Promise.resolve()},
}))
jest.mock('#/logger', () => ({
  logger: {info: jest.fn(), error: jest.fn(), debug: jest.fn()},
}))

import {createSessionBundleAndCreateAccount} from '../create-account'

describe('createSessionBundleAndCreateAccount saved feeds', () => {
  beforeEach(() => {
    mockCall.mockReset().mockResolvedValue(undefined)
  })

  it.each(['https://sunaba.io', 'https://pds.sunaba.test'])(
    'saves Following alone right after sign-up on %s',
    async service => {
      await createSessionBundleAndCreateAccount(
        {
          service,
          email: 'a@example.test',
          password: 'pw',
          handle: 'new.sunaba.test',
          birthDate: new Date('2000-01-01'),
        },
        jest.fn(),
      )
      // let the background post-signup writes run
      await new Promise(resolve => setTimeout(resolve, 20))

      const writes = (mockCall.mock.calls as unknown[][]).filter(
        c => c[0] === overwriteSavedFeeds,
      )
      expect(writes).toHaveLength(1)
      const feeds = writes[0][1] as {type: string; value: string}[]
      expect(feeds.map(f => f.value)).toEqual(['following'])
      // nothing of Bluesky's defaults, so an interrupted onboarding leaves none
      const values = JSON.stringify(feeds)
      expect(values).not.toContain(DISCOVER_FEED_URI)
      expect(values).not.toContain(VIDEO_FEED_URI)
    },
  )
})
