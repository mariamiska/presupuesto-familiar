export const dynamic = 'force-dynamic'

import React from 'react'
import { TrendingUp, TrendingDown, Minus, AlertCircle, Bell, ArrowDownCircle, ArrowUpCircle, Wallet, CreditCard } from 'lucide-react'
import { supabaseAdmin, MESES, formatGs, formatGsCompleto } from '@/lib/supabase'
import { BarChart } from '@/components/BarChart'
import { disponible, COLCHON } from '@/lib/disponible'

function semaforoColor(pct: number) {
  if (pct >= 5) return { label: '✓ Meta cumplida', text: 'text-emerald-700', bg: 'bg-emerald-500' }
  if (pct >= 0) return { label: '⚠ Cerca de la meta', text: 'text-amber-700', bg: 'bg-amber-400' }
  return { label: '✗ Déficit', text: 'text-red-700', bg: 'bg-red-500' }
}

function primerDia(anio: number, mes: number) {
  return `${anio}-${String(mes).padStart(2, '0')}-01`
}

function ultimoDia(anio: number, mes: number) {
  return new Date(anio, mes, 0).toISOString().split('T')[0]
}

function ultimoDiaHabil(anio: number, mes: number) {
  const d = new Date(anio, mes, 0)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1)
  return d.getDate()
}

// Saldo acumulado día a día: los sueldos entran el último día hábil pero casi todos
// los pagos caen entre el 1 y el 15, así que el mes toca su piso antes de cobrar.
// ponytail: arranca en 0 el día 1, no arrastra el saldo real de la cuenta.
// Upgrade: guardar un saldo de apertura por mes y sumarlo acá.
function flujoCaja(
  ingresos: { monto: number; dia?: number | null }[],
  gastos: { monto: number; fecha: string }[],
  anio: number,
  mes: number,
) {
  const dias = new Date(anio, mes, 0).getDate()
  const porDefecto = ultimoDiaHabil(anio, mes)
  const delta = Array(dias + 1).fill(0)
  ingresos.forEach(i => { delta[Math.min(i.dia ?? porDefecto, dias)] += i.monto })
  gastos.forEach(g => { delta[Math.min(parseInt(g.fecha.slice(8, 10)), dias)] -= g.monto })

  let saldo = 0, piso = Infinity, diaPiso = 1
  for (let d = 1; d <= dias; d++) {
    saldo += delta[d]
    if (saldo < piso) { piso = saldo; diaPiso = d }
  }
  return { piso, diaPiso, cierre: saldo, diaSueldo: porDefecto }
}

function deltaLabel(actual: number, anterior: number) {
  if (anterior === 0) return null
  const pct = ((actual - anterior) / anterior) * 100
  const signo = pct >= 0 ? '+' : ''
  return { pct: `${signo}${pct.toFixed(0)}%`, sube: pct > 0 }
}

