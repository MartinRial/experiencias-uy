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
- [Deploy en Vercel](#deploy-en-vercel)
- [Estructura del Proyecto](#estructura-del-proyecto)

---

## Descripción

**Experiencias UY** es una plataforma que conecta creadores de experiencias turísticas con viajeros en Uruguay. La API provee:

- Registro y autenticación de usuarios con JWT
- Gestión de experiencias (CRUD) con carga de imágenes vía Cloudinary
- Sistema de reservas con control de capacidad y precios
- Caché de consultas frecuentes con Redis
- Control de roles (`user` / `creator`) y planes (`plus` / `premium`)
- Rate limiting y sanitización XSS en todas las rutas

---

## Stack Tecnológico

| Tecnología | Versión | Rol |
|---|---|---|
| **Node.js** | ≥ 18 | Runtime |
| **Express** | ^5.1.0 | Framework HTTP |
| **MongoDB / Mongoose** | ^8.18.2 | Base de datos principal |
| **Redis** | ^5.8.2 | Caché de respuestas |
| **Cloudinary** | ^2.8.0 | Almacenamiento de imágenes |
| **JSON Web Token** | ^9.0.2 | Autenticación stateless |
| **bcrypt** | ^6.0.0 | Hash de contraseñas |
| **Joi** | ^18.0.1 | Validación de datos de entrada |
| **express-rate-limit** | ^8.1.0 | Rate limiting |
| **xss** | ^1.0.15 | Sanitización contra XSS |
| **dotenv** | ^17.2.3 | Gestión de variables de entorno |
| **cors** | ^2.8.5 | Política de recursos cruzados |
| **Vercel** | — | Deploy serverless |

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

El caché Redis se consulta en el controlador **antes** de ir a la base de datos, y se invalida al realizar escrituras.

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
  "password": "mipassword123",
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

> `GET /api/v1/experiences` y `GET /api/v1/experiences/:id` devuelven datos desde **Redis Cache** si están disponibles (TTL: 5 minutos), o desde MongoDB en su defecto.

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

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/v1/images` | Subir imagen (base64) |
| `DELETE` | `/api/v1/images/:id` | Eliminar imagen por public_id |

#### Body — Subir Imagen
```json
{
  "image": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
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
| `plus` | Máximo **10** experiencias activas |
| `premium` | **Ilimitadas** |

El middleware `checkExperienceLimit` valida el límite antes de crear una experiencia y retorna sugerencias de acción si se alcanza el máximo.

---

## Seguridad

| Capa | Implementación |
|---|---|
| **Autenticación** | JWT con firma `HS256`, expiración 1h |
| **Contraseñas** | Hash con `bcrypt` (10 salt rounds) |
| **Rate Limiting global** | 100 req / 15 min por IP |
| **Rate Limiting en auth** | 5 intentos / 15 min por IP |
| **Sanitización XSS** | Middleware con librería `xss` aplicado a todo el body |
| **Validación de entrada** | Esquemas Joi en todas las rutas |
| **Roles y permisos** | Middleware `requireCreator` / `requireUser` |
| **Trust proxy** | Habilitado para funcionamiento correcto en Vercel |

---

## Variables de Entorno

Crea un archivo `.env` en la raíz del proyecto con las siguientes variables:

```env
# ── Base de datos ────────────────────────────
MONGO_DB_IN_USE=LOCAL              # LOCAL o ATLAS

# Mongo Local (desarrollo)
MONGO_LOCAL_URL=localhost
MONGO_LOCAL_PORT=27017
MONGO_LOCAL_DB=experienciasuy

# Mongo Atlas (producción)
MONGO_ATLAS_USER=tu_usuario
MONGO_ATLAS_PASSWORD=tu_password
MONGO_ATLAS_CLUSTER=cluster0.xxxxxx
MONGO_ATLAS_DB=experienciasuy

# ── JWT ──────────────────────────────────────
JWT_SECRET=un_secreto_muy_largo_y_seguro

# ── Redis ────────────────────────────────────
REDIS_URL=redis://default:password@host:port

# ── Cloudinary ───────────────────────────────
CLOUDINARY_CLOUD_NAME=tu_cloud_name
CLOUDINARY_API_KEY=tu_api_key
CLOUDINARY_API_SECRET=tu_api_secret

# ── Servidor ─────────────────────────────────
PORT=3000
NODE_ENV=development
```

---

## Instalación y Ejecución Local

### Prerequisitos

- Node.js ≥ 18
- MongoDB (instancia local o Atlas)
- Redis (instancia local o Redis Cloud)

### Pasos

```bash
# 1. Clonar el repositorio
git clone https://github.com/MartinRial/experiencias-uy.git
cd experiencias-uy

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp env.env .env
# Editar .env con tus valores

# 4. (Opcional) Cargar categorías iniciales
npm run seed-categories

# 5. Iniciar servidor en modo desarrollo (con --watch)
npm start
```

El servidor estará disponible en `http://localhost:3000`.

---

## Deploy en Vercel

El proyecto está configurado para deploy serverless en Vercel mediante `vercel.json`. Todas las rutas se redirigen a `api/index.mjs`, que exporta la app de Express.

```bash
# Instalar Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

Recuerda configurar todas las **variables de entorno** en el panel de Vercel (`Settings > Environment Variables`) con los valores de producción (MongoDB Atlas, Redis Cloud, Cloudinary).

---

## Estructura del Proyecto

```
experiencias-uy/
├── api/
│   ├── index.mjs              # Entrada para Vercel (serverless)
│   └── dev.mjs                # Entrada para desarrollo local
├── scripts/
│   └── seed-categories.mjs    # Script para poblar categorías iniciales
├── src/
│   ├── app.mjs                # Configuración de Express y middlewares globales
│   ├── config/
│   │   ├── mongo-config.mjs   # Conexión a MongoDB (local / Atlas)
│   │   ├── redis-config.mjs   # Conexión a Redis con manejo serverless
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
│   │   ├── fijar-userid-middleware.mjs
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
├── .env                  # Variables de entorno (no subir)
├── vercel.json           # Configuración de deploy
└── package.json
```

---

## Autor

**Marcio Rial** — [GitHub](https://github.com/MartinRial/experiencias-uy)

---

## Licencia

ISC
