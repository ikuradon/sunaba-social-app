import {type ReactNode} from 'react'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {act, renderHook, waitFor} from '@testing-library/react-native'

import {MOD_PROXY_SERVICE} from '#/lib/constants'
import {MOD_PROXY_DID} from '#/env'
import {com, tools} from '#/lexicons'
import {useSubmitReportMutation} from './action'
import {initialState, type ReportState} from './state'
import {type ParsedReportSubject} from './types'

const mockCall = jest.fn()
const mockFirstPartyCall = jest.fn()

jest.mock('@lingui/react', () => ({
  useLingui: () => ({_: (value: {message: string}) => value.message}),
}))
jest.mock('#/logger', () => ({logger: {info: jest.fn()}}))
jest.mock('#/state/session', () => ({
  useFirstPartyProxyClient: () => ({call: mockFirstPartyCall}),
  useThirdPartyProxyClient: () => ({call: mockCall}),
}))

const labelerDid = MOD_PROXY_DID
const state = {
  ...initialState,
  selectedOption: {
    title: 'Spam',
    reason: tools.ozone.report.defs.reasonMisleadingSpam.value,
  },
  selectedLabeler: {
    creator: {did: labelerDid, handle: 'labeler.test'},
    reasonTypes: [],
  },
  details: 'some details',
  includeVideoTimestamp: true,
} as unknown as ReportState

const ref = {
  uri: 'at://did:plc:6ayddqghxhciedbaofoxkcbs/app.test.thing/3kabc',
  cid: 'bafyreicl6ujc6ncfktctxxroxognfn7d2fqavvrryoc2lv6m4i6hpbkfti',
  nsid: 'app.test.thing',
}

const subjects: [string, ParsedReportSubject][] = [
  ['article', {type: 'article', ...ref}],
  ['photo', {type: 'photo', ...ref}],
  ['publication', {type: 'publication', ...ref}],
  ['gallery', {type: 'gallery', ...ref}],
  ['livestream', {type: 'livestream', ...ref}],
  ['record', {type: 'record', ...ref}],
  ['an existing record type', {type: 'feed', ...ref}],
]

describe('useSubmitReportMutation', () => {
  const dev = __DEV__

  beforeEach(() => {
    mockCall.mockReset().mockResolvedValue(undefined)
    mockFirstPartyCall.mockReset().mockResolvedValue(undefined)
    // The development dry run would otherwise skip the (mocked) request.
    ;(globalThis as unknown as {__DEV__: boolean}).__DEV__ = false
  })
  afterEach(() => {
    ;(globalThis as unknown as {__DEV__: boolean}).__DEV__ = dev
  })

  it.each(subjects)(
    'submits %s as a strongRef to sunaba Ozone',
    async (_n, subject) => {
      const queryClient = new QueryClient()
      const {result} = renderHook(() => useSubmitReportMutation(), {
        wrapper: ({children}: {children: ReactNode}) => (
          <QueryClientProvider client={queryClient}>
            {children}
          </QueryClientProvider>
        ),
      })

      await act(async () => {
        await result.current.mutateAsync({
          subject,
          state,
          videoTimestampSeconds: 12,
        })
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(mockFirstPartyCall).toHaveBeenCalledTimes(1)
      expect(mockFirstPartyCall).toHaveBeenCalledWith(
        com.atproto.moderation.createReport,
        {
          reasonType: tools.ozone.report.defs.reasonMisleadingSpam.value,
          reason: 'some details',
          subject: {
            $type: 'com.atproto.repo.strongRef',
            uri: ref.uri,
            cid: ref.cid,
          },
        },
        expect.objectContaining({service: MOD_PROXY_SERVICE}),
      )
      expect(mockCall).not.toHaveBeenCalled()
    },
  )
  it("sends atproto-proxy to the build's Ozone and nothing else", async () => {
    expect(MOD_PROXY_SERVICE).toBe(`${MOD_PROXY_DID}#atproto_labeler`)
    const queryClient = new QueryClient()
    const {result} = renderHook(() => useSubmitReportMutation(), {
      wrapper: ({children}: {children: ReactNode}) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    })
    await act(async () => {
      await result.current.mutateAsync({
        subject: {type: 'record', ...ref},
        state,
      })
    })
    expect(
      (
        mockFirstPartyCall.mock.calls as [
          unknown,
          unknown,
          {service?: string},
        ][]
      )[0][2].service,
    ).toBe(`${MOD_PROXY_DID}#atproto_labeler`)
  })

  it.each([
    'did:plc:ar7c4by46qjdydhdevvrndac',
    'did:plc:thirdpartylabeler234567abcd',
  ])(
    'refuses to send when the selected service is %s (e.g. restored from an old cache)',
    async did => {
      const queryClient = new QueryClient()
      const {result} = renderHook(() => useSubmitReportMutation(), {
        wrapper: ({children}: {children: ReactNode}) => (
          <QueryClientProvider client={queryClient}>
            {children}
          </QueryClientProvider>
        ),
      })
      const other = {
        ...state,
        selectedLabeler: {
          creator: {did, handle: 'other.test'},
          reasonTypes: [],
        },
      } as unknown as ReportState

      await act(async () => {
        await expect(
          result.current.mutateAsync({
            subject: {type: 'record', ...ref},
            state: other,
          }),
        ).rejects.toThrow()
      })
      expect(mockCall).not.toHaveBeenCalled()
      expect(mockFirstPartyCall).not.toHaveBeenCalled()
    },
  )
})
