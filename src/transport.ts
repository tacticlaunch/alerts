/**
 * Parse mode for Telegram and similar transports that support formatted text.
 * Escaping rules are the caller's responsibility for MarkdownV2.
 */
export type AlertParseMode = 'HTML' | 'MarkdownV2' | 'Markdown'

/**
 * Message payload sent to a transport.
 */
export interface AlertEnvelope {
  text: string
  parseMode?: AlertParseMode
}

/**
 * Pluggable delivery channel (Telegram, email stub, etc.).
 */
export interface AlertTransport {
  send(envelope: AlertEnvelope): Promise<void>
}
