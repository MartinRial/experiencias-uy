import redis from 'redis';

let client;
let connecting;

export async function connectRedis(url = process.env.REDIS_URL) {
    if (!url) return null;
    if (connecting) return connecting;
    if (client?.isOpen) return client;

    const next = redis.createClient({
        url,
        socket: { reconnectStrategy: false, connectTimeout: 5000 },
    });
    next.on('error', () => console.warn('Redis no disponible, se continúa sin caché'));
    connecting = next.connect()
        .then(() => {
            client = next;
            return client;
        })
        .catch(() => {
            if (next.isOpen) next.destroy();
            return null;
        })
        .finally(() => { connecting = undefined; });
    return connecting;
}

export const getRedisClient = () => client;

export async function disconnectRedis() {
    if (connecting) await connecting;
    const previous = client;
    client = undefined;
    if (previous?.isOpen) await previous.close();
}
