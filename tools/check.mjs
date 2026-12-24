// npm run check [carpeta]: corre las tres revisiones. Sin dependencias.
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const raiz = path.resolve(process.argv[2] ?? '.')
let mal = 0
for (const nombre of ['mapa', 'capas', 'migraciones']) {
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, `${nombre}.mjs`), raiz], { encoding: 'utf8' })
  console.log(`${r.status === 0 ? '✓' : '✕'} ${nombre}`)
  const salida = (r.stdout + r.stderr).trim()
  if (salida) console.log(salida.replace(/^/gm, '  '))
  if (r.status !== 0) mal++
}
process.exit(mal ? 1 : 0)