export default async function Dashboard({ searchParams }: { searchParams?: { mes?: string; anio?: string } }) {
  const HOY_MES = new Date().getMonth() + 1
  const HOY_ANIO = new Date().getFullYear()

  const MES_ACTUAL = parseInt(searchParams?.mes ?? '') || HOY_MES
  const ANIO_ACTUAL = parseInt(searchParams?.anio ?? '') || HOY_ANIO
  const esHoy = MES_ACTUAL === HOY_MES && ANIO_ACTUAL === HOY_ANIO
  const mesIdx = MES_ACTUAL - 1

  const MES_ANT = MES_ACTUAL === 1 ? 12 : MES_ACTUAL - 1
  const ANIO_ANT = MES_ACTUAL === 1 ? ANIO_ACTUAL - 1 : ANIO_ACTUAL

  const db = supabaseAdmin()

  const [
    { data: ingresosData },
    { data: gastosData },
    { data: ingresosAntData },
    { data: gastosAntData },
    { data: vencimientos },
    { data: personasData },
    { data: presupuestoData },
    { data: ingresosAnuales },
    { data: gastosAnuales },
    { data: deudasActivas },
  ] = await Promise.all([
    db.from('ingresos').select('*').eq('mes', MES_ACTUAL).eq('anio', ANIO_ACTUAL),
    db.from('gastos')
      .select('monto, fecha, persona_id, pagado_monto, tarjeta_id, personas(nombre, color), categorias(nombre)')
      .gte('fecha', primerDia(ANIO_ACTUAL, MES_ACTUAL))
      .lte('fecha', ultimoDia(ANIO_ACTUAL, MES_ACTUAL))
      .not('excluir_resumen', 'is', true),
    db.from('ingresos').select('monto').eq('mes', MES_ANT).eq('anio', ANIO_ANT),
    db.from('gastos').select('monto')
      .gte('fecha', primerDia(ANIO_ANT, MES_ANT))
      .lte('fecha', ultimoDia(ANIO_ANT, MES_ANT))
      .not('excluir_resumen', 'is', true),
    db.from('gastos')
      .select('id, fecha_vencimiento, monto, descripcion, personas(nombre, color)')
      .gte('fecha_vencimiento', new Date().toISOString().split('T')[0])
      .lte('fecha_vencimiento', new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0])
      .order('fecha_vencimiento', { ascending: true })
      .limit(10),
    db.from('personas').select('id, nombre, color').eq('activa', true).order('nombre'),
    db.from('presupuesto').select('monto_planificado, concepto_id, conceptos(persona_id)')
      .eq('mes', MES_ACTUAL).eq('anio', ANIO_ACTUAL),
    db.from('ingresos').select('mes, monto').eq('anio', ANIO_ACTUAL),
    db.from('gastos').select('fecha, monto')
      .gte('fecha', `${ANIO_ACTUAL}-01-01`)
      .lte('fecha', `${ANIO_ACTUAL}-12-31`)
      .not('excluir_resumen', 'is', true),
    db.from('deudas')
      .select('id, nombre, cuota_mensual, cuotas_totales, cuotas_pagadas, personas(nombre, color)')
      .eq('activa', true)
      .not('cuota_mensual', 'is', null)
      .order('cuota_mensual', { ascending: false }),
  ])

  const ingMes = ingresosData?.reduce((s, r) => s + r.monto, 0) ?? 0
  const gastMes = gastosData?.reduce((s, r) => s + r.monto, 0) ?? 0
  const ingAnt = ingresosAntData?.reduce((s, r) => s + r.monto, 0) ?? 0
  const gastAnt = gastosAntData?.reduce((s, r) => s + r.monto, 0) ?? 0

  const gastosPorPersona: Record<string, number> = {}
  gastosData?.forEach(g => {
    gastosPorPersona[g.persona_id] = (gastosPorPersona[g.persona_id] ?? 0) + g.monto
  })

  const presupuestoPorPersona: Record<string, number> = {}
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  presupuestoData?.forEach((p: any) => {
    const pid = p.conceptos?.persona_id
    if (pid) presupuestoPorPersona[pid] = (presupuestoPorPersona[pid] ?? 0) + p.monto_planificado
  })

  const ingMeses = Array(12).fill(0)
  ingresosAnuales?.forEach(r => { ingMeses[r.mes - 1] += r.monto })

  const gastMeses = Array(12).fill(0)
  gastosAnuales?.forEach(g => {
    const m = new Date(g.fecha + 'T12:00:00').getMonth()
    gastMeses[m] += g.monto
  })

  // Deudas activas con cuota — para sección virtual en dashboard
  type DeudaActiva = {
    id: string; nombre: string; cuota_mensual: number
    cuotas_totales?: number | null; cuotas_pagadas?: number | null
    personas?: { nombre: string; color: string }[] | { nombre: string; color: string } | null
  }
  const cuotasDeudas = (deudasActivas ?? []) as DeudaActiva[]
  const totalCuotasDeuda = cuotasDeudas.reduce((s, d) => s + d.cuota_mensual, 0)

  const balance = ingMes - gastMes
  const pct = ingMes > 0 ? (balance / ingMes) * 100 : 0
  const semaforo = semaforoColor(pct)
  const sinDatos = ingMes === 0 && gastMes === 0

  const deltaIng = deltaLabel(ingMes, ingAnt)
  const deltaGast = deltaLabel(gastMes, gastAnt)

  const flujo = flujoCaja(
    (ingresosData ?? []) as { monto: number; dia?: number | null }[],
    (gastosData ?? []) as unknown as { monto: number; fecha: string }[],
    ANIO_ACTUAL, MES_ACTUAL,
  )

  const hoy = new Date()

  // Lo que queda para gastar este mes sin tocar el colchón.
  const disp = disponible(
    (ingresosData ?? []) as { monto: number; es_prestamo?: boolean | null }[],
    (gastosData ?? []) as unknown as Parameters<typeof disponible>[1],
  )
  const proximo = (vencimientos ?? [])[0] as
    { fecha_vencimiento: string; monto: number; descripcion?: string } | undefined

  return (
    <div className="space-y-6">
      {esHoy && (
        <div className="card-pad text-center">
          <p className="text-sm text-[var(--text-3)]">Te queda para gastar este mes</p>
          <p className="text-4xl md:text-5xl font-bold tabular-nums my-1.5"
            style={{ color: disp.libre >= 0 ? 'var(--ok)' : 'var(--bad)' }}>
            {formatGsCompleto(disp.libre)}
          </p>
          <p className="text-xs text-[var(--text-3)]">
            {disp.libre >= 0
              ? `después de pagar todo y dejar ${formatGs(COLCHON)} de colchón`
              : `te faltan ${formatGsCompleto(-disp.libre)} para cubrir el mes sin tocar el colchón`}
          </p>
          <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-[var(--border-soft)] text-sm">
            <div>
              <p className="text-xs text-[var(--text-3)]">Falta pagar</p>
              <p className="font-bold tabular-nums">{formatGsCompleto(disp.falta)}</p>
              <p className="text-xs text-[var(--text-3)]">
                {disp.pagosPendientes} {disp.pagosPendientes === 1 ? 'pago' : 'pagos'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-3)]">Próximo vencimiento</p>
              {proximo ? (
                <>
                  <p className="font-bold tabular-nums">{formatGsCompleto(proximo.monto)}</p>
                  <p className="text-xs text-[var(--text-3)]">
                    {proximo.descripcion} · {proximo.fecha_vencimiento.slice(8, 10)}/{proximo.fecha_vencimiento.slice(5, 7)}
                  </p>
                </>
              ) : (
                <p className="font-bold text-[var(--text-3)]">—</p>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <NavMes mes={MES_ACTUAL} anio={ANIO_ACTUAL} esHoy={esHoy} />
        {!sinDatos && (
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs md:text-sm font-semibold shrink-0
            ${pct >= 5 ? 'bg-emerald-100 text-emerald-800' : pct >= 0 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'}`}>
            {pct >= 5 ? <TrendingUp size={14}/> : pct >= 0 ? <Minus size={14}/> : <TrendingDown size={14}/>}
            <span className="hidden sm:inline">{semaforo.label} · </span>{pct.toFixed(1)}%
          </div>
        )}
      </div>

      {sinDatos ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 flex items-start gap-3">
          <AlertCircle className="text-amber-500 mt-0.5 shrink-0" size={20}/>
          <div>
            <p className="font-semibold text-amber-800">Sin datos para este mes</p>
            <p className="text-sm text-amber-700 mt-1">
              Todavía no hay ingresos ni gastos cargados. Podés <a href="/importar" className="underline font-medium">importar el Excel</a> o <a href="/gastos" className="underline font-medium">agregar gastos manualmente</a>.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
            <Card
              label="Ingresos del mes"
              value={formatGsCompleto(ingMes)}
              color="text-emerald-600"
              icon={<ArrowDownCircle size={18} className="text-emerald-500"/>}
              delta={deltaIng ? { label: `${deltaIng.pct} vs ${MESES[MES_ANT - 1]}`, sube: deltaIng.sube } : undefined}
            />
            <Card
              label="Gastos del mes"
              value={formatGsCompleto(gastMes)}
              color="text-red-500"
              icon={<ArrowUpCircle size={18} className="text-red-400"/>}
              delta={deltaGast ? { label: `${deltaGast.pct} vs ${MESES[MES_ANT - 1]}`, sube: deltaGast.sube } : undefined}
              deltaInvert
            />
            <Card
              label="Balance / Ahorro"
              value={formatGsCompleto(balance)}
              color={balance >= 0 ? 'text-emerald-600' : 'text-red-600'}
              icon={<Wallet size={18} className={balance >= 0 ? 'text-emerald-500' : 'text-red-400'}/>}
              sub={`Meta 5%: ${formatGsCompleto(ingMes * 0.05)}`}
            />
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-2 gap-2">
              <span className="font-semibold text-gray-700 text-sm">Progreso de ahorro</span>
              <span className={`font-bold text-sm shrink-0 ${semaforo.text}`}>{pct.toFixed(1)}% / meta 5%</span>
            </div>
            <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${semaforo.bg}`}
                style={{ width: `${Math.min(Math.max(pct, 0), 20) * 5}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>0%</span><span>5% meta</span><span>10%</span><span>15%</span><span>20%</span>
            </div>
            {gastMes === 0 && (
              <div className="flex items-center gap-2 mt-3 text-xs text-amber-600 bg-amber-50 rounded-lg p-2">
                <AlertCircle size={14}/>
                No hay gastos reales para {MESES[mesIdx]}. <a href="/gastos" className="underline ml-1">Agregar gastos</a>
              </div>
            )}
          </div>
          <div className={`bg-white rounded-xl p-5 shadow-sm border ${flujo.piso < 0 ? 'border-red-100' : 'border-gray-100'}`}>
            <div className="flex items-center gap-2 mb-3">
              <Wallet size={16} className={flujo.piso < 0 ? 'text-red-500' : 'text-emerald-500'}/>
              <h3 className="font-semibold text-gray-700">Flujo de caja — {MESES[mesIdx]}</h3>
            </div>
            <div className={`rounded-lg px-4 py-3.5 ${flujo.piso < 0 ? 'bg-red-50 border border-red-100' : 'bg-emerald-50 border border-emerald-100'}`}>
              <p className="text-sm text-gray-700">
                Punto más bajo: <span className="font-semibold">{flujo.diaPiso} de {MESES[mesIdx]}</span>
              </p>
              <p className={`text-xl font-bold mt-0.5 ${flujo.piso < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                {formatGsCompleto(flujo.piso)}
              </p>
            </div>
            <p className="text-xs text-gray-400 mt-3">
              Los sueldos entran el {flujo.diaSueldo} (último día hábil), pero la mayoría de los pagos
              caen antes. No incluye el saldo que viene del mes anterior.
            </p>
          </div>
        </>
      )}

      {personasData && personasData.length > 0 && !sinDatos && (
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-gray-700 mb-4">Gastos por persona — {MESES[mesIdx]}</h3>
          <div className="space-y-3">
            {personasData.map(p => {
              const real = gastosPorPersona[p.id] ?? 0
              const plan = presupuestoPorPersona[p.id] ?? 0
              const usoPct = plan > 0 ? (real / plan) * 100 : 0
              return (
                <div key={p.id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium" style={{ color: p.color }}>{p.nombre}</span>
                    <span className="text-gray-500">
                      {formatGs(real)}{plan > 0 ? ` / ${formatGs(plan)}` : ''}
                      {plan > 0 && (
                        <span className={`ml-2 font-semibold ${usoPct > 100 ? 'text-red-600' : 'text-gray-600'}`}>
                          {usoPct.toFixed(0)}%
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(usoPct || (real > 0 ? 50 : 0), 100)}%`, backgroundColor: p.color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {vencimientos && vencimientos.length > 0 && (
        <div className="bg-white rounded-xl p-5 shadow-sm border border-orange-100">
          <div className="flex items-center gap-2 mb-4">
            <Bell size={16} className="text-orange-500"/>
            <h3 className="font-semibold text-gray-700">Vencimientos próximos <span className="text-xs text-gray-400 font-normal">(próximos 15 días)</span></h3>
          </div>
          <div className="space-y-2">
            {vencimientos.map((v: {
              id: string
              fecha_vencimiento: string
              monto: number
              descripcion: string
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              personas: any
            }) => {
              const venc = new Date(v.fecha_vencimiento + 'T12:00:00')
              const diasRestantes = Math.ceil((venc.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24))
              const urgente = diasRestantes <= 3
              return (
                <div key={v.id} className={`flex items-center justify-between rounded-lg px-4 py-3.5 ${urgente ? 'bg-red-50 border border-red-100' : 'bg-orange-50 border border-orange-100'}`}>
                  <div>
                    <p className="font-medium text-gray-800 text-sm">{v.descripcion ?? '—'}</p>
                    <p className="text-xs mt-0.5" style={{ color: v.personas?.color }}>{v.personas?.nombre}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-800 text-sm">{formatGs(v.monto)}</p>
                    <p className={`text-xs font-semibold mt-0.5 ${urgente ? 'text-red-600' : 'text-orange-600'}`}>
                      {diasRestantes === 0 ? '¡Vence hoy!' : diasRestantes === 1 ? 'Vence mañana' : `${diasRestantes} días`}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {cuotasDeudas.length > 0 && (
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CreditCard size={16} className="text-orange-500"/>
              <h3 className="font-semibold text-gray-700">Cuotas de deudas este mes</h3>
            </div>
            <span className="text-sm font-bold text-orange-600">{formatGsCompleto(totalCuotasDeuda)}</span>
          </div>
          <div className="space-y-3">
            {cuotasDeudas.map(d => {
              const restantes = d.cuotas_totales != null && d.cuotas_pagadas != null
                ? d.cuotas_totales - d.cuotas_pagadas
                : null
              const pct = d.cuotas_totales && d.cuotas_pagadas != null
                ? Math.round((d.cuotas_pagadas / d.cuotas_totales) * 100)
                : null
              const color = (d.personas as { nombre: string; color: string } | null)?.color ?? '#F97316'
              return (
                <div key={d.id}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">{d.nombre}</span>
                      <span className="text-xs text-gray-400" style={{ color }}>
                        {(d.personas as { nombre: string; color: string } | null)?.nombre}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-semibold text-gray-800">{formatGs(d.cuota_mensual)}</span>
                      {restantes != null && (
                        <span className="text-xs text-gray-400 ml-2">
                          {restantes} {restantes === 1 ? 'cuota' : 'cuotas'} restantes
                        </span>
                      )}
                    </div>
                  </div>
                  {pct !== null && (
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-orange-400 transition-all" style={{ width: `${pct}%` }}/>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {ingMes > 0 && (
            <p className="text-xs text-gray-400 mt-4">
              Las cuotas representan el <span className="font-semibold text-orange-500">{((totalCuotasDeuda / ingMes) * 100).toFixed(1)}%</span> de los ingresos del mes.
            </p>
          )}
        </div>
      )}

      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
        <h3 className="font-semibold text-gray-700 mb-4">Ingresos vs Gastos — {ANIO_ACTUAL}</h3>
        <BarChart
          ingresos={ingMeses}
          gastos={gastMeses}
          meses={MESES}
          mesActual={MES_ACTUAL}
        />
      </div>
    </div>
  )
}

function Card({ label, value, color, sub, icon, delta, deltaInvert }: {
  label: string
  value: string
  color: string
  sub?: string
  icon?: React.ReactNode
  delta?: { label: string; sube: boolean }
  deltaInvert?: boolean
}) {
  const deltaPositivo = delta ? (deltaInvert ? !delta.sube : delta.sube) : false
  return (
    <div className="bg-white rounded-2xl p-4 md:p-5 shadow-sm border border-gray-100">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{label}</p>
        {icon}
      </div>
      <p className={`text-xl md:text-2xl font-bold ${color} leading-tight`}>{value}</p>
      {delta && (
        <p className={`text-xs mt-1 font-medium ${deltaPositivo ? 'text-emerald-600' : 'text-red-500'}`}>
          {delta.sube ? '▲' : '▼'} {delta.label}
        </p>
      )}
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  )
}

// ── Navegación de mes ─────────────────────────────────────────────────────────
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

function NavMes({ mes, anio, esHoy }: { mes: number; anio: number; esHoy: boolean }) {
  const prev = mes === 1 ? { m: 12, a: anio - 1 } : { m: mes - 1, a: anio }
  const next = mes === 12 ? { m: 1, a: anio + 1 } : { m: mes + 1, a: anio }

  return (
    <div className="flex items-center gap-2">
      <Link href={`/?mes=${prev.m}&anio=${prev.a}`}
        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
        <ChevronLeft size={18}/>
      </Link>
      <div className="text-center min-w-[140px]">
        <h2 className="text-xl md:text-2xl font-bold text-gray-800 leading-tight">
          {MESES[mes - 1]} {anio}
        </h2>
        {!esHoy && (
          <Link href="/" className="text-xs text-blue-500 hover:underline">Volver a hoy</Link>
        )}
      </div>
      <Link href={`/?mes=${next.m}&anio=${next.a}`}
        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
        <ChevronRight size={18}/>
      </Link>
    </div>
  )
}
