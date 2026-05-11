import type { AlertEnvelope, AlertTransport } from './transport.js'

const TELEGRAM_API = 'https://api.telegram.org'

export interface TelegramTransportOptions {
  botToken: string
  chatId: string
  /** Optional forum topic / thread id */
  messageThreadId?: number
  /** Default timeout in ms for Bot API requests */
  timeoutMs?: number
  /** Override fetch (tests) */
  fetchImpl?: typeof fetch
}

/**
 * Sends messages via Telegram Bot API `sendMessage` using native `fetch`.
 * Does not escape Markdown/HTML — caller must supply safe text for the chosen parseMode.
 */
export function createTelegramTransport(
  options: TelegramTransportOptions,
): AlertTransport {
  const fetchFn = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = options.timeoutMs ?? 15_000

  return {
    async send(envelope: AlertEnvelope): Promise<void> {
      const url = `${TELEGRAM_API}/bot${options.botToken}/sendMessage`
      const body: Record<string, string | number> = {
        chat_id: options.chatId,
        text: envelope.text,
      }
      if (envelope.parseMode) {
        body.parse_mode = envelope.parseMode
      }
      if (options.messageThreadId !== undefined) {
        body.message_thread_id = options.messageThreadId
      }

      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)

      let res: Response
      try {
        res = await fetchFn(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
      } catch (e) {
        clearTimeout(timer)
        if (e instanceof Error && e.name === 'AbortError') {
          throw new Error(
            `TelegramTransport: request timed out after ${timeoutMs}ms`,
          )
        }
        throw e
      } finally {
        clearTimeout(timer)
      }

      const json = (await res.json()) as {
        ok: boolean
        description?: string
        error_code?: number
      }

      if (!json.ok) {
        const code = json.error_code ?? res.status
        const desc = json.description ?? res.statusText
        throw new Error(`TelegramTransport: ${code} — ${desc}`)
      }
    },
  }
}
