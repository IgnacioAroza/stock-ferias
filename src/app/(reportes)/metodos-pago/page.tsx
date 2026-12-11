import { createClient } from '@/lib/supabase/server'
import MetodosPagoList from './MetodosPagoList'

export default async function MetodosPagoPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('metodos_pago')
    .select('id, nombre, ajuste_porcentaje, activo, orden')
    .order('orden')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">Métodos de pago</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Configurá el recargo o descuento de cada método. Los cambios aplican al próximo cobro.
        </p>
      </div>

      <MetodosPagoList metodos={data ?? []} />
    </div>
  )
}
