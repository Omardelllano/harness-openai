// npm test [archivo…]  Solo acepta archivos de prueba: las opciones de Vitest no se pueden cambiar desde aquí.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const raiz = path.resolve(import.meta.dirname, '..')
const archivos = process.argv.slice(2).filter((a) => /^tests\/[\w/-]+\.test\.ts$/.test(a.replaceAll('\\', '/')))
fs.mkdirSync(path.join(raiz, '.tmp'), { recursive: true })
const r = spawnSync(process.execPath, [path.join(raiz, 'node_modules/vitest/vitest.mjs'), 'run', '--config', path.join(import.meta.dirname, 'vitest.config.mjs'), ...archivos], { cwd: raiz, stdio: 'inherit', timeout: 90000, windowsHide: true })
if (r.error) console.error('Las pruebas tardaron más de 90 s: revisa si alguna no termina.')
process.exit(r.status ?? 1)
