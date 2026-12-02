'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, X, Loader2, Check } from 'lucide-react'
import { parseGasto, type Opcion } from '@/lib/parse-gasto'

/**
 * Botón flotante para cargar un gasto desde cualquier pantalla.
 * Se escribe una línea ("150000 nafta augusto") y parseGasto la reparte en
 * monto, persona y categoría; lo que no adivina se elige antes de guardar.
 *
 * ponytail: no trae historial, así que la categoría sale sólo del nombre escrito.
 * Upgrade: pasarle los gastos del mes como hace la pantalla de Gastos.
 */
export default function CargaRapida() {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [personas, setPersonas] = useState<Opcion[]>([])
  const [categorias, setCategorias] = useState<Opcion[]>([])
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!abierto || personas.length) return
    Promise.all([
      fetch('/api/personas').then(r => r.json()),
      fetch('/api/categorias').then(r => r.json()),
    ]).then(([p, c]) => {
      setPersonas(Array.isArray(p) ? p : [])
      setCategorias(Array.isArray(c) ? c : [])
    }).catch(() => setError('No se pudieron cargar personas y categorías'))
  }, [abierto, personas.length])

  useEffect(() => { if (abierto) input.current?.focus() }, [abierto])

  const r = texto.trim() ? parseGasto(texto, personas, categorias) : null
  const puede = !!r?.monto && !!r.personaNombre && !!r.categoriaId

  function cerrar() {
    setAbierto(false); setTexto(''); setError(''); setListo(false)
  }

  async function guardar() {
    if (!r || !puede) return
    setGuardando(true); setError('')
    const res = await fetch('/api/gastos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fecha: new Date().toISOString().split('T')[0],
        persona_nombre: r.personaNombre,
        descripcion: r.descripcion,
        categoria_id: r.categoriaId,
        tarjeta_id: null,
        monto: r.monto,
        nota: '',
        fuente: 'manual',
      }),
    })
    setGuardando(false)
    if (!res.ok) { setError('No se pudo guardar. Probá de nuevo.'); return }
    setListo(true)
    setTimeout(() => { cerrar(); router.refresh() }, 700)
  }

  return (
    <>
      <button onClick={() => setAbierto(true)} aria-label="Cargar un gasto"
        className="fixed right-4 bottom-24 md:bottom-6 z-40 w-14 h-14 rounded-full shadow-lg
          flex items-center justify-center text-white active:scale-90 transition-transform"
        style={{ background: 'var(--brand)' }}>
        <Plus size={26}/>
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={cerrar}>
          <div role="dialog" aria-label="Cargar un gasto" onClick={e => e.stopPropagation()}
            className="card w-full md:max-w-lg rounded-b-none md:rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[var(--text-1)]">Cargar un gasto</h3>
              <button onClick={cerrar} aria-label="Cerrar" className="chip"><X size={16}/></button>
            </div>

            <input ref={input} value={texto} onChange={e => setTexto(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && puede) guardar() }}
              placeholder="150000 nafta augusto transporte"
              aria-label="Monto, descripción, persona y categoría en una línea"
              className="input text-base"/>

            {r && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="chip" style={{ opacity: r.monto ? 1 : 0.45 }}>
                  {r.monto ? `₲ ${r.monto.toLocaleString('es-PY')}` : 'falta el monto'}
                </span>
                <span className="chip" style={{ opacity: r.personaNombre ? 1 : 0.45 }}>
                  {r.personaNombre || 'falta quién'}
                </span>
                <span className="chip" style={{ opacity: r.categoriaId ? 1 : 0.45 }}>
                  {categorias.find(c => c.id === r.categoriaId)?.nombre ?? 'falta la categoría'}
                </span>
                {r.descripcion && <span className="chip">{r.descripcion}</span>}
              </div>
            )}

            {error && <p className="text-sm" style={{ color: 'var(--bad)' }}>{error}</p>}

            <button onClick={guardar} disabled={!puede || guardando}
              className="btn btn-primary w-full justify-center">
              {guardando ? <Loader2 size={18} className="animate-spin"/>
                : listo ? <><Check size={18}/> Guardado</>
                : 'Guardar'}
            </button>
            <p className="text-xs text-[var(--text-3)]">
              Escribí el monto, qué fue, de quién y la categoría. El orden no importa.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
