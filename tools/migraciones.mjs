// Una migración que ya está en git no se edita ni se borra: solo se agregan nuevas al final.
// Carpeta: los archivos que ya existían no cambian. Archivo: solo acepta líneas nuevas.
// Compara contra HEAD. En CI: BASE=origin/main npm run check
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { config, raiz, terminar } from './config.mjs'

const base = process.env.BASE ?? 'HEAD'
const git = (...args) => spawnSync('git', ['-C', raiz, ...args], { encoding: 'utf8' })
const rutas = config.migraciones ?? []
if (!rutas.length) terminar([])
if (git('rev-parse', '--verify', '--quiet', `${base}^{commit}`).status !== 0) {
  // Con BASE escrita a mano, no poder comparar es un error; en un repo sin commits todavía no hay nada que proteger.
  if (process.env.BASE) terminar([`No encuentro ${base} en git: no puedo revisar las migraciones.`])
  console.log('Todavía no hay commits: nada que proteger.')
  process.exit(0)
}

const errores = []
for (const ruta of rutas) {
  const completa = path.join(raiz, ruta)
  const r = git('diff', '--numstat', '--no-renames', '--relative', base, '--', ruta)
  if (r.status !== 0) { errores.push(r.stderr.trim()); continue }
  const esArchivo = fs.existsSync(completa) ? fs.statSync(completa).isFile() : /\.\w+$/.test(ruta)
  for (const linea of r.stdout.split('\n').filter(Boolean)) {
    const [, borradas, archivo] = linea.split('\t')
    const existia = git('cat-file', '-e', `${base}:./${archivo}`).status === 0
    if (!existia || (esArchivo && borradas === '0')) continue
    errores.push(`${archivo} ya existía en ${base} y cambió. Quizá ya corrió en una base real: devuélvelo como estaba y agrega una migración nueva.`)
  }
}
terminar(errores)
