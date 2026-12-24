import { z } from 'zod'
import { ErrorApp } from './errores.ts'

const esquemaId = z.coerce.number().int().positive()

export function leer<T>(esquema: z.ZodType<T>, datos: unknown): T {
  const resultado = esquema.safeParse(datos)
  if (!resultado.success) {
    throw new ErrorApp(400, 'datos_invalidos', 'Revisa los datos enviados.')
  }
  return resultado.data
}

export function leerId(valor: string): number {
  return leer(esquemaId, valor)
}

export async function leerCuerpo<T>(
  esquema: z.ZodType<T>,
  peticion: { json(): Promise<unknown> },
): Promise<T> {
  let datos: unknown
  try {
    datos = await peticion.json()
  } catch {
    throw new ErrorApp(400, 'datos_invalidos', 'Revisa los datos enviados.')
  }
  return leer(esquema, datos)
}
