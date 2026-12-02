import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import Sidebar from '@/components/Sidebar'
import CargaRapida from '@/components/CargaRapida'
import SubNav from '@/components/SubNav'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Presupuesto Familiar 2026',
  description: 'Gestión de finanzas familiares',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Presupuesto',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${inter.className} bg-gray-50 text-gray-900`}>
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 min-w-0 md:ml-64 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden">
            <SubNav />
            {children}
          </main>
          <CargaRapida />
        </div>
      </body>
    </html>
  )
}
