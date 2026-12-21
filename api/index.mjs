import mongoose from 'mongoose';
import { createApp } from '../src/app.mjs';
import { readConfig } from '../src/config/environment.mjs';
import { connectMongo } from '../src/config/mongo-config.mjs';
import { connectRedis, disconnectRedis } from '../src/config/redis-config.mjs';

const config = readConfig();
const app = createApp(config);

async function disconnect() {
    await Promise.allSettled([disconnectRedis(), mongoose.disconnect()]);
}

try {
    await connectMongo(config.mongoUri);
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') {
        throw new Error('Se requiere un replica set');
    }
} catch {
    await disconnect();
    throw new Error('No se pudo iniciar MongoDB. Verifica la conexión y el soporte de transacciones.');
}

if (config.redisUrl) {
    try {
        await connectRedis(config.redisUrl);
    } catch {
        console.warn('Redis no disponible, se continúa sin caché');
    }
}

if (import.meta.main) {
    const server = app.listen(config.port, error => {
        if (error) {
            console.error('No se pudo abrir el puerto de la API');
            process.exitCode = 1;
            return disconnect();
        }
        console.log(`API disponible en el puerto ${config.port}`);
    });
    const shutdown = () => server.close(disconnect);
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
}

export default app;
