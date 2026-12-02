import {afterEach, describe, expect, it, jest} from '@jest/globals'

import {checkSafelink} from './safelink'

describe('checkSafelink', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('reports no rule without asking anyone', async () => {
    /*
     * The lookup belonged to Bluesky's link service, which sunaba does not use,
     * so a link never leaves the device to be checked.
     */
    const fetch = jest.spyOn(global, 'fetch')
    await expect(checkSafelink('https://scam.com/x')).resolves.toBe('none')
    await expect(checkSafelink('https://example.com')).resolves.toBe('none')
    expect(fetch).not.toHaveBeenCalled()
  })
})
