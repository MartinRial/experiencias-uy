import { Types } from 'mongoose';
import BookingModel from '../../model/booking.mjs';

const BookingMongoRepository = {
    async createBooking(bookingData) {
        const booking = new BookingModel(bookingData);
        return await booking.save();
    },

    async getBookingById(id) {
        return await BookingModel.findById(id)
            .populate('user', 'name email')
            .populate('experience', 'title location date price capacity');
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

    async cancelBooking(bookingId, userId) {
        return BookingModel.findOneAndUpdate(
            { _id: bookingId, user: userId, status: 'confirmed' },
            { $set: { status: 'cancelled' } },
            { returnDocument: 'after' }
        );
    },

    async countConfirmedParticipants(experienceId) {
        const [result] = await BookingModel.aggregate([
            { $match: { experience: new Types.ObjectId(experienceId), status: 'confirmed' } },
            { $group: { _id: null, totalParticipants: { $sum: '$numberOfParticipants' } } }
        ]);
        return result?.totalParticipants ?? 0;
    },

    async existsBooking(userId, experienceId) {
        const booking = await BookingModel.findOne({
            user: userId,
            experience: experienceId,
            status: 'confirmed'
        });
        return !!booking;
    }
};

export default BookingMongoRepository;
