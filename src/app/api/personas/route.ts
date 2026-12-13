import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  const db = supabaseAdmin()
  const { data, error } = await db
    .from('personas')
    .select('id, nombre, color')
    .eq('activa', true)
    .order('nombre')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

// Toca la base en cada request: nunca se prerenderiza en el build.
export const dynamic = 'force-dynamic'
