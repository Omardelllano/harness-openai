// AGENTS.md es un mapa: corto, sin enlaces rotos y sin documentos olvidados.
import fs from 'node:fs'
import path from 'node:path'
import { barra, config, raiz, terminar } from './config.mjs'

const { archivo, maximo, docs } = config.mapa
const texto = fs.readFileSync(path.join(raiz, archivo), 'utf8')
const errores = []

const lineas = texto.trimEnd().split('\n').length
if (lineas > maximo) errores.push(`${archivo} tiene ${lineas} líneas y el máximo es ${maximo}. Mueve el detalle a su documento y deja aquí a dónde ir.`)

const citados = new Set([...texto.matchAll(/`([\w./-]+\.md)`/g)].map((m) => m[1]).filter((c) => c !== archivo))
for (const c of citados) if (!fs.existsSync(path.join(raiz, c))) errores.push(`${archivo} manda a ${c}, que no existe.`)

const carpeta = path.join(raiz, docs)
for (const f of fs.existsSync(carpeta) ? fs.readdirSync(carpeta, { recursive: true }) : []) {
  const doc = `${docs}/${barra(String(f))}`
  if (doc.endsWith('.md') && !citados.has(doc)) errores.push(`${doc} no aparece en ${archivo}: agrégalo a la tabla o bórralo.`)
}
terminar(errores)
