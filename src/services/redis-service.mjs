// ✅ IMPORTAR LA FUNCIÓN PARA OBTENER EL CLIENTE
import { getRedisClient } from "../config/redis-config.mjs";

const setValue = async (key, value, expirationInSeconds = null) => {
    try {
        const redisClient = getRedisClient();
        
        // ✅ Verificar que Redis esté disponible
        if (!redisClient || !redisClient.isOpen) {
            console.warn(`⚠️ Redis no disponible, no se guardó: ${key}`);
            return false;
        }
        
        const serializedValue = JSON.stringify(value);
        
        if (expirationInSeconds) {
            await redisClient.setEx(key, expirationInSeconds, serializedValue);
            console.log(`✅ Cache guardado: ${key} (expira en ${expirationInSeconds}s)`);
        } else {
            await redisClient.set(key, serializedValue);
            console.log(`✅ Cache guardado: ${key} (sin expiración)`);
        }
        
        return true;
    } catch (error) {
        console.error(`❌ Error guardando en cache ${key}:`, error.message);
        return false;
    }
};

const getValue = async (key) => {
    try {
        const redisClient = getRedisClient();
        
        // ✅ Si Redis no está disponible, retornar null (cache miss)
        if (!redisClient || !redisClient.isOpen) {
            console.warn(`⚠️ Redis no disponible, cache miss: ${key}`);
            return null;
        }
        
        const value = await redisClient.get(key);
        if (value) {
            console.log(`📋 Cache encontrado: ${key}`);
            return JSON.parse(value);
        } else {
            console.log(`🔍 Cache no encontrado: ${key}`);
            return null;
        }
    } catch (error) {
        console.error(`❌ Error obteniendo cache ${key}:`, error.message);
        return null;
    }
};

const deleteValue = async (key) => {
    try {
        const redisClient = getRedisClient();
        
        // ✅ Si Redis no está disponible, no hacer nada
        if (!redisClient || !redisClient.isOpen) {
            console.warn(`⚠️ Redis no disponible, no se eliminó: ${key}`);
            return 0;
        }
        
        const result = await redisClient.del(key);
        if (result > 0) {
            console.log(`🗑️ Cache eliminado: ${key}`);
        } else {
            console.log(`🔍 Cache no existía: ${key}`);
        }
        return result;
    } catch (error) {
        console.error(`❌ Error eliminando cache ${key}:`, error.message);
        return 0;
    }
};

export { setValue, getValue, deleteValue };