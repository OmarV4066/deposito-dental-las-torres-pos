# Registro de cambios

Este proyecto utiliza versionado semántico.

## [0.1.0] - 2026-07-29

### Añadido

- Autenticación local, sesiones, roles `ADMIN` y `SELLER`.
- Dashboard administrativo con métricas reales.
- CRUD de productos y usuarios.
- Punto de venta con carrito, pago, cambio y ticket de confirmación.
- Histórico paginado y exportación CSV.
- Inventario y cotizaciones en PDF con logotipo institucional.
- Recorte y persistencia de avatares.
- Catálogo inicial estandarizado de 492 productos.
- Docker multi-stage con volúmenes de base y uploads.
- Manuales de usuario y técnico en DOCX y PDF.
- Suite reproducible de liberación 360.

### Corregido

- Folios reforzados con entropía y reintentos ante colisión.
- Idempotencia de venta mediante `requestId`.
- Limpieza automática del POS después de confirmar.
- Protección transaccional contra sobreventa y stock negativo.
- Persistencia de avatares después de reiniciar Docker.
- Mensajes de login útiles y sin tecnicismos internos.
- Búsqueda incremental por nombre, SKU y código de barras.

### Validado

- 57 comprobaciones funcionales.
- 1,000 ventas y 50 reintentos concurrentes.
- 20 intentos simultáneos sobre 10 unidades.
- 18,000 ventas durante 15 años simulados.
- Build Docker y persistencia tras reinicios.
- Cero vulnerabilidades conocidas en dependencias productivas al liberar.
