// Self-check del disponible. Correr: node src/lib/disponible.check.ts
import assert from 'node:assert/strict'
import { disponible } from './disponible.ts'

const TJ = { nombre: 'Servicios' }
const PAGO = { nombre: 'Pago Tarjeta' }

// caso base: entra 10M, sale 5M, colchón 3M -> queda 2M
let r = disponible([{ monto: 10_000_000 }], [{ monto: 5_000_000 }], 3_000_000)
assert.equal(r.libre, 2_000_000)
assert.equal(r.falta, 5_000_000)
assert.equal(r.pagosPendientes, 1)

// un préstamo no es ingreso
r = disponible([{ monto: 10_000_000 }, { monto: 6_000_000, es_prestamo: true }], [], 3_000_000)
assert.equal(r.entra, 10_000_000)

// un consumo con tarjeta no sale de la cuenta este mes
r = disponible([{ monto: 10_000_000 }],
  [{ monto: 5_000_000, tarjeta_id: 't1', categorias: TJ }], 3_000_000)
assert.equal(r.sale, 0)
assert.equal(r.libre, 7_000_000)

// pero el pago de la tarjeta sí
r = disponible([{ monto: 10_000_000 }],
  [{ monto: 5_000_000, tarjeta_id: 't1', categorias: PAGO }], 3_000_000)
assert.equal(r.sale, 5_000_000)

// los pagos parciales cuentan por lo pagado, no por el total
r = disponible([{ monto: 10_000_000 }], [{ monto: 600_000, pagado_monto: 250_000 }], 0)
assert.equal(r.pagado, 250_000)
assert.equal(r.falta, 350_000)
assert.equal(r.pagosPendientes, 1)

// saldado: no queda pendiente
r = disponible([{ monto: 10_000_000 }], [{ monto: 600_000, pagado_monto: 600_000 }], 0)
assert.equal(r.falta, 0)
assert.equal(r.pagosPendientes, 0)

// déficit: el libre puede ser negativo (se come el colchón)
r = disponible([{ monto: 4_000_000 }], [{ monto: 3_000_000 }], 3_000_000)
assert.equal(r.libre, -2_000_000)

console.log('disponible: todo OK')
