import type { AlertEnvelope, AlertTransport } from './transport.js'

export type TemplateMap<TMap extends object> = {
  [K in keyof TMap]?: (data: TMap[K]) => AlertEnvelope | Promise<AlertEnvelope>
}

export interface AlertClientOptions<TMap extends object> {
  /** Named transports; must include `default`. */
  transports: Record<string, AlertTransport> & { default: AlertTransport }
  /** Event id → template renderer; merged with any presets you pass. */
  templates?: TemplateMap<TMap>
  /**
   * Called when send fails or template throws. Defaults to `console.error`.
   * Does not run if `throw: true` and the error is rethrown after onError.
   */
  onError?: (error: unknown, context: AlertErrorContext) => void
}

export interface AlertErrorContext {
  kind: 'unknown_event' | 'unknown_channel' | 'template' | 'transport'
  eventId?: string
  channel?: string
  cause?: unknown
}

export interface SendEventOptions {
  /** Transport key; defaults to `default`. */
  channel?: string
  /** When true, failures propagate after optional onError. */
  throw?: boolean
}

export type SendRawOptions = SendEventOptions

export interface AlertClient<TMap extends object> {
  send<K extends keyof TMap & string>(
    eventId: K,
    data: TMap[K],
    options?: SendEventOptions,
  ): Promise<void>
  sendRaw(envelope: AlertEnvelope, options?: SendRawOptions): Promise<void>
}

const defaultOnError = (err: unknown, ctx: AlertErrorContext): void => {
  console.error('[@tacticlaunch/alerts]', ctx.kind, ctx, err)
}

/**
 * Create a typed alert client. Pass `AppEventMap` to get compile-time keys for `send`.
 */
export function createAlertClient<
  TMap extends object = Record<string, unknown>,
>(options: AlertClientOptions<TMap>): AlertClient<TMap> {
  const onError = options.onError ?? defaultOnError
  const templates = options.templates ?? {}

  if (!options.transports.default) {
    throw new Error('createAlertClient: transports.default is required')
  }

  async function deliver(
    envelope: AlertEnvelope,
    channel: string | undefined,
    extra: Partial<Omit<AlertErrorContext, 'kind' | 'channel'>>,
    throwFlag: boolean | undefined,
  ): Promise<void> {
    const key = channel ?? 'default'
    const transport = options.transports[key]
    if (!transport) {
      const err = new Error(`Unknown channel: ${key}`)
      onError(err, { ...extra, kind: 'unknown_channel', channel: key })
      if (throwFlag) throw err
      return
    }
    try {
      await transport.send(envelope)
    } catch (e) {
      onError(e, { ...extra, kind: 'transport', channel: key, cause: e })
      if (throwFlag) throw e
    }
  }

  return {
    async send(eventId, data, sendOpts) {
      const renderer = templates[eventId as keyof typeof templates] as
        | ((d: unknown) => AlertEnvelope | Promise<AlertEnvelope>)
        | undefined
      if (!renderer) {
        const err = new Error(`Unknown event: ${String(eventId)}`)
        onError(err, { kind: 'unknown_event', eventId: String(eventId) })
        if (sendOpts?.throw) throw err
        return
      }
      let envelope: AlertEnvelope
      try {
        envelope = await renderer(data)
      } catch (e) {
        onError(e, {
          kind: 'template',
          eventId: String(eventId),
          cause: e,
        })
        if (sendOpts?.throw) throw e
        return
      }
      await deliver(
        envelope,
        sendOpts?.channel,
        { eventId: String(eventId) },
        sendOpts?.throw,
      )
    },

    async sendRaw(envelope, sendOpts) {
      await deliver(envelope, sendOpts?.channel, {}, sendOpts?.throw)
    },
  }
}
