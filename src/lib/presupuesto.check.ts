// Self-check de presupuestos. Correr: node src/lib/presupuesto.check.ts
import assert from 'node:assert/strict'
import { aplicarPresupuestos } from './presupuesto.ts'

const T = 'transporte', A = 'augusto', M = 'miska'
const tope = { id: 'b1', monto: 600000, categoria_id: T, persona_id: A, es_presupuesto: true }

// sin gastos reales, el tope cuenta entero
assert.equal(aplicarPresupuestos([tope]).total, 600000)

// gasto real por debajo del tope: el total sigue siendo el tope
let r = aplicarPresupuestos([tope, { id: 'g1', monto: 200000, categoria_id: T, persona_id: A }])
assert.equal(r.total, 600000)
assert.equal(r.consumo.get('b1'), 200000)

// pasarse del tope sí suma: 750.000 gastados > 600.000
r = aplicarPresupuestos([tope, { id: 'g1', monto: 750000, categoria_id: T, persona_id: A }])
assert.equal(r.total, 750000)

// el gasto de otra persona no consume este tope
r = aplicarPresupuestos([tope, { id: 'g2', monto: 300000, categoria_id: T, persona_id: M }])
assert.equal(r.consumo.get('b1'), 0)
assert.equal(r.total, 900000) // 600.000 del tope + 300.000 reales de Miska

// dos topes independientes
const topeM = { ...tope, id: 'b2', persona_id: M }
r = aplicarPresupuestos([tope, topeM, { id: 'g3', monto: 100000, categoria_id: T, persona_id: M }])
assert.equal(r.total, 1200000)
assert.equal(r.consumo.get('b2'), 100000)

console.log('presupuesto: todo OK')
