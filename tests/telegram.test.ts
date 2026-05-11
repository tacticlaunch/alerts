import { describe, it, expect, vi } from 'vitest'
import { createTelegramTransport } from '../src/telegram.js'

type FetchInput = Parameters<typeof fetch>[0]

describe('createTelegramTransport', () => {
  it('parses ok:true JSON as success', async () => {
    const fetchImpl = vi.fn(
      async (_input: FetchInput, _init?: RequestInit): Promise<Response> => {
        return new Response(
          JSON.stringify({ ok: true, result: { message_id: 1 } }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        )
      },
    )
    const tg = createTelegramTransport({
      botToken: 't',
      chatId: '1',
      fetchImpl,
    })
    await tg.send({ text: 'hi', parseMode: 'HTML' })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const first = fetchImpl.mock.calls[0]
    expect(first).toBeDefined()
    const init = first?.[1]
    expect(init).toBeDefined()
    expect(init!.method).toBe('POST')
    const body = JSON.parse(String(init!.body))
    expect(body.chat_id).toBe('1')
    expect(body.text).toBe('hi')
    expect(body.parse_mode).toBe('HTML')
  })

  it('passes parse_mode through unchanged — escaping is the caller contract', async () => {
    const fetchImpl = vi.fn(
      async (_input: FetchInput, _init?: RequestInit): Promise<Response> => {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      },
    )
    const tg = createTelegramTransport({
      botToken: 't',
      chatId: '1',
      fetchImpl,
    })
    await tg.send({ text: 'a|b', parseMode: 'MarkdownV2' })
    const first = fetchImpl.mock.calls[0]
    expect(first).toBeDefined()
    const init = first?.[1]
    expect(init).toBeDefined()
    const body = JSON.parse(String(init!.body))
    expect(body.parse_mode).toBe('MarkdownV2')
    expect(body.text).toBe('a|b')
  })

  it('includes message_thread_id when configured', async () => {
    const fetchImpl = vi.fn(
      async (_input: FetchInput, _init?: RequestInit): Promise<Response> => {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      },
    )
    const tg = createTelegramTransport({
      botToken: 't',
      chatId: '1',
      messageThreadId: 42,
      fetchImpl,
    })
    await tg.send({ text: 't' })
    const first = fetchImpl.mock.calls[0]
    expect(first).toBeDefined()
    const init = first?.[1]
    expect(init).toBeDefined()
    const body = JSON.parse(String(init!.body))
    expect(body.message_thread_id).toBe(42)
  })

  it('throws with Bot API description on ok:false', async () => {
    const fetchImpl = vi.fn(
      async (_input: FetchInput, _init?: RequestInit): Promise<Response> => {
        return new Response(
          JSON.stringify({
            ok: false,
            error_code: 401,
            description: 'Unauthorized',
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        )
      },
    )
    const tg = createTelegramTransport({
      botToken: 'bad',
      chatId: '1',
      fetchImpl,
    })
    await expect(tg.send({ text: 'x' })).rejects.toThrow(
      'TelegramTransport: 401 — Unauthorized',
    )
  })

  it('maps AbortError to timeout message', async () => {
    const fetchImpl = vi.fn(
      (_input: FetchInput, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          const signal = init?.signal
          if (!signal) {
            reject(new Error('expected AbortSignal'))
            return
          }
          const onAbort = (): void => {
            const err = new Error('Aborted')
            err.name = 'AbortError'
            reject(err)
          }
          if (signal.aborted) {
            onAbort()
            return
          }
          signal.addEventListener('abort', onAbort, { once: true })
        }),
    )
    const tg = createTelegramTransport({
      botToken: 't',
      chatId: '1',
      timeoutMs: 5,
      fetchImpl,
    })
    await expect(tg.send({ text: 'x' })).rejects.toThrow('timed out')
  })
})
