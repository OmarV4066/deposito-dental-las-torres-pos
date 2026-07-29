# Pruebas

## Verificaciones rápidas

```bash
npm ci
npm run lint
npm run build
npm audit --omit=dev
```

## Suite de liberación 360

```bash
npm run test:release:360
```

El comando compila la aplicación y crea tres directorios temporales independientes. Cada suite recibe su propia base, seed, puerto y proceso de servidor. Los directorios se eliminan al finalizar, incluso si ocurre un error.

### Suite funcional

- Login válido, inválido, incompleto e inactivo.
- Protección de rutas y roles.
- Alta, búsqueda parcial, lectura, edición y baja protegida de productos.
- Alta, edición, avatar y desactivación de usuarios.
- Venta, pago, cambio, folio, stock y snapshot histórico.
- Histórico, dashboard, inventario PDF, cotización PDF y CSV.

Resultado de referencia: 57 comprobaciones.

### Suite de estrés

- 1,000 ventas en lotes concurrentes.
- 50 reintentos del mismo `requestId`.
- Validación de folios únicos y stock exacto.
- 20 intentos concurrentes sobre 10 unidades.

Resultado esperado: una venta para el `requestId` repetido, 10 ventas aceptadas, 10 bloqueadas y stock final cero.

### Suite histórica

- 15 años.
- 100 ventas mensuales.
- 18,000 ventas y 36,000 partidas.
- 360 páginas de histórico.
- Filtros mensual, por rango, vendedor y folio.
- CSV completo y filtrado.
- Dashboard sobre el conjunto completo.

## Reglas

- Nunca ejecute pruebas contra una base del cliente.
- No apunte `DATABASE_URL` a un volumen productivo.
- Antes de liberar, valide también el contenedor con `docker compose build`.
- Registre fecha, commit, sistema operativo y resultado de cada liberación.
