import { Hono } from 'hono'
import type { Ambiente } from '#Api/Common/Ambiente'

export const SaudeController = new Hono<Ambiente>().get('/', c => c.json({ ok: true }))
