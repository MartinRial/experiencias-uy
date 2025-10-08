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

// ✅ SIMPLIFICADO: Solo dos casos
if (MONGO_DB_IN_USE === "LOCAL") {
    // Desarrollo local
    MONGO_URI = `mongodb://${MONGO_LOCAL_URL}:${MONGO_LOCAL_PORT}/${MONGO_LOCAL_DB}`;
    console.log('🔧 Usando MongoDB Local - Desarrollo');
} else {
    // Producción (Vercel) - siempre Atlas
    MONGO_URI = `mongodb+srv://${MONGO_ATLAS_USER}:${MONGO_ATLAS_PASSWORD}@${MONGO_ATLAS_CLUSTER}.mongodb.net/${MONGO_ATLAS_DB}?retryWrites=true&w=majority&appName=ExperienciasUY`;
    console.log('☁️ Usando MongoDB Atlas - Producción');
}

export async function connectMongo() {
    try {
        console.log('🔄 Intentando conexión a MongoDB...');
        
        await mongoose.connect(MONGO_URI, {
            serverSelectionTimeoutMS: 10000,
            dbName: MONGO_DB_IN_USE === "LOCAL" ? MONGO_LOCAL_DB : MONGO_ATLAS_DB
        });

        console.log("✅ Conexión a MongoDB establecida");
        console.log(`📊 Base de datos: ${MONGO_DB_IN_USE === "LOCAL" ? MONGO_LOCAL_DB : MONGO_ATLAS_DB}`);
        
    } catch (err) {
        console.error("❌ Error conectando a MongoDB:", err.message);
        console.error("🔧 URI intentada:", MONGO_URI.replace(/:[^:@]*@/, ':***@')); // Oculta password
        console.error("💡 Verificar variables de entorno y conectividad");
        process.exit(1);
    }
}