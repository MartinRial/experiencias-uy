// ✅ IMPORTAR LA FUNCIÓN PARA OBTENER EL CLIENTE
import { getRedisClient } from "../config/redis-config.mjs";

const setValue = async (key, value, expirationInSeconds = null) => {
    try {
        const redisClient = getRedisClient();
        
        // ✅ Verificar que Redis esté disponible
        if (!redisClient || !redisClient.isOpen) {
            return false;
        }
        
        const serializedValue = JSON.stringify(value);
        
        if (expirationInSeconds) {
            await redisClient.setEx(key, expirationInSeconds, serializedValue);
        } else {
            await redisClient.set(key, serializedValue);
        }
        
        return true;
    } catch (error) {
        return false;
    }
};

const getValue = async (key) => {
    try {
        const redisClient = getRedisClient();
        
        // ✅ Si Redis no está disponible, retornar null (cache miss)
        if (!redisClient || !redisClient.isOpen) {
            return null;
        }
        
        const value = await redisClient.get(key);
        if (value) {
            return JSON.parse(value);
        } else {
            return null;
        }
    } catch (error) {
        return null;
    }
};

const deleteValue = async (key) => {
    try {
        const redisClient = getRedisClient();
        
        // ✅ Si Redis no está disponible, no hacer nada
        if (!redisClient || !redisClient.isOpen) {
            return 0;
        }
        
        const result = await redisClient.del(key);
        if (result > 0) {
        } else {
        }
        return result;
    } catch (error) {
        return 0;
    }
};

export { setValue, getValue, deleteValue };