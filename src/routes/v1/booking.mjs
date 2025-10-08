import express from 'express';
import authMiddleware from '../../middleware/auth-middleware.mjs';
import { validateRequest } from '../../middleware/validation-middleware.mjs';  // ✅ AGREGAR
import { 
    validateCreateBooking, 
    validateObjectId, 
    validateExperienceId 
} from '../../validations/validation-booking.mjs';  // ✅ AGREGAR
import { 
    createBooking, 
    getMyBookings, 
    cancelBooking,
    getBookingsByExperience 
} from '../../controllers/v1/booking-controller.mjs';

const routes = express.Router();

// Todas las rutas requieren autenticación
routes.use(authMiddleware);

// Crear reserva
routes.post('/', 
    validateRequest(validateCreateBooking),  // ✅ VALIDAR BODY
    createBooking
);

// Ver mis reservas (no necesita validación)
routes.get('/my-bookings', getMyBookings);

// Cancelar reserva
routes.patch('/:id/cancel', 
    validateRequest(validateObjectId, 'params'),  // ✅ VALIDAR ID
    cancelBooking
);

// Ver reservas de una experiencia (solo creador)
routes.get('/experience/:experienceId', 
    validateRequest(validateExperienceId, 'params'),  // ✅ VALIDAR EXPERIENCE ID
    getBookingsByExperience
);

export default routes;