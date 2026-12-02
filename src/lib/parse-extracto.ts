export type Movimiento = {
  fecha: string          // ISO
  descripcion: string
  monto: number
  credito: boolean       // true = entró plata (pago, reintegro)
}

// Un importe lleva separador de miles, o es un número corto. Los números largos
// sin separador son cupones y referencias del banco, no plata.
const MONTO = /-?\d{1,3}(?:[.,]\d{3})+(?:,\d{2})?|-?\b\d{4,6}\b/g
const FECHA = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/

function num(s: string) {
  // "1.234.567", "1.234.567,89" y "-Gs. 73.000" caen todos acá
  const limpio = s.replace(/[^\d,.-]/g, '')
  const sinDec = limpio.replace(/,\d{2}$/, '')
  return Math.abs(parseInt(sinDec.replace(/[.,]/g, ''), 10)) || 0
}

function aISO(d: string, m: string, a: string | undefined, anioPorDefecto: number) {
  let anio = anioPorDefecto
  if (a) anio = a.length === 2 ? 2000 + parseInt(a, 10) : parseInt(a, 10)
  return `${anio}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
}

/**
 * Lee el texto pegado de un extracto (cuenta o tarjeta) y devuelve los movimientos.
 *
 * Reglas, sacadas de los extractos de GNB, Itaú, Atlas y Continental:
 * - una línea sirve si tiene una fecha y al menos un importe;
 * - en una cuenta las columnas son débito, crédito y saldo: el saldo es el último
 *   importe y se descarta, y el movimiento es el primero que no sea cero;
 * - en una tarjeta hay un solo importe y es el del consumo;
 * - un importe con signo menos, o una línea que dice PAGO o REINTEGRO, es crédito.
 *
 * ponytail: es un lector de líneas, no entiende la estructura del PDF. Si un
 * extracto parte un movimiento en dos líneas, esa fila sale incompleta y hay que
 * corregirla a mano en la pantalla de revisión. Upgrade: plantilla por banco.
 */
export function parseExtracto(texto: string, anioPorDefecto = new Date().getFullYear()): Movimiento[] {
  const out: Movimiento[] = []

  for (const linea of texto.split(/\r?\n/)) {
    const f = linea.match(FECHA)
    if (!f) continue

    const importes = linea.match(MONTO) ?? []
    // la fecha misma puede haber entrado como importe: la sacamos
    const limpios = importes.filter(x => !f[0].includes(x))
    if (!limpios.length) continue

    // Si hay importes con separador de miles, los cortos son cupones: se descartan.
    const conSeparador = limpios.filter(x => /[.,]\d{3}/.test(x))
    const reales = conSeparador.length ? conSeparador : limpios

    const candidatos = reales.length >= 3 ? reales.slice(0, -1) : reales
    const elegido = candidatos.find(x => num(x) > 0)
    if (!elegido) continue

    const monto = num(elegido)
    if (!monto) continue

    const credito = /^-/.test(elegido.trim())
      || /\bPAGO|REINTEGRO|GRACIAS|CR\b/i.test(linea)

    // la descripción es lo que queda sacando fechas, importes y códigos largos
    let desc = linea
    for (const x of importes) desc = desc.replace(x, ' ')
    desc = desc.replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, ' ')
               .replace(/\b\d{6,}\b/g, ' ')
               .replace(/\bNO\b|\bSI\b|\b10%\b/g, ' ')
               .replace(/\s{2,}/g, ' ').trim()
    if (!desc) continue

    out.push({ fecha: aISO(f[1], f[2], f[3], anioPorDefecto), descripcion: desc, monto, credito })
  }
  return out
}
