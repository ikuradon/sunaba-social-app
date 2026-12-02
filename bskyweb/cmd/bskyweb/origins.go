package main

// The public origins this deployment serves. They default to production and are
// overridden with APP_ORIGIN / EMBED_ORIGIN (see docs/sunaba-build.md), then set
// once in serve().
const (
	defaultAppOrigin   = "https://sunaba.network"
	defaultEmbedOrigin = "https://embed.sunaba.network"
)

var (
	appOrigin   = defaultAppOrigin
	embedOrigin = defaultEmbedOrigin
)
