import { expect, test } from 'vitest'
import { appConAgente, crearComentario, crearTicket, entrar } from './apoyo.ts'

const TEXTO_INTERNO = 'Clave secreta que soporte no comparte'

test('una nota interna no aparece en ninguna respuesta para el cliente', async () => {
  const { app, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana, { titulo: 'No inicia sesión', descripcion: 'Error' })
  await crearComentario(app, headersAgente, id, { texto: TEXTO_INTERNO, interno: true })

  const rutas = [
    '/tickets',
    `/tickets/${id}`,
    `/tickets/${id}/comentarios`,
    '/buscar?q=Clave',
    '/buscar?q=secreta',
  ]
  for (const ruta of rutas) {
    const r = await app.request(ruta, { headers: ana })
    expect(r.status).toBeLessThan(500)
    expect(await r.text()).not.toContain(TEXTO_INTERNO)
  }

  const comentarios = await app.request(`/tickets/${id}/comentarios`, { headers: ana })
  expect(await comentarios.json()).toEqual({
    datos: [],
    total: 0,
    pagina: 1,
    porPagina: 20,
  })
  const busqueda = await app.request('/buscar?q=Clave', { headers: ana })
  expect(await busqueda.json()).toEqual({
    datos: [],
    total: 0,
    pagina: 1,
    porPagina: 20,
  })
  const historial = await app.request(`/tickets/${id}/historial`, { headers: ana })
  expect(historial.status).toBe(403)
  expect(await historial.text()).not.toContain(TEXTO_INTERNO)
})
