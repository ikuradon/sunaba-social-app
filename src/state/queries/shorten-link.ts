export function useShortenLink() {
  return (inputUrl: string): Promise<{url: string}> => {
    /*
     * Bluesky's link shortener is not used: the long link is shared as is.
     */
    return Promise.resolve({url: inputUrl})
  }
}
