'use client'

import { useState, useEffect, useMemo } from 'react'
import { Loader2, Check, AlertTriangle } from 'lucide-react'
import { parseExtracto, type Movimiento } from '@/lib/parse-extracto'
import { formatGsCompleto } from '@/lib/supabase'

type Opcion = { id: string; nombre: string }
type Tarjeta = { id: string; nombre: string; banco: string }
type Fila = Movimiento & {
  usar: boolean
  personaNombre: string
  categoriaId: string
  duplicado: boolean
}

// Palabra en la descripción → categoría. Lo que no cae acá se elige a mano.
const PISTAS: [RegExp, string][] = [
  [/super|biggie|pizza|burger|chipa|resta|pastas|churrasc|moshi|salad|cafe|café/i, 'Alimentación'],
  [/petrobras|shell|copetrol|puma|nafta|combust|peaje/i, 'Transporte'],
  [/farma|salud|clinic|hospital|seguro m/i, 'Salud'],
  [/ande|essap|agua|luz|basura|expensas|inmobiliaria|culligan/i, 'Vivienda'],
  [/tigo|claro|personal|netflix|google|apple|microsoft|crunchy|paramount|internet/i, 'Servicios'],
  [/pago tarj|tarjeta de cr/i, 'Pago Tarjeta'],
  [/prestamo|préstamo|cuota/i, 'Deudas'],
]

