'use client'

type Variante = { id: number; nombre: string; stock: number; activo: boolean }

type Producto = {
  id: number
  codigo: string
  detalle: string
  tiene_variantes: boolean
  stock: number | null
  variantes: Variante[]
  stock_total: number
}

type ExportRow = { codigo: string; producto: string; variante: string; stock: number; esTotal: boolean; esVariante: boolean }

function buildExportRows(productos: Producto[]): ExportRow[] {
  const ordenados = [...productos].sort((a, b) => a.codigo.localeCompare(b.codigo))
  return ordenados.flatMap((p): ExportRow[] => {
    if (p.tiene_variantes) {
      const activas = p.variantes.filter((v) => v.activo)
      return [
        { codigo: p.codigo, producto: p.detalle, variante: '', stock: p.stock_total, esTotal: true, esVariante: false },
        ...activas.map((v) => ({ codigo: '', producto: '', variante: v.nombre, stock: v.stock, esTotal: false, esVariante: true })),
      ]
    }
    return [{ codigo: p.codigo, producto: p.detalle, variante: '', stock: p.stock ?? 0, esTotal: false, esVariante: false }]
  })
}

function fechaHoy() {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export default function StockActualExport({ productos }: { productos: Producto[] }) {
  const rows = buildExportRows(productos)

  async function exportXlsx() {
    const XLSX = await import('xlsx')
    const data = rows.map((r) => ({
      Código: r.codigo,
      Producto: r.producto,
      Variante: r.esVariante ? `    - ${r.variante}` : r.variante,
      Stock: r.stock,
    }))
    const ws = XLSX.utils.json_to_sheet(data)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Stock actual')
    XLSX.writeFile(wb, `stock_actual_${fechaHoy()}.xlsx`)
  }

  async function exportPdf() {
    const { jsPDF } = await import('jspdf')
    const autoTable = (await import('jspdf-autotable')).default
    const doc = new jsPDF({ orientation: 'portrait' })
    doc.setFontSize(13)
    doc.text('Stock actual — Sistema de Ventas', 14, 14)
    if (rows.length === 0) return

    autoTable(doc, {
      head: [['Código', 'Producto', 'Variante', 'Stock']],
      body: rows.map((r) => [r.codigo, r.producto, r.esVariante ? `    - ${r.variante}` : r.variante, String(r.stock)]),
      startY: 22,
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [251, 146, 60], textColor: 28 },
      didParseCell: (data) => {
        if (data.section !== 'body') return
        const row = rows[data.row.index]
        if (row?.esTotal) data.cell.styles.fontStyle = 'bold'
        if (row?.esVariante) {
          data.cell.styles.textColor = [130, 130, 130]
          data.cell.styles.fontStyle = 'italic'
        }
      },
    })
    doc.save(`stock_actual_${fechaHoy()}.pdf`)
  }

  if (rows.length === 0) return null

  return (
    <div className="flex gap-2">
      <button
        onClick={exportXlsx}
        className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
      >
        Excel
      </button>
      <button
        onClick={exportPdf}
        className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
      >
        PDF
      </button>
    </div>
  )
}
