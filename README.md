# Experiencias UY | Backend API REST

![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![Azure](https://img.shields.io/badge/Azure-Container_Apps-0078D4)

API REST para la gestión y reserva de experiencias turísticas,
culturales, gastronómicas y recreativas en Uruguay.

Proyecto iniciado en la asignatura Desarrollo Full Stack de
Universidad ORT Uruguay y evolucionado para su publicación en Azure,
incorporando mejoras de seguridad, concurrencia, pruebas automatizadas
y despliegue mediante contenedores.

## Demo en vivo

| Recurso | Enlace |
|---|---|
| Aplicación web | [Experiencias UY](https://experiencias-web.calmglacier-a63c956c.chilecentral.azurecontainerapps.io/) |
| Estado de la API | [Health check](https://experiencias-api.calmglacier-a63c956c.chilecentral.azurecontainerapps.io/health) |
| Frontend | [Repositorio GitHub](https://github.com/MartinRial/experiencias-frontend) |

El primer acceso después de un período de inactividad puede demorar
algunos segundos debido al escalado automático de Azure Container Apps.

## Funcionalidades

- Registro y autenticación mediante JWT.
- Autorización y permisos según el rol del usuario.
- Gestión de experiencias, categorías y reservas.
- Control de disponibilidad y capacidad.
- Reservas transaccionales y cancelaciones.
- Planes Plus y Premium para creadores.
- Gestión de imágenes mediante Cloudinary.
- Validación de solicitudes y manejo centralizado de errores.

## Arquitectura

El backend utiliza una arquitectura por capas con separación de
responsabilidades entre rutas, controladores, servicios,
repositorios y modelos de persistencia.

```mermaid
flowchart TD
    A[Frontend React] --> B[API REST Express]
    B --> C[Middlewares y validaciones]
    C --> D[Controladores]
    D --> E[Servicios]
    D --> F[Repositorios]
    E --> F
    F --> G[(MongoDB Atlas)]
    E --> H[Cloudinary]
```

## Stack tecnológico

| Categoría | Tecnología |
|---|---|
| Lenguaje | JavaScript ES Modules |
| Runtime | Node.js 24 LTS |
| Framework | Express 5 |
| Base de datos | MongoDB Atlas |
| ODM | Mongoose 9 |
| Autenticación | JWT |
| Hash de contraseñas | bcrypt |
| Validaciones | Joi |
| Caché opcional | Redis |
| Imágenes | Cloudinary y Sharp |
| Testing | Node.js Test Runner |
| Integración continua | GitHub Actions |
| Contenedores | Docker |
| Infraestructura | Azure Container Apps |

## Modelos de dominio

| Modelo | Responsabilidad |
|---|---|
| User | Identidad, credenciales, rol y plan |
| Experience | Información, precio, capacidad, ubicación y fecha |
| Booking | Participantes, estado y precio total de una reserva |
| Category | Clasificación de experiencias |

## Decisiones técnicas

### Integridad y concurrencia de reservas

Uno de los principales desafíos técnicos del proyecto es evitar
sobreventas cuando varios usuarios intentan reservar simultáneamente.

La solución implementa:

- Transacciones de MongoDB.
- Coordinación de escrituras sobre la misma experiencia.
- Reintentos ante conflictos transitorios.
- Verificación de capacidad antes de confirmar una reserva.
- Índice único compuesto por usuario y experiencia.
- Reactivación controlada de reservas canceladas.
- Rollback ante errores durante una operación.

La disponibilidad se calcula a partir de los participantes de
las reservas confirmadas.

### Seguridad

- JWT con expiración de una hora.
- Contraseñas almacenadas mediante bcrypt.
- Verificación de propiedad de experiencias e imágenes.
- Validación de datos mediante Joi.
- Sanitización de entradas.
- Rate limiting general y específico para autenticación.
- Configuración de CORS mediante variables de entorno.
- Validación de formatos, dimensiones y tamaño de imágenes.
- Manejo centralizado de errores sin exponer detalles internos.

### Planes de creadores

| Plan | Límite |
|---|---|
| Plus | 10 experiencias |
| Premium | Experiencias ilimitadas |

El límite se verifica utilizando el plan persistido en MongoDB.

## Endpoints principales

Las rutas privadas requieren un JWT mediante el encabezado
`Authorization: Bearer <token>`.

| Método | Endpoint | Funcionalidad |
|---|---|---|
| GET | `/health` | Estado de la API y conexión a MongoDB |
| POST | `/api/v1/signup` | Registro |
| POST | `/api/v1/login` | Inicio de sesión |
| GET | `/api/v1/categories` | Listar categorías |
| GET | `/api/v1/experiences` | Catálogo de experiencias |
| GET | `/api/v1/experiences/:id` | Detalle de experiencia |
| GET | `/api/v1/experiences/user/:userId` | Experiencias por creador |
| POST | `/api/v1/experiences` | Crear experiencia |
| PUT | `/api/v1/experiences/:id` | Actualizar experiencia |
| DELETE | `/api/v1/experiences/:id` | Eliminar experiencia |
| POST | `/api/v1/bookings` | Crear reserva |
| GET | `/api/v1/bookings/my-bookings` | Consultar reservas propias |
| PATCH | `/api/v1/bookings/:id/cancel` | Cancelar reserva |
| GET | `/api/v1/bookings/experience/:experienceId` | Consultar reservas de una experiencia propia |
| PATCH | `/api/v1/users/update-plan` | Cambiar plan |
| POST | `/api/v1/images` | Subir imagen |
| DELETE | `/api/v1/images/:id` | Eliminar imagen |

## Estructura del proyecto

```text
experiencias-uy/
├── api/
├── src/
│   ├── app.mjs
│   ├── config/
│   ├── constants/
│   ├── controllers/v1/
│   ├── error/
│   ├── middleware/
│   ├── model/
│   ├── repositories/
│   ├── routes/v1/
│   ├── services/
│   └── validations/
├── scripts/
├── test/
├── integration/
├── .github/workflows/
├── .env.example
└── package.json
```

## Instalación local

### Requisitos

- Node.js 24 LTS, desde la versión 24.2.
- npm 11.
- MongoDB con soporte de transacciones.
- Configuración de Cloudinary.

```bash
git clone https://github.com/MartinRial/experiencias-uy.git
cd experiencias-uy
npm ci
```

Crear un archivo `.env` a partir de `.env.example` y completar
las variables correspondientes.

```bash
npm run dev
```

La API estará disponible en:

http://localhost:3100

## Variables de entorno

La plantilla `.env.example` documenta la configuración necesaria.

| Variable | Función |
|---|---|
| NODE_ENV | Entorno de ejecución |
| PORT | Puerto HTTP |
| JWT_SECRET | Firma de tokens |
| CORS_ORIGINS | Orígenes autorizados |
| TRUST_PROXY_HOPS | Configuración de proxies de confianza |
| MONGO_DB_IN_USE | Modo de conexión a MongoDB |
| MONGO_ATLAS_USER | Usuario de Atlas |
| MONGO_ATLAS_PASSWORD | Contraseña de Atlas |
| MONGO_ATLAS_CLUSTER | Clúster de Atlas |
| MONGO_ATLAS_DB | Base de datos |
| CLOUD_NAME | Cuenta Cloudinary |
| CLOUD_API_KEY | Clave de Cloudinary |
| CLOUD_API_SECRET | Secreto de Cloudinary |
| REDIS_URL | Caché opcional |

Las credenciales deben configurarse fuera del repositorio.

## Pruebas automatizadas

```bash
npm test
```

Las pruebas verifican autenticación, permisos, validaciones,
disponibilidad, reservas, imágenes y configuración de producción.

Las pruebas de integración utilizan un replica set temporal de MongoDB
para comprobar transacciones, concurrencia y rollbacks.

[Guía de pruebas de integración](integration/README.md)

## Catálogo de demostración

La aplicación incluye un catálogo de datos ficticios reproducible,
con experiencias, usuarios y reservas de demostración.

[Guía de datos y créditos fotográficos](scripts/DEMO.md)

## Despliegue en Azure

| Componente | Infraestructura |
|---|---|
| Backend | Node.js y Express en Docker |
| Frontend | React y Nginx en Docker |
| Hosting | Azure Container Apps |
| Registro de imágenes | Docker Hub |
| Persistencia | MongoDB Atlas |
| Imágenes | Cloudinary |
| Región | Chile Central |

El despliegue utiliza el perfil Consumption con escalado de cero
a una réplica por aplicación y alertas de consumo.

El arranque de producción se realiza mediante:

```bash
npm start
```

El endpoint `/health` permite verificar la conexión a MongoDB.

## Integración continua

GitHub Actions ejecuta:

- Instalación reproducible de dependencias.
- Auditoría de dependencias.
- Pruebas automatizadas.
- Pruebas de integración con MongoDB temporal.

El despliegue actual utiliza imágenes Docker y Azure CLI.
Los workflows de publicación anteriores están pendientes de
migración a Azure Container Apps.

## Limitaciones conocidas

- El rate limiting y la coordinación de imágenes operan por proceso.
- El límite del plan Plus no constituye una cuota transaccional.
- La aplicación se encuentra configurada como una demostración
  de portfolio con recursos cloud limitados.

## Autor

**Marcio Huertas Rial**

Analista en Tecnologías de la Información  
Universidad ORT Uruguay

[GitHub](https://github.com/MartinRial)
