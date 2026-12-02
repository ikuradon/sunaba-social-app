## @bsky/sdk Patch

### Replace Bluesky's service addresses in `api`

`dist/api.js` exports `api`: the DIDs and URLs of Bluesky's AppView, chat service
and moderation labeler (`did:plc:ar7c4by46qjdydhdevvrndac`). The patch swaps them
for sunaba's own (AppView, Ozone) and for a never-resolving `.invalid` name for
chat, so nothing that reads `api` can reach, or send a label request to, a
Bluesky service.

The app does not read `api`: it takes its addresses from `src/env/sunaba.ts`,
which each build can set. The patch exists so the shipped bundle, and the
`sunaba-audit` bundle scan, never contain the official values even if a
dependency pulls the module in.

**TODO: Remove if `@bsky/sdk` stops hard-coding Bluesky's addresses.**
