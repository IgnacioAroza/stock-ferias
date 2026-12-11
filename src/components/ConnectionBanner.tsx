'use client'

import { startTransition, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function ConnectionBanner() {
  const [online, setOnline] = useState(
    () => typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean' || navigator.onLine
  )
  const [justRecovered, setJustRecovered] = useState(false)
  const wasOfflineRef = useRef(!online)
  const router = useRouter()

  useEffect(() => {
    let recoveredTimeout: ReturnType<typeof setTimeout>

    function handleOnline() {
      setOnline(true)
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false
        setJustRecovered(true)
        recoveredTimeout = setTimeout(() => setJustRecovered(false), 4000)
      }
    }

    function handleOffline() {
      wasOfflineRef.current = true
      setOnline(false)
      setJustRecovered(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      clearTimeout(recoveredTimeout)
    }
  }, [])

  // Efecto aparte: refresca los datos del servidor recién después de confirmar
  // la reconexión. router.refresh() va envuelto en startTransition porque, llamado
  // directo desde este efecto, React 19 lo marca como una actualización del
  // componente Router en pleno render de ConnectionBanner.
  useEffect(() => {
    if (!justRecovered) return
    startTransition(() => router.refresh())
  }, [justRecovered, router])

  if (online && !justRecovered) return null

  return (
    <div
      role="status"
      className={`fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium tracking-wide ${
        online ? 'bg-emerald-500 text-zinc-900' : 'bg-red-500 text-white'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-zinc-900' : 'bg-white animate-pulse'}`} />
      {online ? 'Conexión restablecida' : 'Sin conexión — reintentando cuando vuelva la señal'}
    </div>
  )
}
