import  redis from 'redis';

export const redisClient = redis.createClient({
  url: process.env.REDIS_URL
});

redisClient.on('error', (err) => console.log('Redis Client Error', err));

export const connectRedis = async () => {
  try {
    await redisClient.connect();
    console.log("✅ Conexión a Redis establecida");
  } catch (err) {
    console.error("❌ Error conectando a Redis:", err.message);
    process.exit(1);
  }
};
