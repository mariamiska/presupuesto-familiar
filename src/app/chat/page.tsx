'use client'

import { useState, useRef, useEffect } from 'react'
import { Send, Loader2 } from 'lucide-react'

type Mensaje = { rol: 'yo' | 'app'; texto: string }

const SUGERENCIAS = [
  '¿Cuánto me queda este mes?',
  '¿Qué me falta pagar?',
  '¿Cómo viene marzo?',
  '¿Cuánto debo en tarjetas?',
]

export default function ChatPage() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const fin = useRef<HTMLDivElement>(null)

  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }) }, [mensajes, pensando])

  async function preguntar(pregunta: string) {
    if (!pregunta.trim() || pensando) return
    const historial = mensajes
    setMensajes([...historial, { rol: 'yo', texto: pregunta }])
    setTexto('')
    setPensando(true)
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pregunta, historial }),
    })
    const data = await res.json().catch(() => ({ error: 'No se pudo leer la respuesta' }))
    setPensando(false)
    setMensajes(m => [...m, { rol: 'app', texto: data.respuesta ?? `No pude responder: ${data.error}` }])
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-1)]">Preguntale a la app</h2>
        <p className="text-sm text-[var(--text-3)]">Sabe lo que está cargado: gastos, ingresos, tarjetas y lo que viene.</p>
      </div>

      <div className="card-pad space-y-3 min-h-[50vh]">
        {!mensajes.length && (
          <div className="flex flex-wrap gap-2">
            {SUGERENCIAS.map(s => (
              <button key={s} onClick={() => preguntar(s)} className="chip">{s}</button>
            ))}
          </div>
        )}

        {mensajes.map((m, i) => (
          <div key={i} className={m.rol === 'yo' ? 'flex justify-end' : 'flex justify-start'}>
            <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap"
              style={m.rol === 'yo'
                ? { background: 'var(--brand)', color: '#fff' }
                : { background: 'var(--border-soft)', color: 'var(--text-1)' }}>
              {m.texto}
            </div>
          </div>
        ))}

        {pensando && (
          <div className="flex items-center gap-2 text-sm text-[var(--text-3)]">
            <Loader2 size={16} className="animate-spin"/> Mirando los números…
          </div>
        )}
        <div ref={fin}/>
      </div>

      <form onSubmit={e => { e.preventDefault(); preguntar(texto) }}
        className="flex gap-2 sticky bottom-20 md:bottom-4">
        <input value={texto} onChange={e => setTexto(e.target.value)}
          placeholder="Escribí tu pregunta" aria-label="Pregunta"
          className="input flex-1"/>
        <button type="submit" disabled={!texto.trim() || pensando}
          aria-label="Enviar pregunta" className="btn btn-primary">
          <Send size={16}/>
        </button>
      </form>
    </div>
  )
}
