// Linter de capas. El error le dice al agente cómo arreglarlo, no solo que está mal.
// Revisa imports relativos de JavaScript y TypeScript; no resuelve alias como "@/data".
import fs from 'node:fs'
import path from 'node:path'
import { barra, config, raiz, terminar } from './config.mjs'

const { carpeta, puede, exclusivo = {}, arreglo = {} } = config.capas
const base = path.join(raiz, carpeta)
const errores = []

for (const x of fs.existsSync(base) ? fs.readdirSync(base, { recursive: true, withFileTypes: true }) : []) {
  if (!x.isFile() || !/\.[cm]?[jt]sx?$/.test(x.name)) continue
  const archivo = path.join(x.parentPath, x.name)
  const rel = barra(path.relative(base, archivo))
  if (!rel.includes('/')) continue // los archivos sueltos, como app.ts, arman todo
  const capa = rel.split('/')[0]
  if (!puede[capa]) { errores.push(`${carpeta}/${rel}\n  "${capa}" no es una capa. Usa: ${Object.keys(puede).join(', ')}.`); continue }

  const codigo = fs.readFileSync(archivo, 'utf8')
  for (const m of codigo.matchAll(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const lugar = `${carpeta}/${rel}:${codigo.slice(0, m.index).split('\n').length}`
    const duena = exclusivo[m[1]]
    if (duena && duena !== capa) errores.push(`${lugar}\n  Solo ${carpeta}/${duena} usa ${m[1]}.`)
    if (!m[1].startsWith('.')) continue
    const destino = barra(path.relative(base, path.resolve(path.dirname(archivo), m[1]))).split('/')[0]
    if (destino === capa || !puede[destino] || puede[capa].includes(destino)) continue
    errores.push(`${lugar}  ${capa} → ${destino}\n  ${arreglo[`${capa}>${destino}`] ?? `${capa} solo puede importar de: ${puede[capa].join(', ') || 'nada más'}.`}`)
  }
}
terminar(errores)
