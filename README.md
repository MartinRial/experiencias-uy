 Experiencias UY — API REST

> API REST para la gestión de experiencias turísticas en Uruguay. Permite a creadores publicar experiencias y a usuarios descubrirlas y reservarlas.

---

##  Tabla de Contenidos

- [Descripción](#descripción)
- [Stack Tecnológico](#stack-tecnológico)
- [Arquitectura](#arquitectura)
- [Modelos de Datos](#modelos-de-datos)
- [Endpoints de la API](#endpoints-de-la-api)
- [Autenticación y Roles](#autenticación-y-roles)
- [Sistema de Planes](#sistema-de-planes)
- [Seguridad](#seguridad)
- [Variables de Entorno](#variables-de-entorno)
- [Instalación y Ejecución Local](#instalación-y-ejecución-local)
- [Azure App Service](#azure-app-service)
- [Estructura del Proyecto](#estructura-del-proyecto)

---

## Descripción

**Experiencias UY** es una plataforma que conecta creadores de experiencias turísticas con viajeros en Uruguay. La API provee:

- Registro y autenticación de usuarios con JWT
- Gestión de experiencias (CRUD) con carga de imágenes vía Cloudinary
- Sistema de reservas con control de capacidad y precios
- Disponibilidad calculada sobre reservas confirmadas
- Control de roles (`user` / `creator`) y planes (`plus` / `premium`)
- Rate limiting y sanitización XSS en todas las rutas

---

## Stack Tecnológico

| Tecnología | Versión | Rol |
|---|---|---|
| **Node.js** | 24 LTS (≥ 24.2) | Runtime |
| **Express** | ^5.1.0 | Framework HTTP |
| **MongoDB / Mongoose** | ^9.13.5 | Base de datos principal |
| **Redis** | ^5.8.2 | Caché opcional |
| **Cloudinary** | ^2.8.0 | Almacenamiento de imágenes |
| **JSON Web Token** | ^9.0.2 | Autenticación stateless |
| **bcrypt** | ^6.0.0 | Hash de contraseñas |
| **Joi** | ^18.0.1 | Validación de datos de entrada |
| **express-rate-limit** | ^8.1.0 | Rate limiting |
| **xss** | ^1.0.15 | Sanitización contra XSS |
| **dotenv** | ^17.2.3 | Gestión de variables de entorno |
| **cors** | ^2.8.5 | Política de recursos cruzados |
| **Azure App Service** | Linux x64 | Alojamiento de la API |

---

## Arquitectura

La API sigue una arquitectura en capas:

```
Request
   │
   ▼
Middlewares (Rate Limit → XSS Sanitizer → Auth → Rol → Validación)
   │
   ▼
Router  (routes/v1/)
   │
   ▼
Controller  (controllers/v1/)
   │
   ▼
Repository  (repositories/ → mongo-repository/)
   │
   ▼
Model / Schema  (model/schemas/)
   │
   ▼
MongoDB Atlas / Local
```

El catálogo y el detalle leen la capacidad y la ocupación en una misma instantánea de MongoDB. Redis es opcional.

---

## Modelos de Datos

### User

| Campo | Tipo | Descripción |
|---|---|---|
| `name` | String | Nombre del usuario |
| `email` | String | Email único, en minúsculas |
| `password` | String | Hash bcrypt |
| `role` | `user` \| `creator` | Rol en la plataforma |
| `plan` | `plus` \| `premium` | Plan del creador |
| `createdAt` | Date | Auto-generado |
| `updatedAt` | Date | Auto-generado |

### Experience

| Campo | Tipo | Descripción |
|---|---|---|
| `title` | String | Título de la experiencia |
| `description` | String | Descripción detallada |
| `location` | String | Ubicación textual |
| `geo.lat` | String | Latitud (opcional) |
| `geo.lng` | String | Longitud (opcional) |
| `date` | Date | Fecha de la experiencia |
| `price` | Number | Precio por participante |
| `capacity` | Number | Capacidad máxima |
| `creator` | ObjectId (ref: User) | Creador de la experiencia |
| `images` | [String] | URLs de imágenes en Cloudinary |
| `category` | ObjectId (ref: Category) | Categoría asociada |

### Booking

| Campo | Tipo | Descripción |
|---|---|---|
| `user` | ObjectId (ref: User) | Usuario que reserva |
| `experience` | ObjectId (ref: Experience) | Experiencia reservada |
| `numberOfParticipants` | Number | Cantidad de participantes (≥ 1) |
| `totalPrice` | Number | Precio total calculado |
| `status` | `confirmed` \| `cancelled` | Estado de la reserva |
| `notes` | String | Notas adicionales (máx. 500 chars) |

> Índice único compuesto `{ user, experience }` — un usuario no puede tener dos reservas para la misma experiencia.

### Category

| Campo | Tipo | Descripción |
|---|---|---|
| `name` | String | Nombre único de la categoría |
| `description` | String | Descripción (máx. 200 chars) |
| `icon` | String | Emoji o ícono (máx. 10 chars) |

---

## Endpoints de la API

###  Públicos — Autenticación

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/v1/signup` | Registro de usuario |
| `POST` | `/api/v1/login` | Login, devuelve JWT |

**Rate limit en login/signup:** 5 intentos por IP cada 15 minutos.

#### Body — Signup
```json
{
  "name": "Juan Pérez",
  "email": "juan@email.com",
  "password": "<clave de prueba>",
  "role": "creator"
}
```

#### Respuesta — Login / Signup
```json
{
  "success": true,
  "token": "<JWT>",
  "user": {
    "id": "...",
    "name": "Juan Pérez",
    "email": "juan@email.com",
    "role": "creator",
    "plan": "plus"
  }
}
```

---

### Categorías (público, sin auth)

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/api/v1/categories` | Listar todas las categorías |
| `GET` | `/api/v1/categories/:id` | Obtener categoría por ID |

---

### Experiencias (requiere JWT)

| Método | Endpoint | Rol requerido | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/experiences` | Autenticado | Listar todas las experiencias |
| `GET` | `/api/v1/experiences/:id` | Autenticado | Obtener experiencia por ID |
| `GET` | `/api/v1/experiences/user/:userId` | Autenticado | Experiencias de un usuario |
| `POST` | `/api/v1/experiences` | `creator` | Crear experiencia |
| `PUT` | `/api/v1/experiences/:id` | `creator` | Actualizar experiencia |
| `DELETE` | `/api/v1/experiences/:id` | `creator` | Eliminar experiencia |

La respuesta mantiene `capacity` e incluye `availableSpots`, `isAvailable`, `isExpired` y, en las consultas, `hasConfirmedBooking` para el titular del JWT. Las transacciones vuelven a verificar el cupo antes de confirmar.

#### Body — Crear Experiencia
```json
{
  "title": "Trekking en el Peñón",
  "description": "Caminata guiada de 4 horas por senderos naturales.",
  "location": "Minas, Lavalleja",
  "geo": { "lat": "-34.3765", "lng": "-55.2343" },
  "date": "2026-05-15T09:00:00.000Z",
  "price": 800,
  "capacity": 15,
  "category": "<categoryId>",
  "images": ["https://res.cloudinary.com/..."]
}
```

---

###  Reservas (requiere JWT)

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/v1/bookings` | Crear reserva |
| `GET` | `/api/v1/bookings/my-bookings` | Mis reservas |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Cancelar reserva |
| `GET` | `/api/v1/bookings/experience/:experienceId` | Reservas de una experiencia (solo creador) |

#### Body — Crear Reserva
```json
{
  "experienceId": "<experienceId>",
  "numberOfParticipants": 2,
  "notes": "Somos vegetarianos"
}
```

**Validaciones automáticas:**
- No puedes reservar tu propia experiencia
- No se permiten reservas duplicadas
- Verifica disponibilidad de capacidad
- Bloquea reservas de experiencias pasadas

Las operaciones transaccionales de reservas requieren MongoDB con soporte de transacciones. Consultá la [guía de pruebas de reservas](integration/README.md) para reproducir las pruebas de concurrencia y rollback con un replica set local.

---

###  Usuarios (requiere JWT + rol `creator`)

| Método | Endpoint | Descripción |
|---|---|---|
| `PATCH` | `/api/v1/users/update-plan` | Actualizar plan del creador |

#### Body — Actualizar Plan
```json
{
  "plan": "premium"
}
```

---

###  Imágenes

Ambas rutas requieren un JWT de creador. Usá el `public_id` codificado como segmento de la ruta. Se admiten JPEG, PNG, WebP y GIF de hasta 8 MiB por imagen, con límites adicionales de dimensiones y animación.

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/v1/images` | Subir imagen (base64) |
| `DELETE` | `/api/v1/images/:id` | Eliminar imagen por public_id |

#### Body — Subir Imagen
```json
{
  "file": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
}
```

> El límite de body para imágenes Base64 es de **12 MB**.

---

## Autenticación y Roles

Todas las rutas protegidas requieren el header:

```
Authorization: Bearer <token>
```

### Roles

| Rol | Descripción |
|---|---|
| `user` | Puede consultar experiencias y hacer reservas |
| `creator` | Puede todo lo anterior + crear, editar y eliminar experiencias |

El token JWT expira en **1 hora** e incluye: `id`, `email`, `role`, `plan`.

---

## Sistema de Planes

Aplica únicamente a usuarios con rol `creator`:

| Plan | Límite de Experiencias |
|---|---|
| `plus` | Máximo **10** experiencias creadas |
| `premium` | **Ilimitadas** |

El middleware `checkExperienceLimit` consulta el plan persistido antes de crear una experiencia. El cambio de plan devuelve el perfil y un JWT nuevo, válido durante una hora.

---

## Seguridad

| Capa | Implementación |
|---|---|
| **Autenticación** | JWT con firma `HS256`, expiración 1h |
| **Contraseñas** | Hash con `bcrypt` (10 salt rounds) |
| **Rate Limiting global** | 100 req / 15 min por IP |
| **Rate Limiting en auth** | 5 intentos / 15 min por IP |
| **Sanitización XSS** | Middleware con librería `xss` para el cuerpo de la solicitud, excepto contraseñas |
| **Validación de entrada** | Esquemas Joi en todas las rutas |
| **Roles y permisos** | Middleware `requireCreator` / `requireUser` |
| **Trust proxy** | Deshabilitado de forma predeterminada. Configurable con `TRUST_PROXY_HOPS` |

---

## Variables de Entorno

La plantilla [`.env.example`](.env.example) contiene los nombres y valores locales de referencia. Guardá las credenciales fuera del repositorio.

- `NODE_ENV=production` activa la validación de orígenes HTTPS y de la longitud de la clave JWT. Configurá `JWT_SECRET` con un secreto aleatorio de al menos 32 bytes. Al rotarlo se invalidan las sesiones anteriores.
- `MONGO_DB_IN_USE=LOCAL` requiere `MONGO_LOCAL_URL` (host), `MONGO_LOCAL_PORT` y `MONGO_LOCAL_DB` para un replica set local de un nodo. En Azure usá `ATLAS` con `MONGO_ATLAS_CLUSTER` (host sin protocolo), `MONGO_ATLAS_DB`, `MONGO_ATLAS_USER` y `MONGO_ATLAS_PASSWORD`. Introducí usuario y contraseña sin codificación URL.
- `CLOUD_NAME`, `CLOUD_API_KEY` y `CLOUD_API_SECRET` son obligatorias. `REDIS_URL` es opcional. Para una instancia remota usá TLS (`rediss://`). La API puede operar sin Redis.
- `CORS_ORIGINS` admite orígenes separados por comas, sin rutas ni comodines. En desarrollo el valor predeterminado admite localhost en los puertos 5173 y 3000.

## Instalación y Ejecución Local

Usá Node.js 24 LTS desde 24.2 y npm 11. En una copia nueva, creá `.env` a partir de la plantilla sin sobrescribir tu configuración local y completá las variables.

```sh
npm ci
npm test
npm run dev
```

El comando de desarrollo carga `.env` y activa la recarga. La API queda en `http://localhost:3100/api/v1` salvo que se configure otro puerto. Las pruebas aisladas usan datos ficticios. Para ejecutar `npm run test:integration` seguí la [guía del replica set temporal](integration/README.md). Las pruebas no requieren servicios de producción.

## Catálogo de demostración

La [guía del catálogo](scripts/DEMO.md) explica cómo preparar las seis cuentas, ejecutar `npm run seed:demo` con autorización explícita y verificar la carga en MongoDB temporal. El destino permitido es exclusivamente `experienciasuy_demo`. El arranque de la API nunca ejecuta este comando.

## Azure App Service

1. Elegí Linux x64 y Node.js 24 LTS. Instalá las dependencias con `npm ci --omit=dev` en Linux. Las dependencias nativas como Sharp y bcrypt requieren binarios para la plataforma de destino. Excluí `node_modules` local del paquete de publicación.
2. Configurá las variables anteriores en App Service y habilitá HTTPS. Autorizá el acceso a Atlas desde las direcciones de salida del servicio. El arranque valida que MongoDB admita transacciones.
3. Configurá `CORS_ORIGINS` con el origen HTTPS exacto de Static Web Apps. La API gestiona CORS en Express. Evitá duplicar las reglas en la plataforma.
4. Verificá la cadena de proxies y cómo se sobrescribe `X-Forwarded-For`. Usá `TRUST_PROXY_HOPS=1` solo si hay un salto de confianza para todas las rutas. El valor local es 0.
5. Usá `npm start`. Lee las variables del proceso y escucha en el `PORT` inyectado por App Service. Configurá Health Check en `/health`. Devuelve 200 con MongoDB conectado o 503 si pierde la conexión. Si la configuración o MongoDB fallan durante el arranque, el proceso termina antes de abrir el puerto.
6. Verificá la salud, el inicio de sesión y las solicitudes desde el frontend antes de habilitar tráfico. No se ejecutan migraciones ni carga de categorías durante el arranque.

La limitación por IP y la coordinación de escrituras de imágenes operan por proceso. Para el primer despliegue usá una instancia. Las reservas se coordinan mediante MongoDB. El límite de experiencias Plus se comprueba antes de crear y no es una cuota atómica entre solicitudes simultáneas.

Referencias de [Node.js en App Service](https://learn.microsoft.com/azure/app-service/configure-language-nodejs), [Health Check](https://learn.microsoft.com/azure/app-service/monitor-instances-health-check) y [proxies en Express](https://expressjs.com/en/guide/behind-proxies.html).

### Publicación de la demo con GitHub Actions

El [workflow de la API](.github/workflows/azure-api.yml) verifica los pushes a `feature/production-ready` en el repositorio público. Usa Node 24 en un runner estándar de Linux, `npm ci`, auditoría, pruebas unitarias y MongoDB temporal para las pruebas de integración. El paquete incluye solo el servidor y sus dependencias. No incluye datos de prueba ni archivos de entorno. La rama tiene desactivadas las publicaciones automáticas de Vercel.

1. Antes de crear recursos, verificá el límite de gasto de Azure for Students, las políticas regionales y la cuota F1 disponible en `Microsoft.Web/locations/{region}/usages`. Comprobá también la disponibilidad de [Static Web Apps Free](https://learn.microsoft.com/azure/static-web-apps/quotas). Sin cuota compatible, dejá los despliegues desactivados. Usá un plan propio [Linux F1](https://azure.microsoft.com/pricing/details/app-service/linux/) en `rg-experiencias-uy`, con una instancia, HTTPS obligatorio, Node 24 LTS y arranque `npm start`. El nivel gratuito es para demostraciones y carece de SLA.
2. Configurá los secretos en los ajustes de aplicación. Generá un `JWT_SECRET` independiente con al menos 32 bytes aleatorios. Usá `NODE_ENV=production`, `MONGO_DB_IN_USE=ATLAS`, `MONGO_ATLAS_DB=experienciasuy_demo`, credenciales de Atlas limitadas a esa base y las tres variables de Cloudinary. Omití `REDIS_URL` y no fijes `PORT`. Establecé un único origen de Static Web Apps en `CORS_ORIGINS`. Usá el ZIP de Linux sin volver a compilar en Azure.
3. Consultá las [direcciones de salida](https://learn.microsoft.com/azure/app-service/overview-inbound-outbound-ips) de la aplicación con `az webapp show -g rg-experiencias-uy -n NOMBRE --query outboundIpAddresses -o tsv`. Autorizá en Atlas solamente las direcciones necesarias como entradas individuales. Volvé a comprobarlas si cambia la infraestructura. No repitas la carga del catálogo existente. Consultá los [créditos de las fotos](scripts/DEMO.md#créditos-y-permisos-de-las-portadas).
4. Configurá [OIDC](https://learn.microsoft.com/azure/app-service/deploy-github-actions) con el sujeto `repo:MartinRial/experiencias-uy:ref:refs/heads/feature/production-ready`. Limitá los permisos a la publicación de esa aplicación y la lectura de su plan. Guardá `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` y `AZURE_SUBSCRIPTION_ID` como secretos de Actions y el nombre de la aplicación en la variable `AZURE_WEBAPP_NAME`.
5. Definí la variable `AZURE_DEPLOY_ENABLED=true` solo cuando el entorno esté verificado. El siguiente push ejecutará las pruebas y comprobará el plan y la configuración antes del despliegue. Verificá el resultado de `/health`, el registro de arranque de App Service y el acceso desde el frontend. Para suspender futuras publicaciones, desactivá la variable.

---

## Estructura del Proyecto

```
experiencias-uy/
├── api/
│   └── index.mjs              # Arranque y cierre de la API
├── scripts/
│   └── seed-categories.mjs    # Script para poblar categorías iniciales
├── src/
│   ├── app.mjs                # Configuración de Express y middlewares globales
│   ├── config/
│   │   ├── mongo-config.mjs   # Conexión a MongoDB (local / Atlas)
│   │   ├── redis-config.mjs   # Conexión opcional a Redis
│   │   └── cloudinary-config.mjs
│   ├── constants/
│   │   ├── base-constant.mjs
│   │   └── request-validate-constants.mjs
│   ├── controllers/v1/
│   │   ├── auth-controller.mjs       # signup / login
│   │   ├── experience-controller.mjs # CRUD experiencias
│   │   ├── booking-controller.mjs    # CRUD reservas
│   │   ├── category-controller.mjs   # Listado categorías
│   │   ├── user-controller.mjs       # Actualizar plan
│   │   └── image-controller.mjs      # Upload / delete Cloudinary
│   ├── error/
│   │   └── error-utils.mjs           # Factory de errores HTTP
│   ├── middleware/
│   │   ├── auth-middleware.mjs        # Verificación JWT
│   │   ├── rol-validate-middleware.mjs # Control de roles
│   │   ├── plan-limit-middleware.mjs  # Límite de experiencias por plan
│   │   ├── rate-limit-middleware.mjs  # Rate limiting global y de login
│   │   ├── sanitizer-middleware.mjs   # Sanitización XSS
│   │   ├── validation-middleware.mjs  # Wrapper Joi
│   │   └── error-handler-middleware.mjs
│   ├── model/
│   │   ├── user.mjs / experience.mjs / booking.mjs / category.mjs
│   │   └── schemas/
│   │       ├── user-schema.mjs
│   │       ├── experience-schema.mjs
│   │       ├── booking-schema.mjs
│   │       └── categorySchema.mjs
│   ├── repositories/
│   │   ├── *-repository.mjs          # Interfaces de repositorio
│   │   └── mongo-repository/
│   │       └── *-mongo-repository.mjs # Implementaciones MongoDB
│   ├── routes/v1/
│   │   ├── publicas.mjs   # signup / login
│   │   ├── experience.mjs
│   │   ├── booking.mjs
│   │   ├── categories.mjs
│   │   ├── user.mjs
│   │   └── image.mjs
│   ├── services/
│   │   ├── redis-service.mjs    # get / set / delete caché
│   │   └── image-service.mjs   # upload / delete Cloudinary
│   └── validations/
│       ├── validation-user.mjs
│       ├── validation-experience.mjs
│       └── validation-booking.mjs
├── .env.example          # Plantilla sin credenciales
├── vercel.json           # Configuración anterior de Vercel
└── package.json
```

---

## Autor

**Marcio Rial** — [GitHub](https://github.com/MartinRial/experiencias-uy)

---

## Licencia

ISC
