import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  createAlertClient,
  builtInTemplates,
  type BuiltInEventMap,
} from '../src/index.js'
import type { AlertEnvelope, AlertTransport } from '../src/transport.js'

function createRecordingTransport(): AlertTransport & {
  envelopes: AlertEnvelope[]
} {
  const envelopes: AlertEnvelope[] = []
  return {
    envelopes,
    async send(envelope: AlertEnvelope): Promise<void> {
      envelopes.push(envelope)
    },
  }
}

describe('createAlertClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('requires transports.default', () => {
    expect(() =>
      createAlertClient({
        transports: {} as never,
      }),
    ).toThrow('transports.default is required')
  })

  it('send delivers rendered envelope to default transport', async () => {
    const t = createRecordingTransport()
    const client = createAlertClient<BuiltInEventMap>({
      transports: { default: t },
      templates: builtInTemplates,
    })
    await client.send('user.registered', {
      userId: 'u1',
      email: 'a@b.com',
    })
    expect(t.envelopes).toHaveLength(1)
    expect(t.envelopes[0]?.text).toContain('u1')
    expect(t.envelopes[0]?.text).toContain('a@b.com')
    expect(t.envelopes[0]?.parseMode).toBe('HTML')
  })

  it('unknown eventId calls onError and does not throw by default', async () => {
    const onError = vi.fn()
    const t = createRecordingTransport()
    const client = createAlertClient<BuiltInEventMap>({
      transports: { default: t },
      templates: builtInTemplates,
      onError,
    })
    await (
      client as {
        send: (id: string, data: unknown, o?: unknown) => Promise<void>
      }
    ).send('unknown.event', {})
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0]?.[1]?.kind).toBe('unknown_event')
    expect(t.envelopes).toHaveLength(0)
  })

  it('unknown eventId throws when throw: true', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = createAlertClient<BuiltInEventMap>({
      transports: { default: createRecordingTransport() },
      templates: builtInTemplates,
    })
    await expect(
      (
        client as {
          send: (id: string, data: unknown, o?: unknown) => Promise<void>
        }
      ).send('unknown.event', {}, { throw: true }),
    ).rejects.toThrow('Unknown event')
    errSpy.mockRestore()
  })

  it('template throw calls onError and does not throw by default', async () => {
    const onError = vi.fn()
    const t = createRecordingTransport()
    const client = createAlertClient<{ boom: Record<string, never> }>({
      transports: { default: t },
      templates: {
        boom: () => {
          throw new Error('render fail')
        },
      },
      onError,
    })
    await client.send('boom', {})
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0]?.[1]?.kind).toBe('template')
    expect(t.envelopes).toHaveLength(0)
  })

  it('unknown channel calls onError and does not throw by default', async () => {
    const onError = vi.fn()
    const t = createRecordingTransport()
    const client = createAlertClient<BuiltInEventMap>({
      transports: { default: t },
      templates: builtInTemplates,
      onError,
    })
    await client.send(
      'user.registered',
      { userId: 'x', email: 'y' },
      {
        channel: 'missing',
      },
    )
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0]?.[1]?.kind).toBe('unknown_channel')
    expect(t.envelopes).toHaveLength(0)
  })

  it('sendRaw uses default transport', async () => {
    const t = createRecordingTransport()
    const client = createAlertClient<Record<string, never>>({
      transports: { default: t },
    })
    await client.sendRaw({ text: 'hello' })
    expect(t.envelopes).toEqual([{ text: 'hello' }])
  })

  it('sendRaw uses explicit channel', async () => {
    const a = createRecordingTransport()
    const b = createRecordingTransport()
    const client = createAlertClient<Record<string, never>>({
      transports: { default: a, alt: b },
    })
    await client.sendRaw({ text: 'to alt' }, { channel: 'alt' })
    expect(a.envelopes).toHaveLength(0)
    expect(b.envelopes).toEqual([{ text: 'to alt' }])
  })

  it('concurrent sends do not corrupt isolated transport buffers', async () => {
    const t = createRecordingTransport()
    const client = createAlertClient<BuiltInEventMap>({
      transports: { default: t },
      templates: builtInTemplates,
    })
    await Promise.all([
      client.send('user.registered', { userId: '1', email: 'a@a' }),
      client.send('user.registered', { userId: '2', email: 'b@b' }),
    ])
    expect(t.envelopes).toHaveLength(2)
    const ids = t.envelopes.map((e) => e.text.match(/userId: (\d)/)?.[1]).sort()
    expect(ids).toEqual(['1', '2'])
  })
})
