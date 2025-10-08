import redis from 'redis';

let redisClient = null;
let isConnecting = false;

export const connectRedis = async () => {
  // ✅ Si ya está conectado, reutilizar
  if (redisClient && redisClient.isOpen) {
    console.log('♻️ Reutilizando conexión Redis existente');
    return redisClient;
  }

  // ✅ Si está conectando, esperar
  if (isConnecting) {
    console.log('⏳ Esperando conexión Redis en progreso...');
    await new Promise(resolve => setTimeout(resolve, 100));
    return redisClient;
  }

  try {
    isConnecting = true;
    console.log('🔄 Conectando a Redis...');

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
      console.error('❌ Error de Redis:', err.message);
    });

    await redisClient.connect();
    console.log('✅ Conexión a Redis establecida');
    
    isConnecting = false;
    return redisClient;

  } catch (err) {
    isConnecting = false;
    console.error("❌ Error conectando a Redis:", err.message);
    
    // ✅ NO hacer process.exit en serverless
    // La app debe seguir funcionando sin Redis
    console.warn("⚠️ Aplicación continuará sin Redis (modo degradado)");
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
      console.log('🔌 Redis desconectado');
    } catch (err) {
      console.error('Error desconectando Redis:', err.message);
    }
    redisClient = null;
  }
};