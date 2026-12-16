import { Types } from 'mongoose';
import Booking from '../../model/booking.mjs';
import Experience from '../../model/experience.mjs';

const editableFields = [
    'title', 'description', 'location', 'geo', 'date', 'price', 'capacity', 'category', 'images'
];

const ExperienceMongoRepository = {
    // CREATE
    async createExperience(data) {
        try {
            const experience = new Experience(data);
            return await experience.save();
        } catch (error) {
            throw error;
        }
    },

    async findWithOccupancy(viewerId, { id, creatorId } = {}) {
        const match = {};
        if (id) match._id = new Types.ObjectId(id);
        if (creatorId) match.creator = new Types.ObjectId(creatorId);

        // Leer la capacidad y las reservas en el mismo instante, incluso durante una edición.
        const rows = await Experience.aggregate([
            { $match: match },
            { $sort: { createdAt: -1 } },
            {
                $lookup: {
                    from: Booking.collection.name,
                    localField: '_id',
                    foreignField: 'experience',
                    pipeline: [
                        { $match: { status: 'confirmed' } },
                        {
                            $group: {
                                _id: null,
                                total: { $sum: '$numberOfParticipants' },
                                mine: { $max: { $eq: ['$user', new Types.ObjectId(viewerId)] } }
                            }
                        }
                    ],
                    as: 'occupancy'
                }
            },
            {
                $set: {
                    occupancy: { $ifNull: [{ $first: '$occupancy.total' }, 0] },
                    hasConfirmedBooking: { $ifNull: [{ $first: '$occupancy.mine' }, false] }
                }
            }
        ]).readConcern('snapshot');

        return Experience.populate(rows, [
            { path: 'category', select: 'name icon description' },
            { path: 'creator', select: 'name' }
        ]);
    },

    // READ BY ID
    async getById(id) {
        try {
            return await Experience.findById(id)
                .populate('category', 'name icon description')
                .populate('creator', 'name');
        } catch (error) {
            throw error;
        }
    },

    async lockForBooking(id, session) {
        // Una escritura real fuerza el conflicto entre reservas de la misma experiencia.
        return Experience.findByIdAndUpdate(id, { $inc: { __v: 1 } }, {
            session, timestamps: false, returnDocument: 'after'
        }).select('creator capacity date price').lean();
    },

    async update(id, creatorId, data, session) {
        const changes = Object.fromEntries(
            Object.entries(data).filter(([field]) => editableFields.includes(field))
        );
        return Experience.findOneAndUpdate(
            { _id: id, creator: creatorId },
            { $set: changes },
            { session, returnDocument: 'after', runValidators: true }
        )
            .populate({ path: 'category', select: 'name icon description', ordered: true })
            .populate({ path: 'creator', select: 'name', ordered: true })
            .lean();
    },

    // DELETE
    async delete(id, creatorId, session) {
        return Experience.findOneAndDelete({ _id: id, creator: creatorId }, { session });
    },

    // El ID validado identifica el archivo incluso si varía la versión o la extensión de la URL.
    async usesImage(publicId) {
        return Boolean(await Experience.exists({ images: new RegExp(`/${publicId}(?:[.?#]|$)`) }));
    },

    // ✅ COUNT BY CREATOR - DENTRO DEL OBJETO
    async countByCreator(creatorId) {
        try {
            return await Experience.countDocuments({ creator: creatorId });
        } catch (error) {
            throw error;
        }
    }  
}

export default ExperienceMongoRepository;
