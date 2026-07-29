<p align="center">
  <img src="public/logo-las-torres.png" alt="Depósito Dental Las Torres" width="360">
</p>

# Depósito Dental Las Torres POS

Sistema local de punto de venta, inventario y administración para Depósito Dental Las Torres. Está construido con Next.js 16, React 19, TypeScript, Tailwind CSS, Prisma y SQLite. No requiere servicios externos obligatorios para operar.

## Repositorios oficiales

- [GitHub](https://github.com/OmarV4066/deposito-dental-las-torres-pos): repositorio público principal.
- [Gitea](http://192.168.0.131:3001/OmarValdez/deposito-dental-las-torres-pos): espejo público en la instancia local de Gitea.

## Funcionalidades

- Autenticación local con sesiones revocables y contraseñas derivadas con `scrypt`.
- Roles `ADMIN` y `SELLER` protegidos tanto en interfaz como en API.
- Punto de venta con búsqueda incremental, carrito, pago, cambio y limpieza automática.
- Folios únicos, solicitudes idempotentes y descuento transaccional de inventario.
- Inventario con categorías, SKU, código de barras, existencias, mínimos y PDF.
- Histórico paginado con filtros por folio, fecha y vendedor, además de exportación CSV.
- Cotizaciones PDF con identidad del negocio.
- Dashboard calculado desde ventas e inventario reales.
- Usuarios, perfiles, recorte de fotografía y almacenamiento persistente de avatares.
- Docker con base SQLite y uploads en volúmenes separados.

## Inicio rápido con Docker

### Requisitos

- Docker Desktop o Docker Engine con Compose.
- 2 GB de memoria libre y espacio permanente para los volúmenes.

### Instalación

```bash
git clone https://github.com/OmarV4066/deposito-dental-las-torres-pos.git
cd deposito-dental-las-torres-pos
cp .env.example .env
```

Antes del primer arranque, cambie `ADMIN_PASSWORD` en `.env`. Después:

```bash
docker compose up -d --build
```

Abra [http://localhost:3000](http://localhost:3000). El correo inicial predeterminado es `admin@lastorres.local`; la contraseña corresponde al valor configurado en `.env`.

Docker crea automáticamente:

- La estructura de SQLite.
- El administrador inicial, sólo cuando aún no existe.
- El catálogo inicial de 492 productos, sólo cuando el inventario está vacío.

## Ejecución con Node.js

Requiere Node.js 22.

```bash
npm ci
npm run setup:local
npm run dev
```

Para ejecución productiva:

```bash
npm run build
npm run start
```

## Persistencia

El despliegue Docker utiliza volúmenes con nombre:

| Volumen | Contenido |
| --- | --- |
| `sistemaventasdepositodental_deposito_dental_data` | Base SQLite |
| `sistemaventasdepositodental_deposito_dental_uploads` | Fotografías de usuarios |

`docker compose down` conserva los datos. **No utilice `docker compose down -v` en producción**, porque elimina ambos volúmenes.

## Calidad y pruebas

```bash
npm run lint
npm run build
npm audit --omit=dev
npm run test:release:360
```

La suite 360 crea bases temporales aisladas, inicia tres servidores locales y valida:

- 57 comprobaciones funcionales.
- 1,000 ventas y 50 reintentos idempotentes.
- 20 ventas simultáneas sobre 10 unidades sin stock negativo.
- 18,000 ventas distribuidas durante 15 años.
- Paginación, filtros, CSV, dashboard e integridad histórica.

La suite nunca utiliza `dev.db` ni los volúmenes Docker de producción. Consulte [docs/TESTING.md](docs/TESTING.md).

## Arquitectura

```text
app/                 App Router, páginas y Route Handlers
components/          Componentes de autenticación, layout y UI
lib/                 Dominio, sesiones, permisos, Prisma, PDF y validaciones
prisma/              Schema, migración, seed y catálogo inicial
public/              Identidad visual y directorio runtime de uploads
scripts/             Setup y suites de liberación
docs/                Manuales de usuario, técnico y guías operativas
```

La explicación completa está en [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documentación

- [Manual de usuario en PDF](docs/Manual_de_Usuario_Deposito_Dental_Las_Torres.pdf)
- [Manual de usuario en DOCX](docs/Manual_de_Usuario_Deposito_Dental_Las_Torres.docx)
- [Manual técnico en PDF](docs/Manual_Tecnico_Deposito_Dental_Las_Torres.pdf)
- [Manual técnico en DOCX](docs/Manual_Tecnico_Deposito_Dental_Las_Torres.docx)
- [Despliegue y respaldos](DOCKER.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Pruebas](docs/TESTING.md)
- [Seguridad](SECURITY.md)
- [Contribución](CONTRIBUTING.md)
- [Cambios](CHANGELOG.md)

## Estrategia de ramas

- `main`: versión estable y desplegable.
- `develop`: integración del siguiente conjunto de cambios.
- `feature/*`: funcionalidades creadas desde `develop`.
- `hotfix/*`: correcciones urgentes creadas desde `main`.

Las versiones liberadas se identifican con etiquetas Git.

## Licencia e identidad

El código se distribuye bajo licencia MIT. El nombre, logotipo, manuales institucionales y catálogo de Depósito Dental Las Torres conservan sus derechos y no forman parte de la licencia de marca. Consulte [NOTICE.md](NOTICE.md).
