'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { grupos, grupoDe } from './nav'


export default function Sidebar() {
  const path = usePathname()

  return (
    <>
      {/* ── Desktop sidebar ─────────────────────────────────────────── */}
      <aside className="hidden md:flex fixed left-0 top-0 h-full w-64 flex-col z-50"
        style={{ background: 'var(--brand)' }}>

        {/* Header */}
        <div className="px-5 pt-6 pb-5 flex items-center gap-3"
          style={{ borderBottom: '1px solid rgba(255,255,255,.08)' }}>
          <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <span className="text-white text-base font-bold leading-none">₲</span>
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-semibold leading-tight truncate">Presupuesto</p>
            <p className="text-white/45 text-xs mt-0.5 truncate">Familia Servin · 2026</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {grupos.map(grupo => (
            <div key={grupo.label} className="mb-3">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide"
                style={{ color: 'rgba(255,255,255,.35)' }}>{grupo.label}</p>
              {grupo.items.map(({ href, label, icon: Icon }) => {
                const active = path === href
                return (
                  <Link key={href} href={href}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 relative"
                    style={{
                      color:      active ? '#fff' : 'rgba(255,255,255,.55)',
                      background: active ? 'rgba(255,255,255,.12)' : 'transparent',
                    }}>
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-white" />
                    )}
                    <Icon size={17} strokeWidth={active ? 2.25 : 1.75}
                      style={{ opacity: active ? 1 : 0.7 }} />
                    <span>{label}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-5 py-4" style={{ borderTop: '1px solid rgba(255,255,255,.08)' }}>
          <p className="text-xs" style={{ color: 'rgba(255,255,255,.3)' }}>Meta ahorro: 5% del ingreso</p>
        </div>
      </aside>

      {/* ── Mobile bottom nav ───────────────────────────────────────── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 safe-area-pb"
        style={{ background: 'var(--brand)', borderTop: '1px solid rgba(255,255,255,.08)' }}>
        <div className="flex">
          {grupos.map(({ label, icon: Icon, items }) => {
            const active = grupoDe(path)?.label === label
            return (
              <Link key={label} href={items[0].href}
                className="flex-1 flex flex-col items-center gap-1 py-2.5 relative transition-colors"
                style={{ color: active ? '#fff' : 'rgba(255,255,255,.45)' }}
                aria-current={active ? 'page' : undefined}>
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-white" />
                )}
                <Icon size={20} strokeWidth={active ? 2.25 : 1.75} />
                <span className="text-[11px] leading-none font-medium">{label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
