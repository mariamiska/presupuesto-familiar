import assert from 'node:assert'
import { contextoFinanciero } from './contexto-financiero.ts'

const hoy = new Date('2026-12-19T12:00:00Z')
const gastos = [
  { fecha: '2026-12-01', monto: 500_000, pagado_monto: 500_000, descripcion: 'Luz' },
  { fecha: '2026-12-15', monto: 300_000, pagado_monto: 0, descripcion: 'Agua' },
  // Un consumo con tarjeta no sale de la cuenta ni aparece como pago pendiente.
  { fecha: '2026-12-10', monto: 900_000, tarjeta_id: 't1', descripcion: 'Netflix' },
  { fecha: '2027-03-05', monto: 700_000, descripcion: 'Marzo' },
]
const ingresos = [{ mes: 12, anio: 2026, monto: 4_000_000 }]
const t = contextoFinanciero(gastos, ingresos, [{ nombre: 'Visa', banco: 'GNB', deuda_actual: 1_000_000 }], hoy)

assert.ok(t.includes('2026-12'), 'nombra el mes en curso')
assert.ok(t.includes('Agua'), 'lista lo que falta pagar')
assert.ok(!t.includes('Netflix'), 'lo de tarjeta no es pago pendiente de la cuenta')
assert.ok(t.includes('2027-03'), 'proyecta los meses que vienen')
assert.ok(t.includes('GNB Visa'), 'incluye las tarjetas con deuda')
// Sale de la cuenta: 500.000 + 300.000, sin los 900.000 de la tarjeta.
assert.ok(t.includes('₲800.000'), 'no cuenta el consumo de tarjeta como salida')

console.log('contexto-financiero: todo OK')
