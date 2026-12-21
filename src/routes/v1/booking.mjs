import express from 'express';
import authMiddleware from '../../middleware/auth-middleware.mjs';
import { requireCreator } from '../../middleware/rol-validate-middleware.mjs';
import { validateRequest } from '../../middleware/validation-middleware.mjs';
import {
    validateCreateBooking,
    validateObjectId,
    validateExperienceId
} from '../../validations/validation-booking.mjs';
import {
    createBooking,
    getMyBookings,
    cancelBooking,
    getBookingsByExperience
} from '../../controllers/v1/booking-controller.mjs';

const routes = express.Router();

routes.use(authMiddleware);

routes.post('/', validateRequest(validateCreateBooking, 'body'), createBooking);
routes.get('/my-bookings', getMyBookings);
routes.patch('/:id/cancel', validateRequest(validateObjectId, 'params'), cancelBooking);
routes.get('/experience/:experienceId',
    validateRequest(validateExperienceId, 'params'),
    requireCreator,
    getBookingsByExperience
);

export default routes;
