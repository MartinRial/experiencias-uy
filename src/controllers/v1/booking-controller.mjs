import { reserve, cancel } from '../../services/booking-service.mjs';
import bookingRepository from '../../repositories/booking-repository.mjs';
import experienceRepository from '../../repositories/experience-repository.mjs';
import { createError } from '../../error/error-utils.mjs';

export const createBooking = async (req, res, next) => {
    try {
        const populatedBooking = await reserve(req.user.id, req.body);

        res.status(201).json({
            success: true,
            message: 'Reserva creada exitosamente',
            data: populatedBooking
        });

    } catch (error) {
        next(error);
    }
};

export const getMyBookings = async (req, res, next) => {
    try {
        
        const userId = req.user.id;
        const bookings = await bookingRepository.getBookingsByUser(userId);


        res.json({
            success: true,
            message: 'Reservas obtenidas exitosamente',
            data: bookings,
            count: bookings.length
        });

    } catch (error) {
        next(error);
    }
};

export const cancelBooking = async (req, res, next) => {
    try {
        const cancelledBooking = await cancel(req.params.id, req.user.id);

        res.json({
            success: true,
            message: 'Reserva cancelada exitosamente',
            data: cancelledBooking
        });

    } catch (error) {
        next(error);
    }
};

export const getBookingsByExperience = async (req, res, next) => {
    try {
        const { experienceId } = req.params;
        const userId = req.user.id;

        const experience = await experienceRepository.getById(experienceId);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }

        if (experience.creator._id.toString() !== userId) {
            throw createError('Solo puedes ver las reservas de tus experiencias', 403);
        }

        const bookings = await bookingRepository.getBookingsByExperience(experienceId);

        res.json({
            success: true,
            message: 'Reservas de experiencia obtenidas exitosamente',
            data: bookings,
            count: bookings.length
        });

    } catch (error) {
        next(error);
    }
};
