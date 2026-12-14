# Manual de uso — Stock Ferias

Guía para el equipo que usa el sistema en la feria. Los textos entre comillas son los que aparecen en pantalla.

## Cómo funciona en una frase

Los **vendedores** cargan el pedido en el celular, la **caja** lo cobra en la PC y el **stock se descuenta solo** en el momento del cobro.

## Roles

| Rol | Qué puede hacer | Dónde trabaja |
|-----|-----------------|---------------|
| Vendedor | Cargar y enviar pedidos | Celular |
| Cajero | Cobrar y cancelar pedidos, ver reportes y stock, configurar métodos de pago | PC de caja |
| Administrador | Todo lo anterior, más productos, categorías, combos, descuentos y usuarios | PC |

## Primeros pasos

### Entrar al sistema

1. Abre la dirección web del sistema.
2. Escribe tu "Usuario" y "Contraseña" y toca "Ingresar".
3. El sistema te lleva solo a tu pantalla: los vendedores a la de venta, cajeros y administradores al Dashboard.

Si ves "Tu usuario está desactivado.", pídele al administrador que lo reactive.

La sesión se cierra sola después de **3 días sin uso**. Para salir antes: "cerrar sesión" (abajo del menú) o "Salir" en la pantalla del vendedor.

### Instalar en el celular

Abre la dirección en el navegador del celular y usa la opción **"Agregar a la pantalla de inicio"**. Queda como una app más.

## Vendedor: cargar un pedido

1. **Busca el producto:** usa las categorías de arriba o el buscador ("buscar por código, nombre, categoría..."). El botón "123" abre el teclado numérico para buscar por código. Puedes ordenar la lista "A-Z" o por "COD".
2. **Agrégalo:** toca el producto.
   - Si tiene **variantes** (color, modelo, etc.), se abre "Elegí variante": elige una, ajusta la "cantidad" y toca "Agregar al pedido". Puedes agregar varias variantes sin cerrar la ventana.
   - Los **combos** aparecen arriba de la lista y se venden como una unidad.
3. **Revisa el pedido:** toca la barra inferior con el total. En "Pedido" puedes cambiar cantidades, escribir "Notas (opcional)" y usar "Agregar descuento / promoción".
4. **Envíalo:** toca "Enviar pedido". Aparece "Pedido enviado" con el **N° de orden** en grande: díselo al cliente para que lo pague en caja.
5. Toca "Nuevo pedido" para el siguiente cliente.

Datos útiles:

- Arriba ves cuántos pedidos cargaste hoy y el último número de orden.
- Los números de orden **empiezan de nuevo cada día**.
- "Cancelar pedido" solo vacía el carrito en tu pantalla; no borra nada que ya se haya enviado.
- **Promos por cantidad:** si un producto tiene promo (por ejemplo, desde 3 unidades), el precio baja solo al llegar a esa cantidad.
- No se puede agregar más cantidad de la que hay en stock.

## Caja: cobrar

La pantalla "Caja" tiene tres columnas: **"Pendientes"**, **"En cobro"** y **"Cobrados (últimos)"**. Los pedidos nuevos aparecen solos, sin recargar.

Arriba a la derecha hay un indicador: **"LIVE"** quiere decir que todo está conectado. Si dice "CONECTANDO" o "SIN CONEXIÓN", revisa el wifi.

### Cobrar un pedido

1. Pide al cliente su número de orden y toca ese pedido en "Pendientes".
2. Elige el "Método de pago". Si el método tiene recargo o descuento, el "Total" se actualiza solo.
3. Toca "Cobrar $…". El pedido pasa a "Cobrados" y el stock se descuenta.

Si falta mercadería, el sistema no cobra y avisa, por ejemplo: "Sin stock: Cuaderno A4 (disponible: 2, pedido: 3)". Corrige el pedido con el vendedor.

"← volver" devuelve el pedido a "Pendientes" sin cobrarlo.

### Cancelar

- **Un pedido pendiente:** ábrelo, toca "Cancelar", escribe un "Motivo (opcional)" y toca "Confirmar cancelación". No afecta el stock.
- **Un pedido ya cobrado:** ábrelo en "Cobrados", toca "Cancelar este cobro" y luego "Confirmar". **El stock vuelve solo.**

