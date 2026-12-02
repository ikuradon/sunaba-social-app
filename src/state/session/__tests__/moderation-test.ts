import {Client} from '@atproto/lex'
import {PasswordSession} from '@atproto/lex-password-session'
import {beforeEach, describe, expect, it, jest} from '@jest/globals'

jest.mock('#/storage', () => ({
  account: {
    get: jest.fn(),
    set: jest.fn(),
  },
  device: {
    get: jest.fn(),
  },
}))

jest.mock('#/state/events', () => ({
  emitNetworkConfirmed: jest.fn(),
  emitNetworkLost: jest.fn(),
}))

jest.mock('#/analytics/identifiers', () => ({
  getDeviceId: () => 'device-123',
  getSessionId: () => 'session-456',
}))

jest.mock('jwt-decode', () => ({
  jwtDecode() {
    return {scope: 'com.atproto.access'}
  },
}))

import {MOD_PROXY_SERVICE} from '#/lib/constants'
import {MOD_PROXY_DID} from '#/env'
import {app, chat} from '#/lexicons'
import {account} from '#/storage'
import {
  configureGlobalAppLabelers,
  filterAllowedLabelers,
  filterModerationPrefsLabelers,
  isAllowedLabeler,
  isNonConfigurableModerationAuthority,
} from '../additional-moderation-authorities'
import {buildAppviewClient, buildChatClient} from '../clients'
import {
  applyLabelersToClient,
  configureModerationForAccount,
  configureModerationForGuest,
  readLabelers,
  saveLabelers,
} from '../moderation'
import {sessionAccountToSessionData} from '../session-data'
import {
  asFetch,
  HANDLE,
  json,
  makeAccount,
  makeMockFetch,
  type MockFetch,
} from './mock-fetch'

/*
 * Labelers that must never reach a request. They are spelled out on purpose:
 * this is the list the sunaba build is checked against.
 */
const BLUESKY_OFFICIAL_LABELER = 'did:plc:ar7c4by46qjdydhdevvrndac'
const REGIONAL_LABELERS = [
  'did:plc:ekitcvx7uwnauoqy5oest3hm', // BR
  'did:plc:r55ow3tocux5kafs5dq445fy', // DE
  'did:plc:crm2agcxvvlj6hilnjdc4hox', // RU
  'did:plc:gvkp7euswjjrctjmqwhhfzif', // GB
  'did:plc:dsynw7isrf2eqlhcjx3ffnmt', // AU
  'did:plc:cquoj7aozvmkud2gifeinkda', // TR
  'did:plc:vhgppeyjwgrr37vm4v6ggd5a', // JP
  'did:plc:zlbbuj5nov4ixhvgl3bj47em', // ES
  'did:plc:zrp6a3tvprrsgawsbswbxu7m', // PK
  'did:plc:srr4rdvgzkbx6t7fxqtt6j5t', // IN
  'did:plc:z57lz5dhgz2dkjogoysm3vut', // EU
]
const THIRD_PARTY_LABELER = 'did:plc:thirdpartylabeler234567abcd'
const NOT_ALLOWED = [
  BLUESKY_OFFICIAL_LABELER,
  ...REGIONAL_LABELERS,
  THIRD_PARTY_LABELER,
]

/** The `atproto-accept-labelers` entries a mock fetch saw for an nsid. */
function acceptLabelers(mock: MockFetch, nsid: string): string[] {
  const call = mock.mock.calls.find(c => {
    const url = c[0] instanceof URL ? c[0].href : String(c[0])
    return url.includes(`/xrpc/${nsid}`)
  })
  const value = new Headers(call?.[1]?.headers).get('atproto-accept-labelers')
  return (value ?? '')
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean)
}

function makeSession(fetchMock: MockFetch) {
  return new PasswordSession(sessionAccountToSessionData(makeAccount()), {
    fetch: asFetch(fetchMock),
  })
}

