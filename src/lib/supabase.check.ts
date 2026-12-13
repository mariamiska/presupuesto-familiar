// El prefijo /rest/v1 solo existe en Supabase; con PostgREST propio hay que sacarlo.
import assert from 'node:assert'
process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://api:3000'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const { rutaPostgrest } = await import('./supabase.ts')

assert.equal(rutaPostgrest('http://api:3000/rest/v1/gastos?select=*'), 'http://api:3000/gastos?select=*')
assert.equal(rutaPostgrest('http://api:3000/rest/v1/'), 'http://api:3000/')
// No toca una ruta que ya viene sin prefijo.
assert.equal(rutaPostgrest('http://api:3000/personas'), 'http://api:3000/personas')
// Un path que contiene 'rest/v1' más adentro no se altera.
assert.equal(rutaPostgrest('http://api:3000/gastos?x=/rest/v1/'), 'http://api:3000/gastos?x=/rest/v1/')

console.log('supabase: todo OK')
