// rate-limit-middleware.mjs
import { rateLimit } from 'express-rate-limit';
export const rateLimitMiddleware = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 100, // máximo 100 requests por IP
    message: {
        success: false,
        message: 'Demasiadas peticiones desde esta IP, intenta de nuevo en 15 minutos'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// Uso específico para login (más estricto):
export const loginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5, // Solo 5 intentos de login por 15 min
    skipSuccessfulRequests: true,
    message: {
        success: false,
        message: 'Demasiados intentos de login fallidos'
    }
});