describe('labeler allow-list', () => {
  it('allows sunaba Ozone and nothing else by default', () => {
    expect(isAllowedLabeler(MOD_PROXY_DID)).toBe(true)
    for (const did of NOT_ALLOWED) {
      expect(isAllowedLabeler(did)).toBe(false)
    }
  })

  it('never lists Bluesky or a regional authority as allowed', () => {
    expect(isAllowedLabeler(BLUESKY_OFFICIAL_LABELER)).toBe(false)
    for (const did of REGIONAL_LABELERS) {
      expect(isAllowedLabeler(did)).toBe(false)
    }
  })

  it('filters a list of DIDs', () => {
    expect(
      filterAllowedLabelers([...NOT_ALLOWED, MOD_PROXY_DID, 'did:web:x.test']),
    ).toEqual([MOD_PROXY_DID])
  })

  it('filters the labelers in saved moderation prefs, keeping the rest', () => {
    const prefs = {
      adultContentEnabled: true,
      labelers: [
        {did: BLUESKY_OFFICIAL_LABELER, labels: {}},
        {did: MOD_PROXY_DID, labels: {porn: 'warn'}},
        {did: THIRD_PARTY_LABELER, labels: {}},
      ],
    }
    expect(filterModerationPrefsLabelers(prefs)).toEqual({
      adultContentEnabled: true,
      labelers: [{did: MOD_PROXY_DID, labels: {porn: 'warn'}}],
    })
  })

  it('has no non-configurable regional authorities', () => {
    for (const did of REGIONAL_LABELERS) {
      expect(isNonConfigurableModerationAuthority(did)).toBe(false)
    }
  })
})

describe('global app labelers', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    configureGlobalAppLabelers([])
  })

  it('drops everything outside the allow-list', () => {
    configureGlobalAppLabelers([...NOT_ALLOWED, MOD_PROXY_DID])
    expect(Client.appLabelers).toEqual([MOD_PROXY_DID])
  })

  it('is sunaba Ozone alone for a guest', () => {
    configureModerationForGuest()
    expect(Client.appLabelers).toEqual([MOD_PROXY_DID])
  })

  it('is sunaba Ozone alone for an account, with no regional authority', () => {
    jest.mocked(account.get).mockReturnValue(undefined)
    configureModerationForAccount(
      {
        appviewClient: {setLabelers: jest.fn()} as unknown as Client,
        chatClient: {setLabelers: jest.fn()} as unknown as Client,
      },
      makeAccount({handle: 'alice.example.com'}),
    )
    expect(Client.appLabelers).toEqual([MOD_PROXY_DID])
  })

  it('does not look the moderation authority up through a test handle', () => {
    /*
     * Handles ending in `.test` used to resolve `mod-authority.test` and
     * install whatever DID came back as the global authority.
     */
    const call = jest.fn()
    jest.mocked(account.get).mockReturnValue(undefined)
    configureModerationForAccount(
      {
        appviewClient: {setLabelers: jest.fn(), call} as unknown as Client,
        chatClient: {setLabelers: jest.fn()} as unknown as Client,
      },
      makeAccount({handle: 'alice.pds.sunaba.test'}),
    )
    expect(call).not.toHaveBeenCalled()
    expect(Client.appLabelers).toEqual([MOD_PROXY_DID])
  })
})

describe('account subscriptions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    configureGlobalAppLabelers([])
  })

  it('applies none of the cached labelers outside the allow-list', () => {
    const appviewClient = {setLabelers: jest.fn()} as unknown as Client
    const chatClient = {setLabelers: jest.fn()} as unknown as Client
    jest
      .mocked(account.get)
      .mockReturnValue([...NOT_ALLOWED, MOD_PROXY_DID] as never)

    configureModerationForAccount(
      {appviewClient, chatClient},
      makeAccount({handle: 'alice.example.com'}),
    )

    /* The allowed one is already sent globally, so nothing is left per client. */
    expect(appviewClient.setLabelers).toHaveBeenCalledWith([])
    expect(chatClient.setLabelers).toHaveBeenCalledWith([])
  })

  it('filters what the PDS preferences subscribe to', () => {
    const client = {setLabelers: jest.fn()} as unknown as Client
    applyLabelersToClient(client, [...NOT_ALLOWED, MOD_PROXY_DID])
    expect(client.setLabelers).toHaveBeenCalledWith([])
  })

  it('does not write disallowed labelers to the local cache', () => {
    saveLabelers('did:plc:me', [...NOT_ALLOWED, MOD_PROXY_DID])
    expect(account.set).toHaveBeenCalledWith(
      ['did:plc:me', 'labelers'],
      [MOD_PROXY_DID],
    )
  })

  it('does not read disallowed labelers back from a cache another build wrote', () => {
    jest
      .mocked(account.get)
      .mockReturnValue([BLUESKY_OFFICIAL_LABELER, MOD_PROXY_DID] as never)
    expect(readLabelers('did:plc:me')).toEqual([MOD_PROXY_DID])
  })
})

