'use client'

type Row = Record<string, string | number | null | undefined>

export default function ExportButtons({
  rows,
  filename,
  pdfTitle,
  orientation = 'landscape',
}: {
  rows: Row[]
  filename: string // sin extensión, ej: "reportes_ventas"
  pdfTitle: string
  orientation?: 'portrait' | 'landscape'
}) {
  async function exportXlsx() {
    const XLSX = await import('xlsx')
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Datos')
    XLSX.writeFile(wb, `${filename}.xlsx`)
  }

  async function exportPdf() {
    const { jsPDF } = await import('jspdf')
    const autoTable = (await import('jspdf-autotable')).default
    const doc = new jsPDF({ orientation })
    doc.setFontSize(13)
    doc.text(pdfTitle, 14, 14)
    if (rows.length === 0) return
    autoTable(doc, {
      head: [Object.keys(rows[0])],
      body: rows.map(r => Object.values(r).map(v => String(v ?? ''))),
      startY: 22,
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [251, 146, 60], textColor: 28 },
    })
    doc.save(`${filename}.pdf`)
  }

  if (rows.length === 0) return null

  return (
    <div className="flex gap-2">
      <button
        onClick={exportXlsx}
        className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
        Excel
      </button>
      <button
        onClick={exportPdf}
        className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
        PDF
      </button>
    </div>
  )
}
