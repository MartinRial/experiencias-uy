// ✅ SOLO IMPORTAR EL CLIENTE CONFIGURADO
import { redisClient } from "../config/redis-config.mjs";

const setValue = async (key, value, expirationInSeconds = null) => {
    try {
        const serializedValue = JSON.stringify(value);
        
        if (expirationInSeconds) {
            await redisClient.setEx(key, expirationInSeconds, serializedValue);
            console.log(`✅ Cache guardado: ${key} (expira en ${expirationInSeconds}s)`);
        } else {
            await redisClient.set(key, serializedValue);
            console.log(`✅ Cache guardado: ${key} (sin expiración)`);
        }
    } catch (error) {
        console.error(`❌ Error guardando en cache ${key}:`, error.message);
    }
};

const getValue = async (key) => {
    try {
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