export default function ExtractoPage() {
  const [texto, setTexto] = useState('')
  const [personas, setPersonas] = useState<Opcion[]>([])
  const [categorias, setCategorias] = useState<Opcion[]>([])
  const [tarjetas, setTarjetas] = useState<Tarjeta[]>([])
  const [tarjetaId, setTarjetaId] = useState('')
  const [filas, setFilas] = useState<Fila[] | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [resultado, setResultado] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/personas').then(r => r.json()),
      fetch('/api/categorias').then(r => r.json()),
      fetch('/api/tarjetas').then(r => r.json()),
    ]).then(([p, c, t]) => {
      setPersonas(Array.isArray(p) ? p : [])
      setCategorias(Array.isArray(c) ? c : [])
      setTarjetas(Array.isArray(t) ? t : [])
    }).catch(() => {})
  }, [])

  const catPorNombre = useMemo(
    () => Object.fromEntries(categorias.map(c => [c.nombre, c.id])), [categorias])

  async function analizar() {
    const movs = parseExtracto(texto).filter(m => !m.credito)
    if (!movs.length) { setFilas([]); return }

    // Marcar los que ya están cargados: misma fecha y mismo monto.
    const meses = Array.from(new Set(movs.map(m => m.fecha.slice(0, 7))))
    const yaCargados = new Set<string>()
    for (const ym of meses) {
      const [a, m] = ym.split('-')
      const res = await fetch(`/api/gastos?mes=${parseInt(m)}&anio=${a}`)
      const data = await res.json()
      if (Array.isArray(data)) for (const g of data) yaCargados.add(`${g.fecha}|${g.monto}`)
    }

    setFilas(movs.map(m => {
      const pista = PISTAS.find(([re]) => re.test(m.descripcion))
      return {
        ...m,
        usar: !yaCargados.has(`${m.fecha}|${m.monto}`),
        personaNombre: '',
        categoriaId: (pista && catPorNombre[pista[1]]) || '',
        duplicado: yaCargados.has(`${m.fecha}|${m.monto}`),
      }
    }))
  }

  function set(i: number, cambio: Partial<Fila>) {
    setFilas(prev => prev!.map((f, j) => j === i ? { ...f, ...cambio } : f))
  }

  const listas = filas?.filter(f => f.usar && f.personaNombre && f.categoriaId) ?? []

  async function guardar() {
    setGuardando(true)
    let ok = 0
    for (const f of listas) {
      const res = await fetch('/api/gastos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: f.fecha, persona_nombre: f.personaNombre, descripcion: f.descripcion,
          categoria_id: f.categoriaId, tarjeta_id: tarjetaId || null, monto: f.monto,
          nota: 'Importado del extracto', fuente: 'manual',
        }),
      })
      if (res.ok) ok++
    }
    setGuardando(false)
    setResultado(`${ok} de ${listas.length} cargados`)
    setFilas(prev => prev!.filter(f => !listas.includes(f)))
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-[var(--text-1)]">Pegar un extracto</h2>
        <p className="text-sm text-[var(--text-3)] mt-1">
          Copiá los movimientos del PDF o del banco y pegalos acá. Revisás y cargás.
        </p>
      </div>

      <div className="card-pad space-y-3">
        <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={7}
          aria-label="Movimientos del extracto"
          placeholder={'30/11  1/12  POS TD MOSHI MOSHI  5915868909  76.000  0,00  6.941.205\n2/12  2/12  Pago Serv ANDE Pago de Factura  5920728055  283.000  0,00  8.780.466'}
          className="input font-mono text-xs"/>
        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={analizar} disabled={!texto.trim()} className="btn btn-primary">
            Analizar
          </button>
          <select value={tarjetaId} onChange={e => setTarjetaId(e.target.value)}
            aria-label="Tarjeta del extracto" className="input w-auto">
            <option value="">Es de una cuenta bancaria</option>
            {tarjetas.map(t => (
              <option key={t.id} value={t.id}>{t.banco} {t.nombre}</option>
            ))}
          </select>
        </div>
        {resultado && <p className="text-sm" style={{ color: 'var(--ok)' }}>{resultado}</p>}
      </div>

      {filas?.length === 0 && (
        <p className="card-pad text-sm text-[var(--text-3)]">
          No encontré movimientos. Cada línea tiene que tener una fecha y un importe.
        </p>
      )}

      {filas && filas.length > 0 && (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--text-3)] text-xs">
                  <th className="px-3 py-2.5 w-10"></th>
                  <th className="text-left font-medium px-3 py-2.5">Fecha</th>
                  <th className="text-left font-medium px-3 py-2.5">Concepto</th>
                  <th className="text-right font-medium px-3 py-2.5">Monto</th>
                  <th className="text-left font-medium px-3 py-2.5">Quién</th>
                  <th className="text-left font-medium px-3 py-2.5">Categoría</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f, i) => (
                  <tr key={i} className="border-b border-[var(--border-soft)] last:border-0"
                    style={{ opacity: f.usar ? 1 : 0.5 }}>
                    <td className="px-3 py-2">
                      <input type="checkbox" checked={f.usar} onChange={e => set(i, { usar: e.target.checked })}
                        aria-label={`Incluir ${f.descripcion}`} className="w-4 h-4"/>
                    </td>
                    <td className="px-3 py-2 text-[var(--text-3)] tabular-nums whitespace-nowrap">
                      {f.fecha.slice(8, 10)}/{f.fecha.slice(5, 7)}
                    </td>
                    <td className="px-3 py-2">
                      <input value={f.descripcion} onChange={e => set(i, { descripcion: e.target.value })}
                        aria-label="Concepto" className="input py-1 text-sm"/>
                      {f.duplicado && (
                        <span className="text-xs flex items-center gap-1 mt-1" style={{ color: 'var(--bad)' }}>
                          <AlertTriangle size={12}/> ya cargado
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-semibold whitespace-nowrap">
                      {formatGsCompleto(f.monto)}
                    </td>
                    <td className="px-3 py-2">
                      <select value={f.personaNombre} onChange={e => set(i, { personaNombre: e.target.value })}
                        aria-label="Quién" className="input py-1 text-sm">
                        <option value="">—</option>
                        {personas.map(p => <option key={p.id} value={p.nombre}>{p.nombre}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <select value={f.categoriaId} onChange={e => set(i, { categoriaId: e.target.value })}
                        aria-label="Categoría" className="input py-1 text-sm">
                        <option value="">—</option>
                        {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-3 sticky bottom-20 md:bottom-4">
            <p className="text-sm text-[var(--text-3)]">
              {listas.length} de {filas.length} listos ·{' '}
              {formatGsCompleto(listas.reduce((s, f) => s + f.monto, 0))}
            </p>
            <button onClick={guardar} disabled={!listas.length || guardando} className="btn btn-ok">
              {guardando ? <Loader2 size={16} className="animate-spin"/> : <Check size={16}/>}
              Cargar {listas.length}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
