import mongoose from "mongoose";
import "dotenv/config";

let MONGO_URI;

if (process.env.MONGO_DB_IN_USE === "LOCAL") {
  MONGO_URI = `mongodb://${process.env.MONGO_LOCAL_URL}:${process.env.MONGO_LOCAL_PORT}/${process.env.MONGO_LOCAL_DB}`;
} else {
  // Mongo Atlas
  MONGO_URI = `mongodb+srv://${process.env.MONGO_ATLAS_USER}:${process.env.MONGO_ATLAS_PASSWORD}@cluster0.qest2y5.mongodb.net/${process.env.MONGO_ATLAS_DB}?retryWrites=true&w=majority`;
}

export async function connectMongo() {
  try {
    await mongoose.connect(MONGO_URI); // sin opciones deprecated
    console.log("✅ Conexión a MongoDB establecida:", MONGO_URI);
  } catch (err) {
    console.error("❌ Error conectando a Mongo:", err.message);
    process.exit(1);
  }
}