describe('request headers', () => {
  let fetchMock: MockFetch

  beforeEach(() => {
    jest.clearAllMocks()
    configureGlobalAppLabelers([])
    fetchMock = makeMockFetch({
      'app.bsky.actor.getProfile': () =>
        json({did: 'did:plc:x', handle: HANDLE}),
      'chat.bsky.convo.listConvos': () => json({convos: []}),
    })
    /* A cache and saved preferences that are full of other labelers. */
    jest
      .mocked(account.get)
      .mockReturnValue([...NOT_ALLOWED, MOD_PROXY_DID] as never)
  })

  it('sends only sunaba Ozone to the appview, after a restart with a poisoned cache', async () => {
    const appviewClient = buildAppviewClient(makeSession(fetchMock))
    const chatClient = buildChatClient(makeSession(fetchMock))
    configureModerationForAccount(
      {appviewClient, chatClient},
      makeAccount({handle: 'alice.example.com'}),
    )
    /* ...and then the preferences query puts the same subscriptions through. */
    applyLabelersToClient(appviewClient, [...NOT_ALLOWED, MOD_PROXY_DID])
    applyLabelersToClient(chatClient, [...NOT_ALLOWED, MOD_PROXY_DID])

    await appviewClient.call(app.bsky.actor.getProfile, {actor: HANDLE})
    await chatClient.call(chat.bsky.convo.listConvos, {}).catch(() => {})

    expect(acceptLabelers(fetchMock, 'app.bsky.actor.getProfile')).toEqual([
      `${MOD_PROXY_DID};redact`,
    ])
    expect(acceptLabelers(fetchMock, 'chat.bsky.convo.listConvos')).toEqual([
      `${MOD_PROXY_DID};redact`,
    ])
  })

  it('sends only sunaba Ozone to a logged-out read', async () => {
    configureModerationForGuest()
    const client = new Client(
      {
        did: undefined,
        fetchHandler: (path: string, init: RequestInit) =>
          asFetch(fetchMock)(`https://appview.test${path}`, init),
      },
      {},
    )

    await client.call(app.bsky.actor.getProfile, {actor: HANDLE})

    expect(acceptLabelers(fetchMock, 'app.bsky.actor.getProfile')).toEqual([
      `${MOD_PROXY_DID};redact`,
    ])
  })

  it('sends no labeler header, nor any of the other DIDs, anywhere', async () => {
    const appviewClient = buildAppviewClient(makeSession(fetchMock))
    configureModerationForAccount(
      {appviewClient, chatClient: buildChatClient(makeSession(fetchMock))},
      makeAccount({handle: 'alice.example.com'}),
    )
    await appviewClient.call(app.bsky.actor.getProfile, {actor: HANDLE})

    const everything = JSON.stringify(
      fetchMock.mock.calls.map(c => [String(c[0]), c[1]?.headers]),
    )
    for (const did of NOT_ALLOWED) {
      expect(everything).not.toContain(did)
    }
  })
})

describe('report destination', () => {
  it('sends reports to sunaba Ozone', () => {
    expect(MOD_PROXY_SERVICE).toBe(`${MOD_PROXY_DID}#atproto_labeler`)
    expect(MOD_PROXY_SERVICE).not.toContain(BLUESKY_OFFICIAL_LABELER)
  })
})
