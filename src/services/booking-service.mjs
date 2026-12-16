import mongoose from 'mongoose';
import bookings from '../repositories/booking-repository.mjs';
import experiences from '../repositories/experience-repository.mjs';
import { createError } from '../error/error-utils.mjs';

// El driver reintenta el callback completo ante conflictos transitorios.
function transaction(operation) {
    return mongoose.connection.transaction(operation, {
        readPreference: 'primary',
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' }
    });
}

export function reserve(userId, { experienceId, numberOfParticipants, notes = '' }) {
    return transaction(async session => {
        const experience = await experiences.lockForBooking(experienceId, session);
        if (!experience) throw createError('Experiencia no encontrada', 404);
        if (experience.creator.toString() === userId) {
            throw createError('No puedes reservar tu propia experiencia', 400);
        }

        const previous = await bookings.findForUser(userId, experienceId, session);
        if (previous?.status === 'confirmed') {
            throw createError('Ya tienes una reserva para esta experiencia', 409);
        }

        const confirmed = await bookings.countConfirmedParticipants(experienceId, session);
        const available = Math.max(0, experience.capacity - confirmed);
        if (numberOfParticipants > available) {
            throw createError(
                `No hay suficiente capacidad. Disponible: ${available}, Solicitado: ${numberOfParticipants}`, 400
            );
        }
        if (new Date(experience.date) <= new Date()) {
            throw createError('No puedes reservar experiencias pasadas', 400);
        }

        const data = {
            user: userId,
            experience: experienceId,
            numberOfParticipants,
            totalPrice: numberOfParticipants * experience.price,
            notes
        };
        const booking = previous
            ? await bookings.reactivate(previous, data, session)
            : await bookings.createBooking(data, session);
        if (!booking) throw createError('La reserva ya no se puede reactivar', 409);
        return bookings.getBookingById(booking._id, session);
    });
}

export function cancel(bookingId, userId) {
    return transaction(async session => {
        const booking = await bookings.cancelBooking(bookingId, userId, session);
        if (!booking) {
            throw createError('No se encontró una reserva confirmada para este usuario', 404);
        }
        const experience = await experiences.lockForBooking(booking.experience, session);
        if (!experience) throw createError('Experiencia no encontrada', 404);
        return booking;
    });
}

export function updateExperience(id, creatorId, changes) {
    if (changes.capacity === undefined) return experiences.update(id, creatorId, changes);

    return transaction(async session => {
        // La modificación de capacidad ya escribe sobre el documento común.
        const updated = await experiences.update(id, creatorId, changes, session);
        if (!updated) return null;
        const confirmed = await bookings.countConfirmedParticipants(id, session);
        if (updated.capacity < confirmed) {
            throw createError('La capacidad no puede ser menor que los participantes confirmados', 409);
        }
        return updated;
    });
}

export function deleteExperience(id, creatorId) {
    return transaction(async session => {
        const deleted = await experiences.delete(id, creatorId, session);
        if (deleted && await bookings.hasBookings(id, session)) {
            throw createError('No se puede eliminar una experiencia con historial de reservas', 409);
        }
        return deleted;
    });
}
