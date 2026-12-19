import {
  LayoutDashboard, PlusCircle, Calculator, TrendingDown,
  FileText, Upload, BarChart2, Repeat2, CreditCard, ListChecks, ClipboardPaste, MessageCircle,
} from 'lucide-react'

/**
 * Cuatro grupos en vez de diez entradas sueltas. El primero de cada grupo es la
 * pantalla a la que lleva la pestaña; el resto se alcanza desde ahí.
 */
export const grupos = [
  { label: 'Hoy', icon: LayoutDashboard, items: [
    { href: '/',            label: 'Resumen',     icon: LayoutDashboard },
    { href: '/pagos',       label: 'Pagos',       icon: ListChecks },
    { href: '/chat',        label: 'Preguntar',   icon: MessageCircle },
  ]},
  { label: 'Cargar', icon: PlusCircle, items: [
    { href: '/gastos',      label: 'Gastos',      icon: PlusCircle },
    { href: '/extracto',    label: 'Extracto',    icon: ClipboardPaste },
    { href: '/facturas',    label: 'Factura',     icon: Upload },
    { href: '/importar',    label: 'Importar',    icon: FileText },
  ]},
  { label: 'Deudas', icon: CreditCard, items: [
    { href: '/tarjetas',    label: 'Tarjetas',    icon: CreditCard },
    { href: '/deudas',      label: 'Préstamos',   icon: TrendingDown },
    { href: '/simular',     label: 'Simular',     icon: Calculator },
  ]},
  { label: 'Reportes', icon: BarChart2, items: [
    { href: '/reportes',    label: 'Reportes',    icon: BarChart2 },
    { href: '/recurrentes', label: 'Recurrentes', icon: Repeat2 },
  ]},
]

export function grupoDe(path: string) {
  return grupos.find(g => g.items.some(i => i.href === path))
}
