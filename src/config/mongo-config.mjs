import mongoose from "mongoose";
import "dotenv/config";

// Extraer variables de entorno
const {
    MONGO_DB_IN_USE,
    MONGO_LOCAL_URL,
    MONGO_LOCAL_PORT, 
    MONGO_LOCAL_DB,
    MONGO_ATLAS_USER,
    MONGO_ATLAS_PASSWORD,
    MONGO_ATLAS_DB,
    MONGO_ATLAS_CLUSTER
} = process.env;

let MONGO_URI;

// Solo dos casos: LOCAL o ATLAS
if (MONGO_DB_IN_USE === "LOCAL") {
    // Desarrollo local
    MONGO_URI = `mongodb://${MONGO_LOCAL_URL}:${MONGO_LOCAL_PORT}/${MONGO_LOCAL_DB}`;
} else {
    // Producción (Vercel) - Atlas
    MONGO_URI = `mongodb+srv://${MONGO_ATLAS_USER}:${MONGO_ATLAS_PASSWORD}@${MONGO_ATLAS_CLUSTER}.mongodb.net/${MONGO_ATLAS_DB}?retryWrites=true&w=majority&appName=ExperienciasUY`;
}

export async function connectMongo() {
    try {
        
        await mongoose.connect(MONGO_URI, {
            serverSelectionTimeoutMS: 10000,
            dbName: MONGO_DB_IN_USE === "LOCAL" ? MONGO_LOCAL_DB : MONGO_ATLAS_DB
        });

        
    } catch (err) {
        process.exit(1);
    }
}