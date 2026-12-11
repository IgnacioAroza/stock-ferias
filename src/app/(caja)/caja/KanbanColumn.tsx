import type { ReactNode } from 'react'

const dots = {
  yellow: 'bg-yellow-400',
  orange: 'bg-orange-400',
  green:  'bg-green-400',
} as const

type Props = {
  titulo: string
  dot: keyof typeof dots
  count: number
  children: ReactNode
}

export default function KanbanColumn({ titulo, dot, count, children }: Props) {
  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-2xl bg-zinc-900 p-4">
      <div className="mb-4 flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${dots[dot]}`} />
          <h2 className="text-sm font-semibold text-zinc-200">{titulo}</h2>
        </div>
        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-500">
          {count}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto">
        {children}
      </div>
    </div>
  )
}
