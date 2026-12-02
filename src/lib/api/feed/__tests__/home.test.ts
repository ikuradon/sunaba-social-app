import {type Client} from '@atproto/lex'

import {FEATURES} from '#/env'
import {app} from '#/lexicons'
import {FALLBACK_MARKER_POST, HomeFeedAPI} from '../home'

jest.mock('#/state/preferences/languages', () => ({
  getAppLanguageAsContentLanguage: () => '',
  getContentLanguages: () => [],
}))

function post(name: string) {
  return {post: {uri: name}} as unknown as app.bsky.feed.defs.FeedViewPost
}

function createApi() {
  const call = jest.fn((method: unknown) => {
    if (method === app.bsky.feed.getTimeline) {
      // the one page of posts there is: no cursor after it
      return {feed: [post('timeline')]}
    }
    // Discover is not provided: asking for it fails
    throw new Error('400 Discover is not provided')
  })
  const api = new HomeFeedAPI({
    client: {did: 'did:plc:viewer', call} as unknown as Client,
  })
  return {api, call}
}

describe('HomeFeedAPI (Following with the Discover fallback off)', () => {
  const initial = FEATURES.discoverFallback
  beforeEach(() => {
    FEATURES.discoverFallback = false
  })
  afterEach(() => {
    FEATURES.discoverFallback = initial
  })

  it('returns the one page of Following posts and does not ask for Discover', async () => {
    const {api, call} = createApi()

    const res = await api.fetch({cursor: '', limit: 30})

    expect(res.feed).toEqual([post('timeline')])
    expect(res.cursor).toBeUndefined()
    expect(call).toHaveBeenCalledTimes(1)
    expect(call.mock.calls[0][0]).toBe(app.bsky.feed.getTimeline)
  })

  it('runs out into Discover only when the fallback is on', async () => {
    FEATURES.discoverFallback = true
    const dev = __DEV__
    // in dev the fallback stops at its marker instead of fetching Discover
    Object.assign(globalThis, {__DEV__: true})
    try {
      const {api, call} = createApi()
      const res = await api.fetch({cursor: '', limit: 30})
      expect(res.feed).toEqual([post('timeline'), FALLBACK_MARKER_POST])
      expect(call).toHaveBeenCalledTimes(1)
    } finally {
      Object.assign(globalThis, {__DEV__: dev})
    }
  })
})
