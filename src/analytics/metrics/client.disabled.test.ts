import {MetricsClient} from './client'

jest.mock('#/lib/appState', () => ({
  onAppStateChange: jest.fn(() => ({remove: jest.fn()})),
}))

jest.mock('#/logger', () => ({
  Logger: {
    create: () => ({info: jest.fn(), debug: jest.fn(), error: jest.fn()}),
    Context: {Metric: 'metric'},
  },
}))

/* The sunaba default: no metrics host is configured. */
jest.mock('#/env', () => ({METRICS_API_HOST: '', IS_WEB: false}))

describe('MetricsClient without a metrics host', () => {
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('keeps events on the device: nothing is queued, flushed or sent', () => {
    const fetchMock = jest.fn()
    global.fetch = fetchMock
    const beacon = jest.fn()
    Object.defineProperty(globalThis, 'navigator', {
      value: {sendBeacon: beacon},
      configurable: true,
    })

    const client = new MetricsClient<{click: {button: string}}>()
    client.track('click', {button: 'ok'})
    client.flush()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(beacon).not.toHaveBeenCalled()
  })
})
