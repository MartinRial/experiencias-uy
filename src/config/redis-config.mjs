import redis from 'redis';

let redisClient = null;
let isConnecting = false;

export const connectRedis = async () => {
  // ✅ Si ya está conectado, reutilizar
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  // ✅ Si está conectando, esperar
  if (isConnecting) {
    await new Promise(resolve => setTimeout(resolve, 100));
    return redisClient;
  }

  try {
    isConnecting = true;

    redisClient = redis.createClient({
      url: process.env.REDIS_URL,
      socket: {
        // ✅ Configuración para serverless
        reconnectStrategy: false, // No reconectar automáticamente
        connectTimeout: 5000,
      },
      pingInterval: 0, // No hacer ping automático
    });

    redisClient.on('error', (err) => {
    });

    await redisClient.connect();
    
    isConnecting = false;
    return redisClient;

  } catch (err) {
    isConnecting = false;
    
    // ✅ NO hacer process.exit en serverless
    // La app debe seguir funcionando sin Redis
    redisClient = null;
    return null;
  }
};

// ✅ Exportar función para obtener el cliente
export const getRedisClient = () => {
  return redisClient;
};

// ✅ Función para cerrar conexión (útil en serverless)
export const disconnectRedis = async () => {
  if (redisClient && redisClient.isOpen) {
    try {
      await redisClient.quit();
    } catch (err) {
    }
    redisClient = null;
  }
};