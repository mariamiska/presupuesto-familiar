export const COLCHON = 3_000_000

export type GastoDisp = {
  monto: number
  pagado_monto?: number | null
  tarjeta_id?: string | null
  categorias?: { nombre: string } | null
}
export type IngresoDisp = { monto: number; es_prestamo?: boolean | null }

const PAGO_TARJETA = ['Pago Tarjeta', 'Tarjeta de Crédito']

/**
 * Cuánto queda para gastar este mes sin tocar el colchón.
 *
 * Un consumo cargado a una tarjeta no sale de la cuenta: se paga cuando se paga
 * la tarjeta, así que contarlo acá sería contarlo dos veces.
 * Un préstamo tampoco es ingreso: es deuda que entra, y se devuelve con cuotas.
 *
 * ponytail: proyecta el mes entero (ingresos del mes menos gastos del mes), no
 * mira el saldo real del banco. Upgrade: un saldo de apertura por mes.
 */
export function disponible(ingresos: IngresoDisp[], gastos: GastoDisp[], colchon = COLCHON) {
  const entra = ingresos.filter(i => !i.es_prestamo).reduce((s, i) => s + i.monto, 0)

  const deLaCuenta = gastos.filter(g =>
    !g.tarjeta_id || PAGO_TARJETA.includes(g.categorias?.nombre ?? ''))

  const sale = deLaCuenta.reduce((s, g) => s + g.monto, 0)
  const pagado = deLaCuenta.reduce((s, g) => s + Math.min(g.pagado_monto ?? 0, g.monto), 0)

  return {
    entra,
    sale,
    pagado,
    falta: sale - pagado,
    pagosPendientes: deLaCuenta.filter(g => (g.pagado_monto ?? 0) < g.monto).length,
    libre: entra - sale - colchon,
  }
}
