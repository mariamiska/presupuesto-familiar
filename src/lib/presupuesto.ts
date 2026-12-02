export type GastoMin = {
  id: string
  monto: number
  categoria_id?: string | null
  persona_id?: string | null
  es_presupuesto?: boolean | null
}

/**
 * Los gastos marcados como presupuesto (ej. "Combustible Aprox" 600.000) son un
 * techo, no un pago. Lo que realmente se gastó en esa misma categoría y persona
 * lo consume; si se pasa, el excedente ya está contado en los gastos reales.
 *
 * Devuelve, por cada presupuesto, cuánto se gastó contra él y cuánto falta, más
 * el total del mes = gastos reales + lo que todavía no se usó de cada techo.
 *
 * ponytail: el emparejamiento es por categoría+persona, lo más simple que sirve.
 * Si algún día dos topes comparten categoría y persona se repartiría mal; ahí
 * haría falta una columna presupuesto_id que apunte del gasto real a su techo.
 */
export function aplicarPresupuestos(gastos: GastoMin[]) {
  const topes = gastos.filter(g => g.es_presupuesto)
  const reales = gastos.filter(g => !g.es_presupuesto)

  const consumo = new Map<string, number>()
  for (const t of topes) {
    const gastado = reales
      .filter(r => r.categoria_id === t.categoria_id && r.persona_id === t.persona_id)
      .reduce((s, r) => s + r.monto, 0)
    consumo.set(t.id, gastado)
  }

  const totalReal = reales.reduce((s, r) => s + r.monto, 0)
  const sinUsar = topes.reduce((s, t) => s + Math.max(0, t.monto - (consumo.get(t.id) ?? 0)), 0)

  return { consumo, total: totalReal + sinUsar }
}
