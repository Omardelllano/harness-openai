// Rechaza código que salga del proyecto: red, otros programas o rutas externas.
import fs from 'node:fs'
import path from 'node:path'
const raiz = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..'))
const PROHIBIDO = [
  [/['"](?:node:)?(?:child_process|cluster|worker_threads|net|tls|dgram|dns|http|https|http2|vm|module|inspector|repl)(?:\/[\w]+)?['"]/, 'módulo que no se usa en este proyecto'],
  [/process\s*\.\s*(?:binding|dlopen|getBuiltinModule|kill)/, 'función de sistema'],
  [/\b(?:eval|require|createRequire)\s*\(|new\s+Function\s*\(/, 'código dinámico'],
  [/import\s*\(\s*(?!['"`]\.{0,2}\/|['"](?:node:|hono|zod|vitest))/, 'import dinámico'],
  [/(?:DatabaseSync|abrirBase|crearApp)\s*\([^)]*(?:\.\.[\\/]|[A-Za-z]:[\\/])/, 'base de datos fuera del proyecto'],
  [/\bATTACH\s+(?:DATABASE\s+)?['"?]|VACUUM\s+INTO|loadExtension/i, 'archivo externo desde SQLite'],
]
const ver = (d) => fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile() && /\.[cm]?[jt]sx?$/.test(x.name)).map((x) => path.join(x.parentPath, x.name)) : []
let mal = 0
for (const f of [...ver(path.join(raiz, 'src')), ...ver(path.join(raiz, 'tests'))]) {
  const rel = path.relative(raiz, f).replaceAll('\\', '/')
  for (const [i, l] of fs.readFileSync(f, 'utf8').split('\n').entries()) for (const [re, que] of PROHIBIDO) if (re.test(l)) { mal++; console.log(`✕ ${rel}:${i + 1} · ${que}`) }
}
process.exit(mal ? 1 : 0)
