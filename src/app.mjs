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

dotenv.config();

let isInitialized = false;

async function initializeApp() {
    if (isInitialized) return;
    
    try {
        console.log('🚀 Inicializando aplicación...');
        await connectMongo();
        await connectRedis();
        isInitialized = true;
        console.log('✅ Aplicación inicializada correctamente');
    } catch (error) {
        console.error('❌ Error inicializando:', error);
        throw error;
    }
}

const app = express();

// ✅ CONFIGURAR TRUST PROXY PRIMERO (para Vercel)
app.set('trust proxy', 1);

// Middlewares globales
app.use(express.json());
app.use(cors());

// ✅ Middleware de inicialización
app.use(async (req, res, next) => {
    try {
        await initializeApp();
        next();
    } catch (error) {
        console.error('Error en inicialización:', error);
        return res.status(503).json({
            success: false,
            message: 'Servicio temporalmente no disponible'
        });
    }
});

app.use('/api/', rateLimitMiddleware);
app.use(xssSanitizer);

// Ruta raíz
app.get("/", (req, res) => {
    res.json({ 
        success: true, 
        message: "API Experiencias UY",
        version: "1.0.0"
    });
});

// Rutas
app.use("/api/v1/experiences", v1Experiences);
app.use("/api/v1/categories", v1Categories);
app.use("/api/v1/users", v1Users);
app.use("/api/v1/bookings", v1Bookings);
app.use("/api/v1", v1Publicas);

// Manejo de errores
app.use(errorHandler);

// 404
app.use((req, res) => {
    res.status(404).json({ 
        success: false,
        message: "Recurso no encontrado" 
    });
});

export default app;