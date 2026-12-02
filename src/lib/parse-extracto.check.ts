// Self-check del lector de extractos. Correr: node src/lib/parse-extracto.check.ts
import assert from 'node:assert/strict'
import { parseExtracto } from './parse-extracto.ts'

// Cuenta GNB: débito | crédito | saldo. El saldo no es un movimiento.
let r = parseExtracto('30/11 1/12 POS TD MOSHI MOSHI DR JUAN E 5915868909 76.000 0,00 6.941.205', 2026)
assert.equal(r.length, 1)
assert.equal(r[0].monto, 76000)
assert.equal(r[0].fecha, '2026-11-30')
assert.match(r[0].descripcion, /MOSHI MOSHI/)
assert.equal(r[0].credito, false)

// Un crédito: el débito viene en cero y el importe real es el segundo
r = parseExtracto('1/12 1/12 Transferencia recibida SPI BSUDPYPX01 0,00 305.016 5.409.221', 2026)
assert.equal(r[0].monto, 305016)

// Tarjeta: un solo importe, y el año viene en la fecha
r = parseExtracto('19/09/26 23/10/26 5715937738 VANS MARISCAL 03/06 NO 99.402')
assert.equal(r[0].monto, 99402)
assert.equal(r[0].fecha, '2026-09-19')
assert.match(r[0].descripcion, /VANS MARISCAL/)

// Un pago a la tarjeta es crédito aunque no traiga signo
r = parseExtracto('30/10/26 30/10/26 25003 SU PAGO, GRACIAS. -833.880')
assert.equal(r[0].credito, true)
assert.equal(r[0].monto, 833880)

// Importe con decimales: se queda con los guaraníes
r = parseExtracto('02/12 02/12 Pago Serv ANDE Pago de Factura 5920728055 283.000,00 0,00 8.780.466', 2026)
assert.equal(r[0].monto, 283000)

// Líneas sin fecha o sin importe se ignoran
assert.equal(parseExtracto('MOVIMIENTOS DE CUENTA').length, 0)
assert.equal(parseExtracto('30/11 POS TD BARRITA QUESADA').length, 0)

// Varias líneas de una
r = parseExtracto([
  '2/12 2/12 Pago Serv Culligan Pago de Cuota 5920726652 155.000 0,00 9.063.466',
  'basura que no es un movimiento',
  '2/12 2/12 Pago Serv ANDE Pago de Factura 5920728055 283.000 0,00 8.780.466',
].join('\n'), 2026)
assert.equal(r.length, 2)
assert.equal(r[0].monto, 155000)
assert.equal(r[1].monto, 283000)

console.log('parse-extracto: todo OK')
