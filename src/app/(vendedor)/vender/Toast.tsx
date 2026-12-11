'use client'

export default function Toast({ message }: { message: string | null }) {
  if (!message) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4">
      <div className="rounded-full bg-violet-500 px-4 py-2 text-sm font-medium text-white shadow-lg">
        {message}
      </div>
    </div>
  )
}
