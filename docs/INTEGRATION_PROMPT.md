# Integration prompt for `@tacticlaunch/alerts`

Copy everything inside the fence below into your coding agent or IDE chat when you want it to wire this package into an existing Node 18+ project.

````text
You are integrating the npm package `@tacticlaunch/alerts` into this codebase.

## What the package is

- A small **operational alerts** layer: typed `send(eventId, data)`, optional `sendRaw(envelope)`, **pluggable transports**, and a **template registry** (string event ids → functions that return `AlertEnvelope`).
- **Telegram** is the built-in transport: `createTelegramTransport({ botToken, chatId, messageThreadId?, timeoutMs?, fetchImpl? })` calls Bot API `sendMessage` via native `fetch` (no heavy Telegram SDK).
- **No scheduler, queue, or outbox** in the package. No cron. For digests, call `client.send('digest.daily' | 'digest.weekly' | 'digest.monthly', payload)` from your own job runner / Cloud Scheduler / queue worker.

## Public API (from `@tacticlaunch/alerts`)

- `createAlertClient<TMap>(options)` — returns `{ send, sendRaw }`.
- `AlertClientOptions`: `transports` (object with **required** `default` key + optional named keys like `security`), optional `templates`, optional `onError`.
- `send(eventId, data, options?)` — `options.channel` selects transport key (default `'default'`). `options.throw` — if true, errors reject after `onError`.
- `sendRaw({ text, parseMode? }, options?)` — bypasses templates; same channel/throw behavior.
- `builtInTemplates` + `BuiltInEventMap` — presets: `user.registered`, `billing.payment_succeeded`, `digest.daily`, `digest.weekly`, `digest.monthly`.
- Types: `AlertTransport`, `AlertEnvelope`, `AlertParseMode` (`'HTML' | 'MarkdownV2' | 'Markdown'`), `TemplateMap`, `SendEventOptions`, `AlertErrorContext`.

## Typing pattern

```ts
import type { BuiltInEventMap } from '@tacticlaunch/alerts';

interface AppEventMap extends BuiltInEventMap {
  'my.custom.event': { foo: string };
}

const client = createAlertClient<AppEventMap>({ ... });
```

Extend `BuiltInEventMap` (or define your own map) so `send` only accepts known keys and typed payloads.

## Multi-chat routing

Use **separate** `createTelegramTransport(...)` instances per destination under different keys, e.g. `transports: { default: ..., security: ... }`, then `send(..., { channel: 'security' })`.

## Security and formatting

- Read `botToken` and chat ids from **environment variables** only; never hardcode secrets.
- The package **does not escape** HTML/Markdown. Templates and `sendRaw` must produce safe text for the chosen `parseMode`.

## What NOT to add in the consuming app

- Do not expect email/Slack/webhook transports in v1 — only implement `AlertTransport` yourself if needed.
- Do not import a `scheduling` subpath; it was removed. Use platform schedulers.

## Integration checklist

1. `npm install @tacticlaunch/alerts`
2. Add env vars (e.g. `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, optional `TELEGRAM_THREAD_ID`).
3. Create one module (e.g. `lib/alerts.ts` or `src/alerts.ts`) that exports a singleton `alertClient` built with `createAlertClient`, `createTelegramTransport`, and `templates: { ...builtInTemplates, ...appTemplates }`.
4. Import that client where business logic fires (signup handler, payment webhook, nightly job) and `await client.send(...)` — usually **without** `throw: true` so user-facing requests are not failed by Telegram outages; use `onError` for metrics/logging instead.
5. For ad-hoc ops messages, use `sendRaw`.

Follow the project’s existing patterns for env validation, logging, and DI. Match import style (ESM vs CJS) to the host app.
````
