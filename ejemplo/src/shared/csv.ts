export type ValorCsv = string | number | null

export function armarCsv(
  encabezados: readonly string[],
  filas: readonly (readonly ValorCsv[])[],
): string {
  const lineas = [
    encabezados.map(escaparCelda).join(','),
    ...filas.map((fila) => fila.map(escaparCelda).join(',')),
  ]
  return lineas.join('\n')
}

function escaparCelda(valor: ValorCsv): string {
  if (valor === null) return ''
  const texto = String(valor)
  if (/[",\r\n]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`
  return texto
}
