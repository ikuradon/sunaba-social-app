import {type ReactNode} from 'react'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {renderHook, waitFor} from '@testing-library/react-native'

import {MOD_PROXY_DID} from '#/env'
import {
  useLabelerInfoQuery,
  useLabelersDetailedInfoQuery,
  useLabelersInfoQuery,
} from '../labeler'

const THIRD_PARTY = 'did:plc:thirdpartylabeler234567abcd'
const BLUESKY_OFFICIAL = 'did:plc:ar7c4by46qjdydhdevvrndac'

const mockCall = jest.fn()

jest.mock('#/state/queries/preferences', () => ({
  preferencesQueryKey: ['getPreferences'],
}))
jest.mock('#/state/session', () => ({
  useAppviewClient: () => ({call: mockCall}),
  usePdsClient: () => ({call: jest.fn()}),
}))

function wrapper({children}: {children: ReactNode}) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      {children}
    </QueryClientProvider>
  )
}

/** The DIDs the AppView was asked about, over every call. */
function askedDids() {
  return (mockCall.mock.calls as [unknown, {dids?: string[]}?][]).flatMap(
    call => call[1]?.dids ?? [],
  )
}

describe('labeler queries only ask about sunaba Ozone', () => {
  beforeEach(() => {
    mockCall.mockReset().mockResolvedValue({views: []})
  })

  it('does not fetch the info of another labeler', () => {
    const {result} = renderHook(
      () => useLabelerInfoQuery({did: BLUESKY_OFFICIAL}),
      {wrapper},
    )
    // disabled: it never runs
    expect(result.current.fetchStatus).toBe('idle')
    expect(mockCall).not.toHaveBeenCalled()
  })

  it('fetches the info of sunaba Ozone', async () => {
    const {result} = renderHook(
      () => useLabelerInfoQuery({did: MOD_PROXY_DID}),
      {wrapper},
    )
    await waitFor(() => expect(mockCall).toHaveBeenCalled())
    expect(askedDids()).toEqual([MOD_PROXY_DID])
    expect(result.current).toBeDefined()
  })

  it.each([
    ['useLabelersInfoQuery', useLabelersInfoQuery],
    ['useLabelersDetailedInfoQuery', useLabelersDetailedInfoQuery],
  ])('%s drops every other DID from the request', async (_name, useQuery) => {
    renderHook(
      () => useQuery({dids: [BLUESKY_OFFICIAL, MOD_PROXY_DID, THIRD_PARTY]}),
      {wrapper},
    )
    await waitFor(() => expect(mockCall).toHaveBeenCalled())
    expect(askedDids()).toEqual([MOD_PROXY_DID])
  })

  it('makes no request when none of the DIDs is allowed', () => {
    const {result} = renderHook(
      () => useLabelersDetailedInfoQuery({dids: [BLUESKY_OFFICIAL]}),
      {wrapper},
    )
    expect(result.current.fetchStatus).toBe('idle')
    expect(mockCall).not.toHaveBeenCalled()
  })
})
