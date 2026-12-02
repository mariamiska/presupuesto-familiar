'use client'

import { useState, useEffect, useCallback } from 'react'
import { CheckCircle2, Circle, ChevronLeft, ChevronRight, Loader2, Search, ListChecks, Trash2 } from 'lucide-react'
import { MESES, formatGsCompleto } from '@/lib/supabase'
import { aplicarPresupuestos } from '@/lib/presupuesto'

type Pago = {
  id: string
  fecha: string
  monto: number
  descripcion?: string
  pagado?: boolean
  pagado_monto?: number | null
  es_presupuesto?: boolean | null
  categoria_id?: string | null
  persona_id?: string | null
  cuota_num?: number | null
  cuotas_total?: number | null
  personas?: { nombre: string; color: string }
  categorias?: { nombre: string; color: string; icono: string }
  tarjeta_id?: string | null
  tarjetas?: { nombre: string; banco: string }
}

export default function PagosPage() {
  const hoy = new Date()
  const [mes, setMes] = useState(hoy.getMonth() + 1)
  const [anio, setAnio] = useState(hoy.getFullYear())
  const [pagos, setPagos] = useState<Pago[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [editando, setEditando] = useState<string | null>(null)
  const [borrador, setBorrador] = useState('')
  const [editParcial, setEditParcial] = useState<string | null>(null)
  const [parcial, setParcial] = useState('')
  const [seleccion, setSeleccion] = useState<Set<string> | null>(null)
  const [confirmaBorrar, setConfirmaBorrar] = useState(false)
  const [confirmaFila, setConfirmaFila] = useState<string | null>(null)
  const [tarjetas, setTarjetas] = useState<{ id: string; nombre: string; banco: string }[]>([])

  useEffect(() => {
    fetch('/api/tarjetas').then(r => r.json())
      .then(d => setTarjetas(Array.isArray(d) ? d : []))
      .catch(() => {})
  }, [])

  // Reasignar la tarjeta de un gasto. El endpoint ya propaga a todo el grupo recurrente.
  async function cambiarTarjeta(p: Pago, tarjeta_id: string) {
    setGuardando(p.id)
    const res = await fetch(`/api/gastos/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'actualizar_tarjeta', tarjeta_id: tarjeta_id || null }),
    })
    setGuardando(null)
    if (res.ok) cargar()
  }

  const cargar = useCallback(async () => {
    setCargando(true)
    const res = await fetch(`/api/gastos?mes=${mes}&anio=${anio}`)
    const data = await res.json()
    setPagos(Array.isArray(data) ? data : [])
    setCargando(false)
  }, [mes, anio])

  useEffect(() => { cargar() }, [cargar])

  // Optimista: la fila cambia al instante y se revierte sólo si el guardado falla.
  async function alternar(p: Pago) {
    const valor = !p.pagado
    setGuardando(p.id)
    setPagos(prev => prev.map(x => x.id === p.id ? { ...x, pagado: valor, pagado_monto: valor ? x.monto : 0 } : x))
    const res = await fetch(`/api/gastos/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pagado: valor }),
    })
    if (!res.ok) setPagos(prev => prev.map(x => x.id === p.id ? { ...x, pagado: !valor, pagado_monto: p.pagado_monto ?? 0 } : x))
    setGuardando(null)
  }

  // El monto se edita en la fila y se guarda en el gasto: sólo cambia ese mes.
  async function guardarMonto(p: Pago) {
    const valor = parseInt(borrador.replace(/[^\d]/g, ''), 10)
    setEditando(null)
    if (!Number.isFinite(valor) || valor < 0 || valor === p.monto) return
    const previo = p.monto
    setPagos(prev => prev.map(x => x.id === p.id ? { ...x, monto: valor } : x))
    const res = await fetch(`/api/gastos/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ monto: valor }),
    })
    if (!res.ok) setPagos(prev => prev.map(x => x.id === p.id ? { ...x, monto: previo } : x))
  }

  // Pago parcial: queda saldado solo si cubre el monto entero.
  async function guardarParcial(p: Pago) {
    const valor = Math.min(parseInt(parcial.replace(/[^\d]/g, ''), 10) || 0, p.monto)
    setEditParcial(null)
    if (valor === (p.pagado_monto ?? 0)) return
    const previo = { monto: p.pagado_monto ?? 0, pagado: !!p.pagado }
    setPagos(prev => prev.map(x =>
      x.id === p.id ? { ...x, pagado_monto: valor, pagado: valor >= x.monto && valor > 0 } : x))
    const res = await fetch(`/api/gastos/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pagado_monto: valor }),
    })
    if (!res.ok) setPagos(prev => prev.map(x =>
      x.id === p.id ? { ...x, pagado_monto: previo.monto, pagado: previo.pagado } : x))
  }

  // Marcar varios de una vez: un solo viaje por fila, pero todas en paralelo.
  async function marcarSeleccion(valor: boolean) {
    const ids = Array.from(seleccion ?? [])
    if (!ids.length) return
    setGuardando('varios')
    const antes = pagos
    setPagos(prev => prev.map(x =>
      ids.includes(x.id) ? { ...x, pagado: valor, pagado_monto: valor ? x.monto : 0 } : x))
    const res = await Promise.all(ids.map(id => fetch(`/api/gastos/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pagado: valor }),
    })))
    if (res.some(r => !r.ok)) setPagos(antes)
    setGuardando(null)
    setSeleccion(new Set())
  }

  // Borrar los elegidos. Optimista con rollback, igual que marcarSeleccion.
  async function borrarSeleccion() {
    const ids = Array.from(seleccion ?? [])
    if (!ids.length) return
    setGuardando('varios')
    const antes = pagos
    setPagos(prev => prev.filter(x => !ids.includes(x.id)))
    const res = await Promise.all(ids.map(id => fetch(`/api/gastos/${id}`, { method: 'DELETE' })))
    if (res.some(r => !r.ok)) setPagos(antes)
    setGuardando(null)
    setSeleccion(new Set())
    setConfirmaBorrar(false)
  }

  async function borrarUno(p: Pago) {
    setGuardando(p.id)
    const antes = pagos
    setPagos(prev => prev.filter(x => x.id !== p.id))
    const res = await fetch(`/api/gastos/${p.id}`, { method: 'DELETE' })
    if (!res.ok) setPagos(antes)
    setGuardando(null)
    setConfirmaFila(null)
  }

  function alternarSel(id: string) {
    setSeleccion(prev => {
      const s = new Set(prev ?? [])
      if (s.has(id)) s.delete(id); else s.add(id)
      return s
    })
  }

  function mover(d: number) {
    const m = mes + d
    if (m < 1) { setMes(12); setAnio(anio - 1) }
    else if (m > 12) { setMes(1); setAnio(anio + 1) }
    else setMes(m)
  }

  // Un consumo cargado a una tarjeta no sale de la cuenta este mes: se paga cuando
  // se paga la tarjeta. Si contara acá, estaría dos veces (el consumo y el pago).
  const esPagoDeTarjeta = (p: Pago) =>
    p.categorias?.nombre === 'Pago Tarjeta' || p.categorias?.nombre === 'Tarjeta de Crédito'
  const vaATarjeta = (p: Pago) => !!p.tarjeta_id && !esPagoDeTarjeta(p)
  const enCuenta = pagos.filter(p => !vaATarjeta(p))
  const enTarjeta = pagos.filter(vaATarjeta)

  const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const q = sinTildes(busca.trim())
  const orden = [...enCuenta]
    .filter(p => !q || sinTildes(`${p.descripcion ?? ''} ${p.personas?.nombre ?? ''}`).includes(q))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  // Los "Aprox" son un techo: lo real que se gastó en su categoría los consume.
  const { consumo, total } = aplicarPresupuestos(enCuenta)
  const pagado = enCuenta.reduce((s, p) => s + Math.min(p.pagado_monto ?? 0, p.monto), 0)
  const pendiente = total - pagado
  const pct = total > 0 ? (pagado / total) * 100 : 0
  const hoyISO = new Date().toISOString().split('T')[0]
  const nPagados = enCuenta.filter(p => p.pagado).length
  const nFaltan = enCuenta.length - nPagados
  const nVencidos = enCuenta.filter(p => !p.pagado && !p.es_presupuesto && p.fecha < hoyISO).length
  const totalTarjeta = enTarjeta.reduce((s, p) => s + p.monto, 0)

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-[var(--text-1)]">Pagos del mes</h2>
          <p className="text-sm text-[var(--text-3)] mt-1">Marcá cada pago a medida que lo hacés</p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => mover(-1)} aria-label="Mes anterior" className="chip"><ChevronLeft size={16}/></button>
          <span className="text-sm font-semibold px-2 whitespace-nowrap">{MESES[mes - 1]} {anio}</span>
          <button onClick={() => mover(1)} aria-label="Mes siguiente" className="chip"><ChevronRight size={16}/></button>
          <button onClick={() => setSeleccion(seleccion ? null : new Set())}
            aria-pressed={!!seleccion} title="Marcar varios"
            aria-label={seleccion ? 'Salir de marcar varios' : 'Marcar varios pagos'}
            className={seleccion ? 'chip chip-on' : 'chip'}><ListChecks size={16}/></button>
        </div>
      </div>

      <div className="card-pad space-y-3">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-xs text-[var(--text-3)]">Total del mes</p>
            <p className="text-lg font-bold">{formatGsCompleto(total)}</p>
            <p className="text-xs text-[var(--text-3)] mt-0.5">{enCuenta.length} pagos</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-3)]">Pagado</p>
            <p className="text-lg font-bold" style={{ color: 'var(--ok)' }}>{formatGsCompleto(pagado)}</p>
            <p className="text-xs text-[var(--text-3)] mt-0.5">{nPagados} {nPagados === 1 ? 'pago' : 'pagos'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-3)]">Falta pagar</p>
            <p className="text-lg font-bold" style={{ color: pendiente > 0 ? 'var(--bad)' : 'var(--ok)' }}>
              {formatGsCompleto(pendiente)}
            </p>
            <p className="text-xs mt-0.5" style={{ color: nVencidos > 0 ? 'var(--bad)' : 'var(--text-3)' }}>
              {nFaltan} {nFaltan === 1 ? 'pago' : 'pagos'}{nVencidos > 0 ? ` · ${nVencidos} vencido${nVencidos === 1 ? '' : 's'}` : ''}
            </p>
          </div>
        </div>
        <div className="h-2 bg-[var(--border-soft)] rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all"
            style={{ width: `${pct}%`, background: 'var(--ok)' }}/>
        </div>
        <p className="text-xs text-[var(--text-3)] text-center">
          {nPagados} de {enCuenta.length} pagos · {pct.toFixed(0)}%
        </p>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] pointer-events-none"/>
        <input value={busca} onChange={e => setBusca(e.target.value)} type="search"
          placeholder="Buscar un pago o una persona" aria-label="Buscar pago"
          className="input pl-9"/>
        {q && (
          <p className="text-xs text-[var(--text-3)] mt-1.5 px-1">
            {orden.length} de {enCuenta.length} pagos · {formatGsCompleto(orden.reduce((s, p) => s + p.monto, 0))}
          </p>
        )}
      </div>

      <div className="card overflow-hidden">
        {cargando ? (
          <div className="p-8 text-center text-[var(--text-3)]">
            <Loader2 className="animate-spin mx-auto" size={20}/>
          </div>
        ) : orden.length === 0 ? (
          <p className="p-8 text-center text-[var(--text-3)] text-sm">
            {q ? `Ningún pago coincide con "${busca}".` : 'Sin pagos cargados para este mes.'}
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--text-3)] text-xs">
                {seleccion && <th className="px-3 py-2.5 w-10"></th>}
                <th className="text-left font-medium px-3 py-2.5 w-12">Día</th>
                <th className="text-left font-medium px-3 py-2.5">Concepto</th>
                <th className="text-left font-medium px-3 py-2.5 hidden sm:table-cell">Quién</th>
                <th className="text-right font-medium px-3 py-2.5">Monto</th>
                <th className="text-right font-medium px-3 py-2.5 w-28">Pagado de</th>
                <th className="text-center font-medium px-3 py-2.5 w-20">Pagado</th>
                <th className="px-2 py-2.5 w-10"><span className="sr-only">Eliminar</span></th>
              </tr>
            </thead>
            <tbody>
              {orden.map(p => {
                // Vencido = ya pasó la fecha y sigue sin marcarse.
                const vencido = !p.pagado && p.fecha < hoyISO
                return (
                  <tr key={p.id}
                    className={`border-b border-[var(--border-soft)] last:border-0 ${p.pagado ? 'opacity-55' : ''}`}>
                    {seleccion && (
                      <td className="px-3 py-2.5">
                        <input type="checkbox" checked={seleccion.has(p.id)}
                          onChange={() => alternarSel(p.id)} className="w-4 h-4"
                          aria-label={`Seleccionar ${p.descripcion}`}/>
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-[var(--text-3)] tabular-nums">{p.fecha.slice(8, 10)}</td>
                    <td className="px-3 py-2.5">
                      <span className={p.pagado ? 'line-through' : 'font-medium'}>
                        {p.categorias?.icono} {p.descripcion ?? '—'}
                      </span>
                      {p.cuotas_total ? (
                        <span className="text-xs text-[var(--text-3)] ml-1.5">
                          {p.cuota_num}/{p.cuotas_total}
                        </span>
                      ) : null}
                      {vencido && !p.es_presupuesto && (
                        <span className="text-xs ml-1.5 font-semibold" style={{ color: 'var(--bad)' }}>vencido</span>
                      )}
                      {p.es_presupuesto && (() => {
                        const usado = consumo.get(p.id) ?? 0
                        const excedido = usado > p.monto
                        return (
                          <div className="mt-1 max-w-[220px]">
                            <div className="h-1.5 bg-[var(--border-soft)] rounded-full overflow-hidden">
                              <div className="h-full rounded-full"
                                style={{ width: `${Math.min(100, (usado / p.monto) * 100)}%`,
                                  background: excedido ? 'var(--bad)' : 'var(--ok)' }}/>
                            </div>
                            <p className="text-xs mt-0.5" style={{ color: excedido ? 'var(--bad)' : 'var(--text-3)' }}>
                              {excedido
                                ? `te pasaste ${formatGsCompleto(usado - p.monto)}`
                                : `gastaste ${formatGsCompleto(usado)} · te queda ${formatGsCompleto(p.monto - usado)}`}
                            </p>
                          </div>
                        )
                      })()}
                    </td>
                    <td className="px-3 py-2.5 hidden sm:table-cell text-xs"
                      style={{ color: p.personas?.color ?? 'var(--text-3)' }}>
                      {p.personas?.nombre}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {editando === p.id ? (
                        <input autoFocus inputMode="numeric" value={borrador}
                          aria-label={`Monto de ${p.descripcion}`}
                          onChange={e => setBorrador(e.target.value)}
                          onBlur={() => guardarMonto(p)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') guardarMonto(p)
                            if (e.key === 'Escape') setEditando(null)
                          }}
                          className="input text-right tabular-nums py-1 w-28"/>
                      ) : (
                        <button
                          onClick={() => { setEditando(p.id); setBorrador(String(p.monto)) }}
                          aria-label={`Editar monto de ${p.descripcion}`}
                          className={`tabular-nums font-semibold hover:underline decoration-dotted underline-offset-4 ${p.pagado ? 'line-through' : ''}`}>
                          {formatGsCompleto(p.monto)}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {editParcial === p.id ? (
                        <input autoFocus inputMode="numeric" value={parcial}
                          aria-label={`Cuánto pagaste de ${p.descripcion}`}
                          onChange={e => setParcial(e.target.value)}
                          onBlur={() => guardarParcial(p)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') guardarParcial(p)
                            if (e.key === 'Escape') setEditParcial(null)
                          }}
                          className="input text-right tabular-nums py-1 w-24"/>
                      ) : (
                        <button
                          onClick={() => { setEditParcial(p.id); setParcial(String(p.pagado_monto ?? 0)) }}
                          aria-label={`Registrar pago parcial de ${p.descripcion}`}
                          className="tabular-nums text-sm hover:underline decoration-dotted underline-offset-4"
                          style={{ color: (p.pagado_monto ?? 0) > 0 ? 'var(--ok)' : 'var(--text-3)' }}>
                          {formatGsCompleto(p.pagado_monto ?? 0)}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button onClick={() => alternar(p)} disabled={guardando === p.id}
                        aria-label={p.pagado ? `Desmarcar ${p.descripcion}` : `Marcar ${p.descripcion} como pagado`}
                        aria-pressed={!!p.pagado}
                        className="p-1 disabled:opacity-40 active:scale-90 transition-transform">
                        {p.pagado
                          ? <CheckCircle2 size={22} style={{ color: 'var(--ok)' }}/>
                          : <Circle size={22} className="text-[var(--text-3)]"/>}
                      </button>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <button
                        onClick={() => confirmaFila === p.id ? borrarUno(p) : setConfirmaFila(p.id)}
                        onBlur={() => setConfirmaFila(f => f === p.id ? null : f)}
                        disabled={guardando === p.id}
                        aria-label={confirmaFila === p.id
                          ? `Confirmar eliminar ${p.descripcion ?? 'gasto'}`
                          : `Eliminar ${p.descripcion ?? 'gasto'}`}
                        className="p-1 rounded-lg disabled:opacity-40 active:scale-90 transition-transform"
                        style={confirmaFila === p.id
                          ? { color: '#fff', background: 'var(--bad)' }
                          : { color: 'var(--text-3)' }}>
                        <Trash2 size={16}/>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {seleccion && (
        <div className="card-pad flex flex-wrap items-center justify-between gap-3 sticky bottom-20 md:bottom-4 z-10">
          <div className="flex items-center gap-2 text-sm">
            <button onClick={() => setSeleccion(new Set(orden.map(p => p.id)))} className="chip">Todos</button>
            <button onClick={() => setSeleccion(new Set(orden.filter(p => !p.pagado).map(p => p.id)))}
              className="chip">Los que faltan</button>
            <span className="text-[var(--text-3)]">{seleccion.size} elegidos</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => confirmaBorrar ? borrarSeleccion() : setConfirmaBorrar(true)}
              onBlur={() => setConfirmaBorrar(false)}
              disabled={!seleccion.size || guardando === 'varios'}
              className="btn btn-ghost" style={{ color: 'var(--bad)' }}>
              <Trash2 size={16}/>{confirmaBorrar ? `Sí, borrar ${seleccion.size}` : 'Eliminar'}
            </button>
            <button onClick={() => marcarSeleccion(false)} disabled={!seleccion.size || guardando === 'varios'}
              className="btn btn-ghost">Desmarcar</button>
            <button onClick={() => marcarSeleccion(true)} disabled={!seleccion.size || guardando === 'varios'}
              className="btn btn-ok">
              {guardando === 'varios' ? <Loader2 size={16} className="animate-spin"/> : <CheckCircle2 size={16}/>}
              Marcar pagados
            </button>
          </div>
        </div>
      )}

      {enTarjeta.length > 0 && (
        <div className="card-pad">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <h3 className="text-sm font-semibold text-[var(--text-1)]">Cargado a tarjetas</h3>
            <span className="text-sm font-bold tabular-nums">{formatGsCompleto(totalTarjeta)}</span>
          </div>
          <p className="text-xs text-[var(--text-3)] mb-3">
            No sale de la cuenta este mes: se paga cuando se paga cada tarjeta.
          </p>
          <ul className="space-y-1.5">
            {[...enTarjeta].sort((a, b) => a.fecha.localeCompare(b.fecha)).map(p => (
              <li key={p.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate">
                  <span className="text-[var(--text-3)] tabular-nums mr-2">{p.fecha.slice(8, 10)}</span>
                  {p.categorias?.icono} {p.descripcion ?? '—'}
                  {p.cuotas_total ? (
                    <span className="text-xs text-[var(--text-3)] ml-1.5">{p.cuota_num}/{p.cuotas_total}</span>
                  ) : null}
                </span>
                <select value={p.tarjeta_id ?? ''} disabled={guardando === p.id}
                  onChange={e => cambiarTarjeta(p, e.target.value)}
                  aria-label={`Tarjeta de ${p.descripcion ?? 'este gasto'}`}
                  className="input text-xs py-1 px-2 w-auto max-w-[11rem] text-[var(--text-3)]">
                  <option value="">Sin tarjeta (sale de la cuenta)</option>
                  {tarjetas.map(t => (
                    <option key={t.id} value={t.id}>{t.banco} {t.nombre}</option>
                  ))}
                </select>
                <span className="tabular-nums whitespace-nowrap">{formatGsCompleto(p.monto)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
