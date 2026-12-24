import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

const plantilla = path.resolve(import.meta.dirname, '..')

function proyecto(t, archivos = {}, cambios = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  for (const f of ['AGENTS.md', 'ARCHITECTURE.md', 'harness.json', 'docs']) fs.cpSync(path.join(plantilla, f), path.join(dir, f), { recursive: true })
  if (Object.keys(cambios).length) fs.writeFileSync(path.join(dir, 'harness.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(dir, 'harness.json'), 'utf8')), ...cambios }))
  escribir(dir, archivos)
  return dir
}
function escribir(dir, archivos) {
  for (const [f, texto] of Object.entries(archivos)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true })
    fs.writeFileSync(path.join(dir, f), texto)
  }
}
function git(dir, ...args) {
  const r = spawnSync('git', ['-C', dir, '-c', 'user.name=prueba', '-c', 'user.email=prueba@example.com', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
}
function guardar(dir) { git(dir, 'init', '-q'); git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'base') }
function revisar(dir, env = {}) {
  const r = spawnSync(process.execPath, [path.join(plantilla, 'tools/check.mjs'), dir], { encoding: 'utf8', env: { ...process.env, ...env } })
  return { ok: r.status === 0, salida: r.stdout + r.stderr }
}

test('la plantilla recién copiada pasa', (t) => {
  const r = revisar(proyecto(t))
  assert.ok(r.ok, r.salida)
})

test('capas: rutas que van por el servicio pasan', (t) => {
  const r = revisar(proyecto(t, {
    'src/routes/a.ts': "import { a } from '../services/a.ts'\n",
    'src/services/a.ts': "import { b } from '../data/a.ts'\nimport { c } from './c.ts'\n",
    'src/data/a.ts': "import { DatabaseSync } from 'node:sqlite'\n",
    'src/app.ts': "import { a } from './data/a.ts'\n",
  }))
  assert.ok(r.ok, r.salida)
})

test('capas: una ruta que importa data se detiene y dice cómo arreglarlo', (t) => {
  const r = revisar(proyecto(t, { 'src/routes/a.ts': "\nimport { a } from '../data/a.ts'\n" }))
  assert.ok(!r.ok)
  assert.match(r.salida, /src\/routes\/a\.ts:2 {2}routes → data/)
  assert.match(r.salida, /llámala desde src\/services/)
})

test('capas: SQLite fuera de data y carpetas que no son capa', (t) => {
  const r = revisar(proyecto(t, { 'src/services/a.ts': "import { DatabaseSync } from 'node:sqlite'\n", 'src/utils/a.ts': '' }))
  assert.match(r.salida, /Solo src\/data usa node:sqlite/)
  assert.match(r.salida, /"utils" no es una capa/)
})

test('mapa: muy largo, enlace roto y documento olvidado', (t) => {
  const r = revisar(proyecto(t, { 'AGENTS.md': `\`docs/NO.md\`\n${'x\n'.repeat(100)}` }))
  assert.match(r.salida, /tiene 101 líneas y el máximo es 100/)
  assert.match(r.salida, /docs\/NO\.md, que no existe/)
  assert.match(r.salida, /docs\/PLANS\.md no aparece/)
})

test('migraciones en carpeta: agregar pasa; editar o borrar una vieja no', (t) => {
  const dir = proyecto(t, { 'migrations/001.sql': 'create table a (id int);\n' })
  guardar(dir)
  escribir(dir, { 'migrations/002.sql': 'create table b (id int);\n' })
  git(dir, 'add', '-A')
  assert.ok(revisar(dir).ok)
  escribir(dir, { 'migrations/001.sql': 'create table a (id int);\nalter table a add x int;\n' })
  assert.match(revisar(dir).salida, /migrations\/001\.sql ya existía/)
  fs.rmSync(path.join(dir, 'migrations/001.sql'))
  assert.ok(!revisar(dir).ok)
})

test('migraciones en un archivo: agregar al final pasa; cambiar una vieja no', (t) => {
  const dir = proyecto(t, { 'src/data/migraciones.ts': "export const lista = [\n  'uno',\n]\n" }, { migraciones: ['src/data/migraciones.ts'] })
  guardar(dir)
  escribir(dir, { 'src/data/migraciones.ts': "export const lista = [\n  'uno',\n  'dos',\n]\n" })
  assert.ok(revisar(dir).ok)
  escribir(dir, { 'src/data/migraciones.ts': "export const lista = [\n  'otro',\n]\n" })
  assert.ok(!revisar(dir).ok)
})

test('migraciones: si la BASE pedida no existe, no pasa en silencio', (t) => {
  const dir = proyecto(t)
  guardar(dir)
  assert.match(revisar(dir, { BASE: 'origin/no-existe' }).salida, /no puedo revisar las migraciones/)
})
