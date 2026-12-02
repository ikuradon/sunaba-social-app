import {type ReactNode} from 'react'
import {getPreferences} from '@bsky/sdk'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {renderHook, waitFor} from '@testing-library/react-native'

import {DISCOVER_FEED_URI, VIDEO_FEED_URI} from '#/lib/constants'
import {MOD_PROXY_DID} from '#/env'
import {preferencesQueryKey, usePreferencesQuery} from './index'

const THIRD_PARTY = 'did:plc:thirdpartylabeler234567abcd'
const BLUESKY_OFFICIAL = 'did:plc:ar7c4by46qjdydhdevvrndac'

/*
 * The PDS: its `app.bsky.actor.getPreferences` response is what the real
 * `getPreferences` action of the sdk reads. (The wire parsing of a lex client
 * does not run under jest here, so the client is a stand-in for it.)
 */
const mockApply = jest.fn()
const mockSave = jest.fn()
let mockPdsBody: unknown
let mockPdsClient: {
  did: string
  call: (method: unknown, ...args: unknown[]) => Promise<unknown>
}
const mockPdsCalls: unknown[] = []
function makePdsClient() {
  const client = {
    did: 'did:plc:me',
    call: (method: unknown, ...args: unknown[]): Promise<unknown> => {
      mockPdsCalls.push(method)
      // an sdk action is run against this client, a lexicon method is a request
      return Promise.resolve(
        typeof method === 'function'
          ? (method as (c: unknown, ...a: unknown[]) => unknown)(
              client,
              ...args,
            )
          : mockPdsBody,
      )
    },
  }
  return client
}

jest.mock('#/state/session', () => ({
  usePdsClient: () => mockPdsClient,
  useAppviewClient: () => ({}),
  useChatClient: () => ({}),
}))
jest.mock('#/state/session/moderation', () => ({
  applyLabelersToClient: (...args: unknown[]) => mockApply(...args),
  saveLabelers: (...args: unknown[]) => mockSave(...args),
}))
jest.mock('#/ageAssurance', () => ({
  useAgeAssurance: () => ({
    state: {access: 'full'},
    flags: {},
    Access: {Full: 'full'},
  }),
}))
jest.mock('#/ageAssurance/util', () => ({
  makeAgeRestrictedModerationPrefs: (prefs: unknown) => prefs,
}))
jest.mock('#/analytics', () => ({
  useAnalytics: () => ({metric: jest.fn()}),
}))

/** What the PDS answers to `app.bsky.actor.getPreferences`. */
function pdsResponse(labelerDids: string[]) {
  return {
    preferences: [
      {
        $type: 'app.bsky.actor.defs#labelersPref',
        labelers: labelerDids.map(did => ({did})),
      },
    ],
  }
}

function mockPdsResponds(body: unknown) {
  mockPdsBody = body
}

function setup(queryClient = new QueryClient()) {
  const hook = renderHook(() => usePreferencesQuery(), {
    wrapper: ({children}: {children: ReactNode}) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
  return {queryClient, ...hook}
}

describe('usePreferencesQuery with the PDS answering', () => {
  beforeEach(() => {
    mockPdsCalls.length = 0
    mockPdsClient = makePdsClient()
    mockApply.mockReset()
    mockSave.mockReset()
  })

  it('keeps only sunaba Ozone out of the subscriptions the PDS returns', async () => {
    mockPdsResponds(pdsResponse([BLUESKY_OFFICIAL, MOD_PROXY_DID, THIRD_PARTY]))
    const {result} = setup()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(
      result.current.data?.moderationPrefs.labelers.map(l => l.did),
    ).toEqual([MOD_PROXY_DID])
    // what is saved locally and put on the request headers is filtered too
    expect(mockSave).toHaveBeenCalledWith('did:plc:me', [MOD_PROXY_DID])
    for (const call of mockApply.mock.calls as unknown[][]) {
      expect(call[1]).toEqual([MOD_PROXY_DID])
    }
    expect(mockApply).toHaveBeenCalledTimes(2)
  })

  it('drops everything when the PDS only has other labelers', async () => {
    mockPdsResponds(pdsResponse([BLUESKY_OFFICIAL, THIRD_PARTY]))
    const {result} = setup()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.moderationPrefs.labelers).toEqual([])
    expect(mockSave).toHaveBeenCalledWith('did:plc:me', [])
  })

  it('does not read a cache entry written under the previous persisted version', async () => {
    /*
     * An old build persisted its preferences, with a third-party labeler in
     * them, under persistedVersion 1. The key now carries a newer version, so
     * the restored entry sits under a key nothing reads, and the query runs
     * against the PDS.
     */
    const oldKey = ['getPreferences', {}, {persistedVersion: 1}]
    expect(preferencesQueryKey).not.toEqual(oldKey)
    expect(preferencesQueryKey[2].persistedVersion).toBeGreaterThan(1)

    const queryClient = new QueryClient()
    queryClient.setQueryData(oldKey, {
      moderationPrefs: {labelers: [{did: THIRD_PARTY}]},
      savedFeeds: [],
    })
    mockPdsResponds(pdsResponse([MOD_PROXY_DID]))

    const {result} = setup(queryClient)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockPdsCalls.filter(m => m === getPreferences)).toHaveLength(1)
    expect(
      result.current.data?.moderationPrefs.labelers.map(l => l.did),
    ).toEqual([MOD_PROXY_DID])
  })

  it('drops the default feeds an older build saved, e.g. after an interrupted onboarding and a new login', async () => {
    mockPdsResponds({
      preferences: [
        {
          $type: 'app.bsky.actor.defs#savedFeedsPrefV2',
          items: [
            {id: '1', type: 'feed', value: DISCOVER_FEED_URI, pinned: true},
            {id: '2', type: 'timeline', value: 'following', pinned: true},
            {id: '3', type: 'feed', value: VIDEO_FEED_URI, pinned: true},
          ],
        },
      ],
    })
    const {result} = setup()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.savedFeeds.map(f => f.value)).toEqual([
      'following',
    ])
  })
})
