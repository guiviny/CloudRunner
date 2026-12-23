import { z } from 'zod'

export const SaudeResponse = z.strictObject({ ok: z.literal(true) }).meta({ id: 'SaudeResponse' })
