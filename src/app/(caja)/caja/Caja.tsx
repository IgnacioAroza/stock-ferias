'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cobrarPedido, cancelarPedido } from './actions'
import type { Pedido, PedidoCobrado, MetodoPago } from './types'
import KanbanColumn from './KanbanColumn'
import PedidoCard from './PedidoCard'
import CobroPanel from './CobroPanel'
import CancelCobradoPanel from './CancelCobradoPanel'

export type { Pedido, PedidoCobrado, MetodoPago } from './types'

const PEDIDO_SELECT = `
  id, numero_orden, subtotal, notas, fecha_pedido, created_at,
  vendedor:profiles!vendedor_id(nombre),
  pedido_items(
    id, cantidad, precio_lista, precio_aplicado,
    producto:productos(detalle, codigo),
    variante:producto_variantes(nombre)
  )
`

export default function Caja({
  pedidosIniciales,
  cobradosIniciales,
  metodosPago,
}: {
  pedidosIniciales: Pedido[]
  cobradosIniciales: PedidoCobrado[]
  metodosPago: MetodoPago[]
}) {
  const [pendientes, setPendientes] = useState<Pedido[]>(pedidosIniciales)
  const [enCobro, setEnCobro] = useState<Pedido | null>(null)
  const [cobrados, setCobrados] = useState<PedidoCobrado[]>(cobradosIniciales)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [cobradoSeleccionado, setCobradoSeleccionado] = useState<PedidoCobrado | null>(null)
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'error'>('connecting')
  const [now, setNow] = useState(() => Date.now())

  const enCobroRef = useRef<Pedido | null>(null)
  useEffect(() => { enCobroRef.current = enCobro }, [enCobro])

  // Actualiza los tiempos relativos cada 30s
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  // Realtime
  useEffect(() => {
    const supabase = createClient()
    let channel: ReturnType<typeof supabase.channel> | undefined
    let cancelled = false

    const setup = async () => {
      // Garantiza que el JWT esté disponible antes de suscribir
      // (evita race condition donde el WS handshake va sin auth)
      await supabase.auth.getSession()
      // Si el cleanup corrió antes de que getSession() resolviera, no crear el canal
      if (cancelled) return

      channel = supabase
        .channel('caja-pedidos')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'pedidos' },
          async (payload) => {
            const id = (payload.new as { id?: string }).id
            if (!id) return
            const { data } = await supabase
              .from('pedidos')
              .select(PEDIDO_SELECT)
              .eq('id', id)
              .eq('estado', 'pendiente')
              .single()
            if (data) setPendientes(prev => [...prev, data as unknown as Pedido])
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'pedidos' },
          (payload) => {
            const updated = payload.new as { id: string; estado: string }
            if (updated.estado === 'cancelado') {
              setPendientes(prev => prev.filter(p => p.id !== updated.id))
              if (enCobroRef.current?.id === updated.id) setEnCobro(null)
            }
          }
        )
        .subscribe(status => {
          if (status === 'SUBSCRIBED') setRealtimeStatus('live')
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setRealtimeStatus('error')
          else setRealtimeStatus('connecting')
        })
    }

    setup()

    return () => {
      cancelled = true
      if (channel) supabase.removeChannel(channel)
    }
  }, [])

  // ── Handlers ──────────────────────────────────────────────────────────────

  function handleCancelarCobrado(motivo: string) {
    if (!cobradoSeleccionado) return
    setError(null)
    startTransition(async () => {
      try {
        await cancelarPedido({ pedidoId: cobradoSeleccionado.id, motivo })
        setCobrados(prev => prev.filter(p => p.id !== cobradoSeleccionado.id))
        setCobradoSeleccionado(null)
      } catch {
        setError('No se pudo cancelar el cobro.')
      }
    })
  }

  function seleccionar(pedido: Pedido) {
    setPendientes(prev => prev.filter(p => p.id !== pedido.id))
    setEnCobro(pedido)
    setError(null)
  }

  function devolver() {
    if (enCobro) {
      setPendientes(prev =>
        [...prev, enCobro].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )
      )
    }
    setEnCobro(null)
    setError(null)
  }

  function handleCobrar(metodoPagoId: number, ajuste: number, total: number) {
    if (!enCobro) return
    setError(null)
    startTransition(async () => {
      const result = await cobrarPedido({ pedidoId: enCobro.id, metodoPagoId, ajustePorcentaje: ajuste, totalCobrado: total })
      if (!result.ok) {
        setError(result.message)
        return
      }
      const metodoPago = metodosPago.find(m => m.id === metodoPagoId)
      const nuevo: PedidoCobrado = {
        id: enCobro.id,
        numero_orden: enCobro.numero_orden,
        subtotal: enCobro.subtotal,
        total_cobrado: total,
        cobrado_at: new Date().toISOString(),
        created_at: enCobro.created_at,
        vendedor: enCobro.vendedor,
        metodo_pago: metodoPago ? { nombre: metodoPago.nombre } : null,
        pedido_items: enCobro.pedido_items.map(i => ({ id: i.id })),
      }
      setCobrados(prev => [nuevo, ...prev].slice(0, 8))
      setEnCobro(null)
    })
  }

  function handleCancelar(motivo: string) {
    if (!enCobro) return
    setError(null)
    startTransition(async () => {
      try {
        await cancelarPedido({ pedidoId: enCobro.id, motivo })
        setEnCobro(null)
      } catch {
        setError('No se pudo cancelar el pedido.')
      }
    })
  }

  // ── UI ────────────────────────────────────────────────────────────────────

  return (
    <main className="flex flex-1 flex-col gap-4 overflow-hidden bg-zinc-950 p-5">

      {/* Header interno */}
      <div className="flex shrink-0 items-center justify-between">
        <div>
          <p className="text-lg font-bold text-zinc-100">Caja · vista kanban</p>
          <p className="text-xs text-zinc-500">tocá un pedido para cobrarlo</p>
        </div>
        <div className={`flex items-center gap-1.5 rounded-lg border border-dashed px-3 py-1.5 text-xs font-medium tracking-widest ${
          realtimeStatus === 'live'       ? 'border-emerald-500 text-emerald-400' :
          realtimeStatus === 'connecting' ? 'border-yellow-500 text-yellow-400'  :
                                           'border-red-500 text-red-400'
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full ${
            realtimeStatus === 'live'       ? 'bg-emerald-400 animate-pulse' :
            realtimeStatus === 'connecting' ? 'bg-yellow-400'                :
                                             'bg-red-400'
          }`} />
          {realtimeStatus === 'live' ? 'LIVE' : realtimeStatus === 'connecting' ? 'CONECTANDO' : 'SIN CONEXIÓN'}
        </div>
      </div>

      {/* Kanban */}
      <div className="flex flex-1 gap-4 overflow-hidden">

        {/* Pendientes */}
        <KanbanColumn titulo="Pendientes" dot="yellow" count={pendientes.length}>
          {pendientes.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-600">Sin pedidos pendientes</p>
          ) : (
            pendientes.map(p => (
              <PedidoCard
                key={p.id}
                numeroOrden={p.numero_orden}
                subtotal={p.subtotal}
                vendedorNombre={p.vendedor?.nombre ?? null}
                itemCount={p.pedido_items.length}
                timestampAt={p.created_at}
                variant="pendiente"
                now={now}
                onClick={() => seleccionar(p)}
              />
            ))
          )}
        </KanbanColumn>

        {/* En cobro */}
        <KanbanColumn titulo="En cobro" dot="orange" count={enCobro ? 1 : 0}>
          {enCobro ? (
            <PedidoCard
              numeroOrden={enCobro.numero_orden}
              subtotal={enCobro.subtotal}
              vendedorNombre={enCobro.vendedor?.nombre ?? null}
              itemCount={enCobro.pedido_items.length}
              timestampAt={enCobro.created_at}
              variant="enCobro"
              now={now}
            />
          ) : (
            <p className="py-8 text-center text-sm text-zinc-600">—</p>
          )}
        </KanbanColumn>

        {/* Cobrados */}
        <KanbanColumn titulo="Cobrados (últimos)" dot="green" count={cobrados.length}>
          {cobrados.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-600">Sin cobros hoy</p>
          ) : (
            cobrados.map(p => (
              <PedidoCard
                key={p.id}
                numeroOrden={p.numero_orden}
                subtotal={p.subtotal}
                totalCobrado={p.total_cobrado}
                vendedorNombre={p.vendedor?.nombre ?? null}
                itemCount={p.pedido_items.length}
                timestampAt={p.cobrado_at ?? p.created_at}
                metodoPagoNombre={p.metodo_pago?.nombre ?? null}
                variant="cobrado"
                now={now}
                onClick={() => { setCobradoSeleccionado(p); setError(null) }}
              />
            ))
          )}
        </KanbanColumn>
      </div>

      {/* Modal cancelar cobrado */}
      {cobradoSeleccionado && (
        <CancelCobradoPanel
          pedido={cobradoSeleccionado}
          isPending={isPending}
          error={error}
          onCancelar={handleCancelarCobrado}
          onClose={() => { setCobradoSeleccionado(null); setError(null) }}
        />
      )}

      {/* Modal de cobro */}
      {enCobro && (
        <CobroPanel
          pedido={enCobro}
          metodosPago={metodosPago}
          isPending={isPending}
          error={error}
          onCobrar={handleCobrar}
          onDevolver={devolver}
          onCancelar={handleCancelar}
        />
      )}
    </main>
  )
}
