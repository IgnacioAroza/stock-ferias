# Guía de entrega — Stock Ferias

Este documento explica qué recibes, qué cuentas necesitas y cómo poner el sistema en marcha a tu nombre. Está pensado para ti y para la persona técnica que te ayude con la instalación.

- **Para usar el sistema día a día:** [`MANUAL_DE_USO.md`](MANUAL_DE_USO.md).
- **Para instalarlo o modificarlo:** [`README.md`](../README.md) y [`AGENTS.md`](../AGENTS.md).

## 1. Qué recibes

| Elemento | Qué es |
|----------|--------|
| Código fuente completo | Este repositorio: la aplicación web (Next.js) y la base de datos versionada (`supabase/migrations/`). |
| Documentación técnica | `README.md` (instalación y deploy), `AGENTS.md` (arquitectura y reglas para cambios seguros), `docs/db/` (esquema, diagrama de tablas y flujos). |
| Manual de uso | `docs/MANUAL_DE_USO.md`, por rol: vendedor, cajero y administrador. |
| Tus datos | Productos, categorías, variantes, fotos, métodos de pago e historial de pedidos y stock, migrados a tu propia base (ver sección 4). |

El sistema queda **100 % a tu nombre**: el código en tu cuenta de GitHub, la base de datos en tu cuenta de Supabase y la web en tu cuenta de Vercel. Nadie más necesita acceso.

## 2. Cuentas que necesitas

Créalas con un email del negocio (no personal), y guarda las contraseñas en un gestor de contraseñas.

| Servicio | Para qué | Plan recomendado |
|----------|----------|------------------|
| [GitHub](https://github.com) | Guardar el código | Gratis |
| [Supabase](https://supabase.com) | Base de datos, usuarios y fotos | Ver sección 5 |
| [Vercel](https://vercel.com) | Publicar la web | Ver sección 5 |
| Dominio propio (opcional) | Una dirección tipo `ventas.tunegocio.com` | Desde el registrador que prefieras |

## 3. Pasos de la instalación

Los detalles técnicos de cada paso están en el `README.md`. Resumen:

1. **GitHub:** se transfiere o sube este repositorio a tu cuenta (repositorio privado).
2. **Supabase:** crear el proyecto, aplicar las migraciones, crear el bucket `productos` y el primer usuario administrador (README → *Configurar un proyecto Supabase nuevo*).
3. **Datos:** se cargan tus datos actuales en la base nueva (sección 4).
4. **Vercel:** importar el repositorio, cargar las tres variables de entorno y desplegar (README → *Deploy en Vercel*).
5. **Mantenimiento automático:** si se queda en el plan gratuito de Supabase, activar la tarea que evita la pausa (README → *Evitar que Supabase pause el proyecto*).
6. **Usuarios:** el administrador crea a los cajeros y vendedores desde la pantalla *Usuarios*.
7. **Prueba completa** antes de la primera feria (sección 6).
8. **Corte:** desde ese momento se usa solo la dirección nueva; la anterior se da de baja.

## 4. Migración de tus datos

Hoy tus datos viven en el proyecto Supabase del desarrollador, junto a otros negocios de prueba. La migración copia **solo los datos de tu negocio** a tu base nueva:

- Se copian: categorías, productos, variantes, combos, descuentos, métodos de pago, pedidos con sus ítems y movimientos de stock.
- Se copian las fotos del bucket `productos`.
- **Las contraseñas no se pueden copiar.** Los usuarios se vuelven a crear en la base nueva; cada persona elige su contraseña de nuevo.

Recomendaciones:

- Hacerla **entre ferias**, nunca el día anterior a una.
- No cargar ventas en el sistema viejo después de empezar la migración: lo que se cargue ahí no pasa al nuevo.
- Al terminar, comparar en *Stock* algunos productos contra el sistema viejo y revisar que las fotos se vean.

## 5. Costos y límites de los planes gratuitos

Valores de referencia a diciembre de 2026; confírmalos en las páginas de precios de cada servicio antes de decidir.

**Supabase**
- El plan gratuito alcanza para el volumen actual (base de 500 MB y 1 GB de fotos; las fotos se comprimen al subirlas).
- **Atención:** los proyectos gratuitos **se pausan solos tras una semana sin actividad**. Como el sistema se usa por temporadas de ferias, eso puede pasar. Si está pausado, se reactiva desde el panel de Supabase (*Restore project*) y tarda unos minutos: no conviene descubrirlo el día de la feria.
- Dos formas de evitarlo:
  1. **Plan Pro** (unos US$ 25 por mes): nunca se pausa e incluye copias de seguridad diarias. Es la opción recomendada si el sistema es parte del negocio.
  2. **Tarea automática de mantenimiento** (gratis, ya incluida en el repositorio): un proceso de GitHub que consulta la base dos veces por día para que no se pause. Reduce el riesgo, pero no lo garantiza. Se activa cargando dos datos en GitHub (README → *Evitar que Supabase pause el proyecto*); si alguna vez falla, GitHub te avisa por email.
- Copias de seguridad: en el plan gratuito no hay copias automáticas descargables. Exporta tu stock a Excel desde *Stock* antes y después de cada feria como resguardo.

**Vercel**
- El plan gratuito (Hobby) está pensado para uso personal y no comercial; para un negocio corresponde el plan Pro (unos US$ 20 por mes). Revisa los términos vigentes de Vercel.

**Dominio propio:** opcional, se paga por año al registrador.

## 6. Checklist antes de la primera feria

- [ ] Entrar con un usuario de cada rol (administrador, cajero, vendedor).
- [ ] Hacer un pedido completo de prueba: cargarlo en un celular → cobrarlo en la PC → ver que el stock bajó.
- [ ] Cancelar ese cobro de prueba y ver que el stock vuelve.
- [ ] Revisar que los métodos de pago tengan el recargo o descuento correcto.
- [ ] Abrir la web en cada celular que se va a usar y agregarla a la pantalla de inicio.
- [ ] Exportar el stock a Excel como respaldo.
- [ ] Confirmar que el proyecto de Supabase está activo (no pausado).

## 7. Seguridad

- La clave `SUPABASE_SERVICE_ROLE_KEY` da acceso total a la base: solo va en Vercel y en el `.env.local` de quien desarrolle. Nunca se comparte por chat ni se sube al repositorio.
- Cuando alguien deja de trabajar contigo, desactiva o borra su usuario desde *Usuarios*.
- Si cambia quien te da soporte técnico, cambia las contraseñas de GitHub, Supabase y Vercel y regenera las claves de Supabase.

## 8. Mantenimiento y cambios futuros

- Cualquier desarrollador con experiencia en Next.js y Supabase puede continuar el proyecto. El `AGENTS.md` explica la arquitectura y las reglas para no romper nada; también sirve para trabajar con asistentes de IA.
- Las reglas clave: los cambios de base de datos van siempre en una migración nueva, los tests automáticos corren solo contra una base local, y antes de publicar se prueba el flujo cargar → cobrar → stock.

## 9. Soporte posterior a la entrega

| Tema | Acuerdo |
|------|---------|
| Período de soporte incluido | _A completar_ |
| Canal de contacto | _A completar_ |
| Qué incluye | _A completar (por ejemplo: errores del sistema entregado)_ |
| Qué no incluye | _A completar (por ejemplo: funciones nuevas, que se presupuestan aparte)_ |

## 10. Conformidad de entrega

| | |
|--|--|
| Fecha de entrega | |
| Dirección web en producción | |
| Recibí el código, la documentación y el acceso a mis cuentas | Firma: |
