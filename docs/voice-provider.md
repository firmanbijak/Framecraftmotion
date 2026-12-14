# V8-5 — Voice Provider Interface

**Status:** interface shell only; disabled and not connected by default.

```js
const status = FramecraftVoiceProvider.getStatus();
// {
//   status: 'disabled',
//   connection: 'not_connected',
//   enabled: false,
//   connected: false,
//   available: false,
//   provider: null,
//   reason: 'VOICE_PROVIDER_DISABLED'
// }

const result = await FramecraftVoiceProvider.synthesize(request);
// { ok: false, status: 'disabled', reason: 'VOICE_PROVIDER_DISABLED', audio: null }
```

## Contract

- `getStatus()` returns the immutable, truthful provider state.
- `synthesize(request)` always returns a disabled result. It does not inspect or retain the request.
- `cancel()` returns the same disabled result; no job is started.
- `dispose()` returns the disabled status.
- The interface has no connect, configure, or credential-setting method.

## Security boundary

The standalone browser-loadable module lives at `v8/voice-provider.js`. The main UI loads it only to read its immutable status through the separate `v8/voice-provider-status.js` adapter. The adapter never calls synthesis or cancellation. Neither module synthesizes, plays, uploads, persists, or transmits audio. They contain no provider SDK, network transport, backend, payment path, or credential. Any future provider implementation must keep provider secrets exclusively on the server; API keys must never be sent to or stored in browser code.

NO NOSE remains `REVIEW_REQUIRED`. Paid/provider/backend/payment activation remains OFF.


## Main UI status

The main application and the `dist` entrypoint load the local V8-5 shell only to read `getStatus()` and display `disabled · not_connected`. If the shell is missing, throws, or reports any unexpected state, the UI displays `unavailable · not connected`. The UI never calls synthesis or cancellation and does not activate audio, network, backend, payment, or provider services. No API key or credential is present in browser code.