## Si se corta el wifi

- Aparece una barra roja: "Sin conexión — reintentando cuando vuelva la señal". Cuando vuelve, se ve "Conexión restablecida" y la pantalla se actualiza sola.
- **Sin conexión no se pueden enviar ni cobrar pedidos**: el sistema no los guarda para después. Espera a que vuelva la señal y repite la acción.
- Recomendación: lleva a la feria un plan B de internet (por ejemplo, compartir datos desde un celular) y anota en papel las ventas que se hagan durante un corte largo.

## Reportes y stock (administrador y cajero)

### Dashboard

Resumen de "Hoy", "Esta semana" o "Este mes" (toca "Aplicar"): "Ingresos", pedidos "Pendientes", "Unidades vendidas", "Ticket promedio" y gráficos de ventas por hora o día, por método de pago y por vendedor.

### Reportes

Historial de ventas con filtros por vendedor, método de pago y estado ("Cobrado", "Cancelado", "Pendiente"). Botones "Excel" y "PDF" para descargarlo.

### Stock

Muestra el stock actual y todos los movimientos (Venta, Reversión, Ingreso, Ajuste, Merma).

- "+ Ingreso": mercadería que entra.
- "+ merma": mercadería rota o perdida.
- "+ ajuste": corregir el stock después de un conteo (número negativo resta, positivo suma).

Botones "Excel" y "PDF" para descargar el stock. **Descárgalo antes y después de cada feria como respaldo.**

### Métodos de pago

En "Configuración" del menú. "+ Nuevo método" o "Editar". En "Ajuste (%)", un número **negativo es descuento** (por ejemplo, −10 para efectivo) y uno **positivo es recargo** (por ejemplo, 10 para tarjeta).

## Administración (solo administrador)

### Productos

- "+ nuevo producto" para crear; toca uno de la lista para editarlo y luego "guardar cambios".
- **Variantes:** "+ agregar variante" (por ejemplo, colores de un mismo cuaderno). Cada variante tiene su propio stock.
- **Fotos:** JPG, PNG o WEBP de hasta 15 MB; puedes subirlas, arrastrarlas o pegarlas. Se comprimen solas.
- **Promo por cantidad:** mínimo de unidades y tipo ("% de descuento" o "precio fijo c/u").
- **Activo:** solo los productos activos aparecen en la pantalla de venta. Para dejar de vender algo, **desactívalo** en lugar de borrarlo: borrar no se puede deshacer.

### Categorías

"+ Nueva categoría" y "+ Sub" para subcategorías (hasta 3 niveles). Para cambiar el orden en que las ve el vendedor, arrástralas desde el asa. Una categoría que ya tiene productos no puede tener subcategorías.

### Combos

"+ nuevo combo": junta 2 o más productos que se venden juntos a un precio. Un combo aparece sin stock si falta alguno de sus productos. Si ya tiene ventas, no se puede borrar: desactívalo.

### Descuentos

"+ nuevo descuento": código (por ejemplo, 2X1LAP), nombre, tipo ("% de descuento" o "monto fijo") y valor. El vendedor los aplica desde el carrito. Si ya se usó, desactívalo en lugar de borrarlo.

### Usuarios

"+ Nuevo usuario": nombre, usuario, contraseña (mínimo 6 caracteres) y rol ("Admin", "Cajero" o "Vendedor"). Un usuario con ventas no se puede borrar: desactívalo cuando esa persona deje de trabajar.

## Preguntas frecuentes

**El vendedor no ve un producto.** Revisa que esté activo y que tenga stock.

**Cobré un pedido por error.** En "Cobrados", "Cancelar este cobro": el stock vuelve solo. Si el cliente igual lleva la mercadería, pide al vendedor que cargue el pedido de nuevo.

**El stock no coincide con lo que hay en la mesa.** Cuenta y usa "+ ajuste" en Stock. Los movimientos quedan registrados.

**El sistema no carga nada.** Revisa el wifi. Si hay internet y sigue sin funcionar, puede que la base de datos esté pausada: ver la sección 5 de `ENTREGA.md`.
