import { redisClient } from "../config/redis-config.mjs";

const setValue = async (key, value, expirationInSeconds = null) => {
    const stringValue = JSON.stringify(value);
    try {
        if (expirationInSeconds) {
            await redisClient.setEx(key, expirationInSeconds, stringValue);
        } else {
            await redisClient.set(key, stringValue);
        }
    } catch (error) {
        console.error("No se pudo setear el valor", error.message);
    }
};

const getValue = async (key) => {
    try {
        const data = await redisClient.get(key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        console.error("No se pudo obtener el valorr", error.message);
    }
};

const deleteValue = async (key) => {
    try {
        await redisClient.del(key);
    } catch (error) {
        console.error("No se pudo eliminar el valor", error.message);
    }
};
