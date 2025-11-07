// app.mjs (lo tuyo + límite de body)
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import { connectMongo } from './config/mongo-config.mjs';
import { connectRedis } from './config/redis-config.mjs';
import v1Publicas from './routes/v1/publicas.mjs';
import v1Experiences from './routes/v1/experience.mjs';
import v1Categories from './routes/v1/categories.mjs';
import v1Users from './routes/v1/user.mjs';
import v1Bookings from './routes/v1/booking.mjs';
import { xssSanitizer } from "./middleware/sanitizer-middleware.mjs";
import { errorHandler } from './middleware/error-handler-middleware.mjs';
import { rateLimitMiddleware } from './middleware/rate-limit-middleware.mjs';
import v1Image from './routes/v1/image.mjs';

dotenv.config();

let isInitialized = false;

async function initializeApp() {
  if (isInitialized) return;
  try {
    await connectMongo();
    await connectRedis();
    isInitialized = true;
    console.log("✅ Mongo y Redis conectados");
  } catch (error) {
    console.error("❌ Error inicializando servicios:", error.message);
    throw error;
  }
}

const app = express();

// ✅ Vercel
app.set('trust proxy', 1);

// ✅ AUMENTAR LÍMITE PARA BASE64
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));

app.use(cors());

// ✅ init
app.use(async (req, res, next) => {
  try {
    await initializeApp();
    next();
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: 'Servicio temporalmente no disponible'
    });
  }
});

app.use('/api/', rateLimitMiddleware);
app.use(xssSanitizer);

// root
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "API Experiencias UY",
    version: "1.0.0"
  });
});

// rutas
app.use("/api/v1/experiences", v1Experiences);
app.use("/api/v1/categories", v1Categories);
app.use("/api/v1/users", v1Users);
app.use("/api/v1/bookings", v1Bookings);
app.use("/api/v1", v1Publicas);

// 👇 tu endpoint de imágenes (respetando estructura)
app.use("/api/v1/images", v1Image);

// errores
app.use(errorHandler);

// 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Recurso no encontrado"
  });
});

export default app;
