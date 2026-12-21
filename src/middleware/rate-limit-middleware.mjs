import { isIP } from 'node:net';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

// Algunos proxies de Azure añaden el puerto de origen. Conservar las IPv6 sin puerto.
export function clientKey(req) {
    let ip = req.ip;
    if (!isIP(ip)) {
        const address = ip?.match(/^(?:\[([^\]]+)\]|([\d.]+)):\d+$/);
        ip = address?.[1] || address?.[2];
    }
    return ipKeyGenerator(isIP(ip) ? ip : req.socket.remoteAddress);
}

export const rateLimitMiddleware = rateLimit({
    keyGenerator: clientKey,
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
    keyGenerator: clientKey,
    windowMs: 15 * 60 * 1000,
    max: 5, // Solo 5 intentos de login por 15 min
    skipSuccessfulRequests: true,
    message: {
        success: false,
        message: 'Demasiados intentos de login fallidos'
    }
});
