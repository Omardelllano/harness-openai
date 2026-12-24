import { z } from 'zod'

export const PAGINA_DEFECTO = 1
export const POR_PAGINA_DEFECTO = 20
export const POR_PAGINA_MAXIMO = 100

export const esquemaPaginacion = z.object({
  pagina: z.coerce.number().int().min(1).default(PAGINA_DEFECTO),
  porPagina: z.coerce
    .number()
    .int()
    .min(1)
    .max(POR_PAGINA_MAXIMO)
    .default(POR_PAGINA_DEFECTO),
})
