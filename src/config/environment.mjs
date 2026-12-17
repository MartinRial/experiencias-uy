function required(env, key) {
    if (!env[key]?.trim()) throw new Error(`Falta configurar ${key}`);
    return env[key];
}

function integer(value, min, max, key) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${key} no válido`);
    return n;
}

export function mongoUri(env) {
    const mode = required(env, 'MONGO_DB_IN_USE').toUpperCase();
    if (mode === 'LOCAL') {
        const host = required(env, 'MONGO_LOCAL_URL');
        const port = integer(required(env, 'MONGO_LOCAL_PORT'), 1, 65535, 'MONGO_LOCAL_PORT');
        const db = required(env, 'MONGO_LOCAL_DB');
        return `mongodb://${host}:${port}/${encodeURIComponent(db)}?directConnection=true`;
    }
    if (mode !== 'ATLAS') throw new Error('MONGO_DB_IN_USE debe ser LOCAL o ATLAS');
    const user = encodeURIComponent(required(env, 'MONGO_ATLAS_USER'));
    const password = encodeURIComponent(required(env, 'MONGO_ATLAS_PASSWORD'));
    const cluster = required(env, 'MONGO_ATLAS_CLUSTER').replace(/\.mongodb\.net$/, '');
    if (!/^[a-zA-Z0-9.-]+$/.test(cluster)) throw new Error('MONGO_ATLAS_CLUSTER no válido');
    const db = encodeURIComponent(required(env, 'MONGO_ATLAS_DB'));
    return `mongodb+srv://${user}:${password}@${cluster}.mongodb.net/${db}?retryWrites=true&w=majority&appName=ExperienciasUY`;
}

export function readConfig(env = process.env) {
    const production = env.NODE_ENV === 'production' || Boolean(env.WEBSITE_SITE_NAME);
    if (env.WEBSITE_SITE_NAME) {
        if (env.NODE_ENV !== 'production') throw new Error('App Service requiere NODE_ENV=production');
        if (env.MONGO_DB_IN_USE !== 'ATLAS' || env.MONGO_ATLAS_DB !== 'experienciasuy_demo') {
            throw new Error('En App Service solo está habilitada la base de demostración de Atlas');
        }
        if (env.REDIS_URL) throw new Error('Redis debe permanecer deshabilitado en App Service');
    }
    const secret = required(env, 'JWT_SECRET');
    if (production && Buffer.byteLength(secret) < 32) {
        throw new Error('JWT_SECRET requiere al menos 32 bytes en producción');
    }
    for (const key of ['CLOUD_NAME', 'CLOUD_API_KEY', 'CLOUD_API_SECRET']) required(env, key);

    const rawOrigins = production ? required(env, 'CORS_ORIGINS') :
        env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3000';
    const origins = rawOrigins.split(',').map(value => {
        const origin = value.trim().replace(/\/$/, '');
        if (!URL.canParse(origin) || new URL(origin).origin !== origin ||
            !/^https?:\/\//.test(origin) || (production && !origin.startsWith('https://'))) {
            throw new Error('CORS_ORIGINS debe contener orígenes válidos sin ruta');
        }
        return origin;
    });
    if (env.WEBSITE_SITE_NAME && (origins.length !== 1 ||
        !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.azurestaticapps\.net$/.test(origins[0]))) {
        throw new Error('CORS_ORIGINS requiere un único origen HTTPS de Static Web Apps');
    }
    if (env.REDIS_URL) {
        const redis = URL.parse(env.REDIS_URL);
        if (!redis?.hostname || !['redis:', 'rediss:'].includes(redis.protocol)) {
            throw new Error('REDIS_URL no válida');
        }
    }

    return {
        port: integer(env.PORT ?? 3100, 1, 65535, 'PORT'),
        trustProxy: integer(env.TRUST_PROXY_HOPS ?? 0, 0, 10, 'TRUST_PROXY_HOPS'),
        origins,
        mongoUri: mongoUri(env),
        redisUrl: env.REDIS_URL,
    };
}
