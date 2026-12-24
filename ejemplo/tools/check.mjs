// npm run check: lo mismo que revisa CI.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
const raiz = path.resolve(import.meta.dirname, '..')
const t = (f) => path.join(import.meta.dirname, f)
const pasos = [['seguridad', [t('seguro.mjs')]], ['tipos', [path.join(raiz, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p', '.']]]
for (const n of ['capas', 'mapa']) pasos.push([n, [path.join(raiz, '..', 'tools', `${n}.mjs`), raiz]])
pasos.push(['pruebas', [t('prueba.mjs')]])
let mal = 0
for (const [nombre, args] of pasos) {
  if (nombre === 'pruebas' && pasos[0].mal) { console.log('– pruebas: no corren hasta corregir seguridad'); continue }
  const r = spawnSync(process.execPath, args, { cwd: raiz, encoding: 'utf8', timeout: 100000, windowsHide: true })
  const ok = r.status === 0
  if (!ok) { mal++; if (nombre === 'seguridad') pasos[0].mal = true }
  console.log(`${ok ? '✓' : '✕'} ${nombre}`)
  if (!ok) console.log((r.stdout + r.stderr).trim().slice(0, 5000))
}
process.exit(mal ? 1 : 0)
