import bookingRepository from '../../repositories/booking-repository.mjs';
import experienceRepository from '../../repositories/experience-repository.mjs';
import { createError } from '../../error/error-utils.mjs';


export const createBooking = async (req, res, next) => {
    try {
        console.log('📝 Creando nueva reserva...');
        
        const userId = req.user.id;
        const { experienceId, numberOfParticipants, notes } = req.body;  // ✅ CAMBIAR A numberOfParticipants

        // Validar ObjectId
        if (!experienceId?.match(/^[0-9a-fA-F]{24}$/)) {
            throw createError('Experience ID debe ser un ObjectId válido', 400);
        }

        // Verificar que la experiencia existe
        const experience = await experienceRepository.getById(experienceId);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }

        // Verificar que la experiencia no es del mismo usuario
        if (experience.creator._id.toString() === userId.toString()) {
            throw createError('No puedes reservar tu propia experiencia', 400);
        }

        // Verificar que no hay reserva duplicada
        const existingBooking = await bookingRepository.existsBooking(userId, experienceId);
        if (existingBooking) {
            throw createError('Ya tienes una reserva para esta experiencia', 409);
        }

        // Verificar capacidad disponible
        const currentBookings = await bookingRepository.countBookingsForExperience(experienceId);
        const currentParticipants = currentBookings[0]?.totalParticipants || 0;
        const participants = numberOfParticipants || 1; // Por defecto 1 participante
        
        if (currentParticipants + participants > experience.capacity) {
            const availableSpots = experience.capacity - currentParticipants;
            throw createError(
                `No hay suficiente capacidad. Disponible: ${availableSpots}, Solicitado: ${participants}`, 
                400
            );
        }

        // Verificar que la experiencia es futura
        if (new Date(experience.date) <= new Date()) {
            throw createError('No puedes reservar experiencias pasadas', 400);
        }

        // Crear la reserva
        const bookingData = {
            user: userId,
            experience: experienceId,
            numberOfParticipants: participants,  // CAMBIAR A participants
            totalPrice: participants * experience.price, // CAMBIAR A participants
            notes: notes || ''
        };

        const booking = await bookingRepository.createBooking(bookingData);
        const populatedBooking = await bookingRepository.getBookingById(booking._id);

        console.log('✅ Reserva creada exitosamente');

        res.status(201).json({
            success: true,
            message: 'Reserva creada exitosamente',
            data: populatedBooking
        });

    } catch (error) {
        console.error('❌ Error creando reserva:', error.message);
        next(error);
    }
};

export const getMyBookings = async (req, res, next) => {
    try {
        console.log('📋 Obteniendo reservas del usuario...');
        
        const userId = req.user.id;
        const bookings = await bookingRepository.getBookingsByUser(userId);

        console.log(`✅ ${bookings.length} reservas encontradas`);

        res.json({
            success: true,
            message: 'Reservas obtenidas exitosamente',
            data: bookings,
            count: bookings.length
        });

    } catch (error) {
        console.error('❌ Error obteniendo reservas:', error.message);
        next(error);
    }
};

export const cancelBooking = async (req, res, next) => {
    try {
        console.log('❌ Cancelando reserva...');
        
        const userId = req.user.id;
        const { id } = req.params;

        // Validar ObjectId
        if (!id?.match(/^[0-9a-fA-F]{24}$/)) {
            throw createError('Booking ID debe ser un ObjectId válido', 400);
        }

        const cancelledBooking = await bookingRepository.cancelBooking(id, userId);
        
        if (!cancelledBooking) {
            throw createError('Reserva no encontrada o no te pertenece', 404);
        }

        console.log('✅ Reserva cancelada exitosamente');

        res.json({
            success: true,
            message: 'Reserva cancelada exitosamente',
            data: cancelledBooking
        });

    } catch (error) {
        console.error('❌ Error cancelando reserva:', error.message);
        next(error);
    }
};

export const getBookingsByExperience = async (req, res, next) => {
    try {
        console.log('📊 Obteniendo reservas de experiencia...');
        
        const { experienceId } = req.params;
        const userId = req.user.id;

        // Validar ObjectId
        if (!experienceId?.match(/^[0-9a-fA-F]{24}$/)) {
            throw createError('Experience ID debe ser un ObjectId válido', 400);
        }

        // Verificar que la experiencia existe y pertenece al usuario
        const experience = await experienceRepository.getById(experienceId);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }

        if (experience.creator._id.toString() !== userId.toString()) {
            throw createError('Solo puedes ver las reservas de tus experiencias', 403);
        }

        const bookings = await bookingRepository.getBookingsByExperience(experienceId);

        console.log(`✅ ${bookings.length} reservas encontradas para la experiencia`);

        res.json({
            success: true,
            message: 'Reservas de experiencia obtenidas exitosamente',
            data: bookings,
            count: bookings.length
        });

    } catch (error) {
        console.error('❌ Error obteniendo reservas de experiencia:', error.message);
        next(error);
    }
};