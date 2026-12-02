'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { grupoDe } from './nav'

/** Hermanos del grupo actual. Sólo en móvil: en desktop ya están en el sidebar. */
export default function SubNav() {
  const path = usePathname()
  const grupo = grupoDe(path)
  if (!grupo || grupo.items.length < 2) return null

  return (
    <nav aria-label={`Secciones de ${grupo.label}`} className="md:hidden flex gap-2 mb-4 overflow-x-auto">
      {grupo.items.map(({ href, label }) => (
        <Link key={href} href={href}
          className={path === href ? 'chip chip-on shrink-0' : 'chip shrink-0'}
          aria-current={path === href ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
