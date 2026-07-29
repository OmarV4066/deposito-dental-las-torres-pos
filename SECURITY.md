# Seguridad

## Alcance

Esta aplicación está diseñada para uso local o en una red privada controlada. No debe exponerse directamente a Internet sin HTTPS, proxy seguro, endurecimiento del host y revisión adicional de autenticación.

## Configuración obligatoria

1. Cambie `ADMIN_PASSWORD` antes del primer arranque.
2. No publique `.env`, bases SQLite, respaldos ni fotografías.
3. Use una cuenta individual por persona.
4. Desactive inmediatamente cuentas que ya no deban ingresar.
5. Configure `SESSION_COOKIE_SECURE=true` cuando exista HTTPS.
6. Mantenga sistema operativo, Docker y dependencias con actualizaciones evaluadas.

## Datos sensibles

- Las contraseñas no se almacenan en texto plano.
- Las cookies de sesión son `HttpOnly`.
- Las APIs no devuelven `passwordHash`.
- Los uploads se limitan por tipo y tamaño.
- Los errores visibles no exponen detalles de Prisma o SQLite.

## Reporte responsable

No publique vulnerabilidades ni datos reales en issues públicos. Informe de forma privada al responsable del repositorio con:

- Versión o commit.
- Pasos mínimos para reproducir.
- Impacto observado.
- Evidencia sin credenciales ni datos personales.

## Respuesta

Una corrección de seguridad se desarrolla en `hotfix/*`, se valida con la suite pertinente y se integra en `main`. Las credenciales potencialmente expuestas deben revocarse aunque el código ya haya sido corregido.
