import { disponible, type GastoDisp, type IngresoDisp } from './disponible.ts'

/**
 * Arma el resumen de plata que se le manda al modelo en cada pregunta.
 *
 * No le pasamos las 1.200 filas de gastos: no entran en el prompt y tampoco
 * hacen falta. Va un total por mes, lo pendiente del mes en curso y las deudas.
 *
 * ponytail: resumen fijo, el modelo no puede pedir el detalle de un mes viejo.
 * Upgrade: exponer las consultas como tools y dejar que las llame.
 */

type Gasto = GastoDisp & {
  fecha: string
  descripcion?: string | null
  es_presupuesto?: boolean | null
  // PostgREST devuelve la relación como objeto o como lista según la consulta.
  personas?: Rel
  categorias?: Rel
}
type Rel = { nombre: string } | { nombre: string }[] | null
const nombreDe = (r: Rel | undefined) =>
  (Array.isArray(r) ? r[0]?.nombre : r?.nombre) ?? '—'
type Ingreso = IngresoDisp & { mes: number; anio: number; descripcion?: string | null }
type Tarjeta = { nombre: string; banco: string; deuda_actual?: number | null }

const gs = (n: number) => '₲' + n.toLocaleString('es-PY')
const mesDe = (fecha: string) => fecha.slice(0, 7)

export function contextoFinanciero(
  gastos: Gasto[], ingresos: Ingreso[], tarjetas: Tarjeta[], hoy = new Date(),
) {
  const mesActual = hoy.toISOString().slice(0, 7)
  const l: string[] = []

  l.push(`Hoy es ${hoy.toISOString().slice(0, 10)}. Todos los montos están en guaraníes.`)

  // 1. El mes en curso, con el mismo cálculo que muestra la pantalla de inicio.
  const delMes = gastos.filter(g => mesDe(g.fecha) === mesActual)
  const ingMes = ingresos.filter(i => `${i.anio}-${String(i.mes).padStart(2, '0')}` === mesActual)
  const d = disponible(ingMes, delMes)
  l.push(`\n## Mes en curso (${mesActual})`)
  l.push(`Entra ${gs(d.entra)}. Sale de la cuenta ${gs(d.sale)}. Ya pagado ${gs(d.pagado)}, falta ${gs(d.falta)} en ${d.pagosPendientes} pagos.`)
  l.push(`Después del colchón de ₲3.000.000 queda ${gs(d.libre)}.`)

  const pendientes = delMes
    .filter(g => (g.pagado_monto ?? 0) < g.monto && !g.tarjeta_id)
    .sort((a, b) => b.monto - a.monto)
    .slice(0, 25)
  if (pendientes.length) {
    l.push('\nPagos que faltan este mes:')
    for (const g of pendientes) {
      l.push(`- ${g.fecha.slice(8)}/${g.fecha.slice(5, 7)} ${g.descripcion ?? '—'} (${nombreDe(g.personas)}, ${nombreDe(g.categorias)}) ${gs(g.monto - (g.pagado_monto ?? 0))}`)
    }
  }

  // 2. Los próximos doce meses, solo el total: sirve para "¿cómo viene marzo?".
  const porMes = new Map<string, number>()
  for (const g of gastos) porMes.set(mesDe(g.fecha), (porMes.get(mesDe(g.fecha)) ?? 0) + g.monto)
  const futuros = Array.from(porMes.keys()).filter(m => m >= mesActual).sort().slice(0, 12)
  if (futuros.length) {
    l.push('\n## Lo comprometido por mes')
    for (const m of futuros) {
      const ing = ingresos
        .filter(i => `${i.anio}-${String(i.mes).padStart(2, '0')}` === m && !i.es_prestamo)
        .reduce((s, i) => s + i.monto, 0)
      l.push(`- ${m}: gastos ${gs(porMes.get(m)!)}${ing ? `, ingresos ${gs(ing)}` : ''}`)
    }
  }

  // 3. Tarjetas con saldo.
  const conDeuda = tarjetas.filter(t => (t.deuda_actual ?? 0) > 0)
  if (conDeuda.length) {
    l.push('\n## Tarjetas')
    const total = conDeuda.reduce((s, t) => s + (t.deuda_actual ?? 0), 0)
    for (const t of conDeuda) l.push(`- ${t.banco} ${t.nombre}: ${gs(t.deuda_actual ?? 0)}`)
    l.push(`Total en tarjetas: ${gs(total)}`)
  }

  return l.join('\n')
}
