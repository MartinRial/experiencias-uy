import { Types } from 'mongoose';
import BookingModel from '../../model/booking.mjs';

const BookingMongoRepository = {
    async createBooking(bookingData, session) {
        const booking = new BookingModel(bookingData);
        return booking.save({ session });
    },

    async getBookingById(id, session) {
        return BookingModel.findById(id).session(session)
            .populate({ path: 'user', select: 'name email', ordered: true })
            .populate({ path: 'experience', select: 'title location date price capacity', ordered: true });
    },

    async getBookingsByUser(userId) {
        return await BookingModel.find({ user: userId, status: 'confirmed' })
            .populate('experience', 'title location date price capacity images')
            .sort({ createdAt: -1 });
    },

    async getBookingsByExperience(experienceId) {
        return await BookingModel.find({ 
            experience: experienceId, 
            status: 'confirmed' 
        })
        .populate('user', 'name email')
        .sort({ createdAt: -1 });
    },

    async cancelBooking(bookingId, userId, session) {
        return BookingModel.findOneAndUpdate(
            { _id: bookingId, user: userId, status: 'confirmed' },
            { $set: { status: 'cancelled' } },
            { session, returnDocument: 'after' }
        );
    },

    async reactivate(previous, data, session) {
        const { numberOfParticipants, totalPrice, notes, updatedAt } = previous;
        return BookingModel.findOneAndUpdate(
            { _id: previous._id, user: data.user, experience: data.experience, status: 'cancelled' },
            {
                $set: {
                    status: 'confirmed',
                    numberOfParticipants: data.numberOfParticipants,
                    totalPrice: data.totalPrice,
                    notes: data.notes
                },
                $push: {
                    previousCancellations: {
                        numberOfParticipants, totalPrice, notes,
                        cancelledAt: updatedAt, reactivatedAt: new Date()
                    }
                }
            },
            { session, runValidators: true, returnDocument: 'after' }
        );
    },

    async countConfirmedParticipants(experienceId, session) {
        const [result] = await BookingModel.aggregate([
            { $match: { experience: new Types.ObjectId(experienceId), status: 'confirmed' } },
            { $group: { _id: null, totalParticipants: { $sum: '$numberOfParticipants' } } }
        ]).session(session);
        return result?.totalParticipants ?? 0;
    },

    async findForUser(userId, experienceId, session) {
        return BookingModel.findOne({ user: userId, experience: experienceId }).session(session).lean();
    },

    async hasBookings(experienceId, session) {
        return Boolean(await BookingModel.exists({ experience: experienceId }).session(session));
    }
};

export default BookingMongoRepository;
