# Arquitectura

## Objetivo

La aplicación está diseñada para una tienda local con uno o pocos usuarios concurrentes, operación diaria y conservación histórica durante varios años. SQLite es apropiado para este escenario; una operación multisucursal o pública requiere revisar el motor de datos, HTTPS y la estrategia de identidad.

## Capas

```mermaid
flowchart LR
    U["Navegador"] --> P["Proxy y protección de rutas"]
    P --> A["Next.js App Router"]
    A --> V["Zod y reglas de negocio"]
    V --> R["Prisma"]
    R --> S[("SQLite persistente")]
    A --> F["PDF y CSV"]
    A --> I["Uploads persistentes"]
```

| Capa | Ubicación | Responsabilidad |
| --- | --- | --- |
| Presentación | `app/`, `components/` | Navegación, formularios, POS y dashboard |
| Aplicación | `app/api/` | Casos de uso, autorización y contratos HTTP |
| Dominio | `lib/` | Sesiones, permisos, validaciones, búsqueda y PDF |
| Persistencia | `prisma/`, `lib/prisma.ts` | Modelo, consultas, migración y seed |
| Ejecución | `Dockerfile`, `docker-compose.yml` | Build reproducible, arranque y volúmenes |

## Autenticación y autorización

1. El login valida el identificador y deriva la contraseña con `scrypt`.
2. Se genera un token aleatorio; sólo su hash se conserva en SQLite.
3. La cookie es `HttpOnly`, `SameSite=Lax` y expira después de 12 horas.
4. El proxy protege navegación privada.
5. Cada endpoint sensible vuelve a comprobar sesión, actividad y rol.

Ocultar elementos de interfaz no es el control de seguridad principal; las APIs aplican autorización independientemente.

## Venta atómica

La venta recibe un `requestId` UUID. Dentro de una transacción:

1. Agrupa partidas repetidas.
2. Reutiliza una venta previa cuando el mismo usuario reintenta el mismo `requestId`.
3. Valida productos activos, precio, cantidad y pago.
4. Crea el folio con entropía aleatoria y reintento de colisión.
5. Guarda `SaleItem` con nombre y precio históricos.
6. Descuenta stock mediante una actualización condicionada a disponibilidad.
7. Confirma venta, solicitud idempotente y stock conjuntamente.

Si falla cualquier paso, no queda una venta parcial ni un descuento parcial.

## Persistencia histórica

- `SaleItem.productName`, `unitPrice` y `subtotal` son snapshots.
- Los productos vendidos se desactivan cuando no es correcto eliminarlos.
- Los usuarios con ventas se desactivan para conservar la relación histórica.
- `Sale.folio` y `SaleRequest.requestKey` son únicos.
- Los índices de fecha, vendedor, estado, stock y categoría sostienen consultas operativas.

## Límites conocidos

- Los importes usan `Float` y se redondean a dos decimales en la lógica operativa.
- SQLite está orientado a despliegue local, no a múltiples servidores escribiendo simultáneamente.
- La disponibilidad depende del disco y del equipo anfitrión; se requieren respaldos externos.
