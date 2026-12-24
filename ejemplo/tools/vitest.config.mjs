// Infraestructura: no se modifica. Cada archivo de prueba corre en un proceso con candado:
// solo lee el proyecto, solo escribe en .tmp y no puede abrir otros programas.
import fs from 'node:fs'
import path from 'node:path'
const raiz = path.resolve(import.meta.dirname, '..')
const modulos = fs.realpathSync(path.join(raiz, 'node_modules'))
const lee = [raiz, modulos, path.join(path.dirname(modulos), 'package.json')].map((d) => `--allow-fs-read=${d}`)
export default {
  root: raiz,
  cacheDir: path.join(raiz, '.tmp/vite'),
  test: {
    include: ['tests/**/*.test.ts'],
    pool: 'forks',
    execArgv: ['--permission', ...lee, `--allow-fs-write=${path.join(raiz, '.tmp')}`],
    setupFiles: [path.join(import.meta.dirname, 'sin-red.mjs')],
    testTimeout: 10000,
  },
}
