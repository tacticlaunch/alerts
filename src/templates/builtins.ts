import type { TemplateMap } from '../client.js'

export interface BuiltInEventMap {
  'user.registered': { userId: string; email: string }
  'billing.payment_succeeded': {
    amount: string
    currency: string
    customerId?: string
  }
  'digest.daily': { summary: string; date: string }
  'digest.weekly': { summary: string; weekRange: string }
  'digest.monthly': { summary: string; month: string }
}

export const builtInTemplates = {
  'user.registered': (data) => ({
    text: `New user registered\nuserId: ${data.userId}\nemail: ${data.email}`,
    parseMode: 'HTML',
  }),
  'billing.payment_succeeded': (data) => ({
    text: `Payment succeeded\namount: ${data.amount} ${data.currency}${
      data.customerId ? `\ncustomer: ${data.customerId}` : ''
    }`,
    parseMode: 'HTML',
  }),
  'digest.daily': (data) => ({
    text: `Daily digest (${data.date})\n\n${data.summary}`,
    parseMode: 'HTML',
  }),
  'digest.weekly': (data) => ({
    text: `Weekly digest (${data.weekRange})\n\n${data.summary}`,
    parseMode: 'HTML',
  }),
  'digest.monthly': (data) => ({
    text: `Monthly digest (${data.month})\n\n${data.summary}`,
    parseMode: 'HTML',
  }),
} satisfies TemplateMap<BuiltInEventMap>
