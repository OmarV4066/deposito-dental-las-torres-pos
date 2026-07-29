# Contribución

## Ramas

- `main` contiene únicamente versiones estables.
- `develop` integra el trabajo de la siguiente versión.
- `feature/<descripcion>` parte de `develop`.
- `hotfix/<descripcion>` parte de `main`.

No se realizan cambios directos en `main` después de la publicación inicial.

## Preparación

```bash
npm ci
npm run setup:local
npm run dev
```

## Antes de solicitar integración

```bash
npm run lint
npm run build
npm audit --omit=dev
```

Los cambios en ventas, stock, sesiones, exportaciones o persistencia deben ejecutar además:

```bash
npm run test:release:360
```

## Criterios

- Mantenga las reglas sensibles en servidor, no únicamente en la interfaz.
- Use Zod para entradas externas.
- Preserve snapshots históricos de las ventas.
- No introduzca servicios externos obligatorios.
- No incluya bases, `.env`, fotografías o respaldos.
- Actualice README, manual técnico o changelog cuando cambie la operación.

## Commits y solicitudes

Use mensajes breves en modo imperativo. La solicitud debe explicar:

- Qué cambió.
- Por qué cambió.
- Riesgo y compatibilidad.
- Pruebas ejecutadas.
- Impacto de datos o migraciones.
