// Genera las filas mensuales de un gasto fijo o suscripción.
export function crearGastosRecurrentes({
  fechaBase, persona_id, descripcion, categoria_id, tarjeta_id, monto, nota, fuente, tipo_recurrencia, meses,
}: {
  fechaBase: string
  persona_id: string
  descripcion: string
  categoria_id: string
  tarjeta_id?: string | null
  monto: number
  nota: string
  fuente: string
  tipo_recurrencia: 'suscripcion' | 'fijo'
  meses?: number
}) {
  const suscripcion_id = crypto.randomUUID()
  const [anioBase, mesInicio, dia] = fechaBase.split('-').map(Number)
  // Sin `meses`, se repite hasta diciembre del mismo año (lo de siempre).
  const cantidad = Math.min(Math.max(meses ?? 13 - mesInicio, 1), 120)

  return Array.from({ length: cantidad }, (_, i) => {
    const mesAbs = mesInicio + i
    const anio = anioBase + Math.floor((mesAbs - 1) / 12)
    const mes = ((mesAbs - 1) % 12) + 1
    const ultimoDia = new Date(anio, mes, 0).getDate()
    return {
    fecha: `${anio}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, ultimoDia)).padStart(2, '0')}`,
    descripcion,
    categoria_id,
    tarjeta_id: tarjeta_id || null,
    persona_id,
    monto,
    nota,
    fuente,
    pendiente_confirmacion: false,
    tipo_recurrencia,
    suscripcion_id,
  }})
}
