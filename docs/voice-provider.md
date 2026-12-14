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

This module is deliberately not wired into the application UI and does not synthesize, play, upload, persist, or transmit audio. It contains no provider SDK, network transport, backend, payment path, or credential. Any future provider implementation must keep provider secrets exclusively on the server; API keys must never be sent to or stored in browser code.

NO NOSE remains `REVIEW_REQUIRED`. Paid/provider/backend/payment activation remains OFF.
