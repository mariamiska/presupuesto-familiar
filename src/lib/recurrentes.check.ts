// Chequeo del calendario de gastos recurrentes: rollover de año y fin de mes.
import assert from 'node:assert'
import { crearGastosRecurrentes } from './recurrentes.ts'

const base = { persona_id: 'p', descripcion: 'x', categoria_id: 'c', monto: 1,
  nota: '', fuente: 'manual', tipo_recurrencia: 'fijo' as const }

// Sin meses: desde octubre llega a diciembre y para.
const a = crearGastosRecurrentes({ ...base, fechaBase: '2026-10-05' })
assert.equal(a.length, 3)
assert.equal(a[2].fecha, '2026-12-05')

// Con meses: cruza el año.
const b = crearGastosRecurrentes({ ...base, fechaBase: '2026-11-10', meses: 14 })
assert.equal(b.length, 14)
assert.equal(b[0].fecha, '2026-11-10')
assert.equal(b[2].fecha, '2027-01-10')
assert.equal(b[13].fecha, '2027-12-10')

// Día 31 se recorta al último día de los meses cortos.
const c = crearGastosRecurrentes({ ...base, fechaBase: '2027-01-31', meses: 3 })
assert.deepEqual(c.map(g => g.fecha), ['2027-01-31', '2027-02-28', '2027-03-31'])

// Todas comparten el mismo suscripcion_id.
assert.equal(new Set(b.map(g => g.suscripcion_id)).size, 1)

console.log('recurrentes: todo OK')
