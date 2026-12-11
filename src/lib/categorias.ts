export type CategoriaLike = {
  id: number
  nombre: string
  parent_id: number | null
  orden?: number
}

export type CategoriaTreeNode<T extends CategoriaLike> = T & { children: CategoriaTreeNode<T>[] }

export function buildTree<T extends CategoriaLike>(categorias: T[]): CategoriaTreeNode<T>[] {
  const sorted = [...categorias].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
  const map = new Map<number, CategoriaTreeNode<T>>()
  const roots: CategoriaTreeNode<T>[] = []

  for (const cat of sorted) map.set(cat.id, { ...cat, children: [] })

  for (const cat of sorted) {
    const node = map.get(cat.id)!
    if (cat.parent_id === null) {
      roots.push(node)
    } else {
      map.get(cat.parent_id)?.children.push(node)
    }
  }

  return roots
}

export type CategoriaConRuta = {
  id: number
  nombre: string
  ruta: string
  nivel: number
  raiz: string
}

/** Aplana el árbol en una sola pasada, con la ruta completa y la raíz de cada nodo. */
export function flattenConRuta(categorias: CategoriaLike[]): CategoriaConRuta[] {
  const tree = buildTree(categorias)
  const result: CategoriaConRuta[] = []

  function visit(nodes: CategoriaTreeNode<CategoriaLike>[], nivel: number, raiz: string, rutaPrefix: string) {
    for (const node of nodes) {
      const ruta = rutaPrefix ? `${rutaPrefix} › ${node.nombre}` : node.nombre
      const raizNodo = raiz || node.nombre
      result.push({ id: node.id, nombre: node.nombre, ruta, nivel, raiz: raizNodo })
      visit(node.children, nivel + 1, raizNodo, ruta)
    }
  }

  visit(tree, 0, '', '')
  return result
}
