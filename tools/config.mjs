import fs from 'node:fs'
import path from 'node:path'

export const raiz = path.resolve(process.argv[2] ?? '.')
export const config = JSON.parse(fs.readFileSync(path.join(raiz, 'harness.json'), 'utf8'))
export const barra = (ruta) => ruta.replaceAll('\\', '/')

export function terminar(errores) {
  if (errores.length) console.log(errores.join('\n'))
  process.exit(errores.length ? 1 : 0)
}
