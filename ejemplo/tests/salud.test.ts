import { expect, test } from 'vitest'
import { crearApp } from '../src/app.ts'

test('GET /salud responde ok', async () => {
  const r = await crearApp().request('/salud')
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({ estado: 'ok' })
})
