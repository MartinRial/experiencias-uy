import express from 'express';
import dotenv from 'dotenv';
import { connectMongo } from './config/mongo-config.mjs';
import { connectRedis } from './config/redis-config.mjs';
import v1Publicas from './routes/v1/publicas.mjs';
import v1Experiences from './routes/v1/experience.mjs';
import v1Categories from './routes/v1/categories.mjs'; // ✅ AGREGAR
import { xssSanitizer } from "./middleware/sanitizer-middleware.mjs";



dotenv.config();

const app = express();

connectMongo();
connectRedis(); // Conectar a Redis


const port = process.env.PORT ?? 3001;

app.use(express.json());
//  - xssSanitizer DESPUÉS de express.json()
app.use(xssSanitizer);

app.use("/api/v1",v1Publicas);
app.use("/api/v1/experiences", v1Experiences);
app.use("/api/v1/categories", v1Categories);     // ✅ USAR
// Middleware para manejar rutas no encontradas (404)
app.use((req, res) => {
    res.status(404).json({ message: "Recurso no encontrado" });
});

// Levantar el servidor y escuchar en el puerto definido
app.listen(port, () => {
    console.log(`Escuchando en el puerto ${port}`);
});
