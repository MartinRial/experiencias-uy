import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import v1Publicas from './routes/v1/publicas.mjs';
import v1Experiences from './routes/v1/experience.mjs';
import v1Categories from './routes/v1/categories.mjs';
import v1Users from './routes/v1/user.mjs';
import v1Bookings from './routes/v1/booking.mjs';
import { xssSanitizer } from "./middleware/sanitizer-middleware.mjs";
import { errorHandler } from './middleware/error-handler-middleware.mjs';
import { rateLimitMiddleware } from './middleware/rate-limit-middleware.mjs';
import v1Image from './routes/v1/image.mjs';

export function createApp({ origins, trustProxy }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy || false);
  app.use(cors({ origin: origins }));

  app.get('/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.set('Cache-Control', 'no-store').status(ready ? 200 : 503)
      .json({ status: ready ? 'ok' : 'unavailable' });
  });

  app.use('/api', rateLimitMiddleware, (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ success: false, message: 'Servicio temporalmente no disponible' });
    }
    next();
  });
  app.use('/api/v1/images', express.json({ limit: '12mb' }));
  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: true, limit: '256kb' }));
  app.use(xssSanitizer);

  app.get("/", (req, res) => {
    res.json({
      success: true,
      message: "API Experiencias UY",
      version: "1.0.0"
    });
  });

  app.use("/api/v1/experiences", v1Experiences);
  app.use("/api/v1/categories", v1Categories);
  app.use("/api/v1/users", v1Users);
  app.use("/api/v1/bookings", v1Bookings);
  app.use("/api/v1", v1Publicas);

  app.use("/api/v1/images", v1Image);

  app.use(errorHandler);

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: "Recurso no encontrado"
    });
  });

  return app;
}
