import bookingRepository from '../../repositories/booking-repository.mjs';
import experienceRepository from '../../repositories/experience-repository.mjs';
import { createError } from '../../error/error-utils.mjs';

export const createBooking = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { experienceId, numberOfParticipants, notes = '' } = req.body;

        const experience = await experienceRepository.getById(experienceId);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }

        if (experience.creator._id.toString() === userId) {
            throw createError('No puedes reservar tu propia experiencia', 400);
        }

        const existingBooking = await bookingRepository.existsBooking(userId, experienceId);
        if (existingBooking) {
            throw createError('Ya tienes una reserva para esta experiencia', 409);
        }

        const confirmedParticipants = await bookingRepository.countConfirmedParticipants(experienceId);
        const availableSpots = Math.max(0, experience.capacity - confirmedParticipants);
        if (numberOfParticipants > availableSpots) {
            throw createError(
                `No hay suficiente capacidad. Disponible: ${availableSpots}, Solicitado: ${numberOfParticipants}`,
                400
            );
        }

        if (new Date(experience.date) <= new Date()) {
            throw createError('No puedes reservar experiencias pasadas', 400);
        }

        const booking = await bookingRepository.createBooking({
            user: userId,
            experience: experienceId,
            numberOfParticipants,
            totalPrice: numberOfParticipants * experience.price,
            notes
        });
        const populatedBooking = await bookingRepository.getBookingById(booking._id);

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
        const cancelledBooking = await bookingRepository.cancelBooking(req.params.id, req.user.id);
        if (!cancelledBooking) {
            throw createError('No se encontró una reserva confirmada para este usuario', 404);
        }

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
