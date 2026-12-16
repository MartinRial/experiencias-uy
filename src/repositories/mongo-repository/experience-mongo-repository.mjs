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

    // READ ALL
    async getAll() {
        try {
            return await Experience.find()
                .populate('category', 'name icon description')
                .populate('creator', 'name')
                .sort({ createdAt: -1 });
        } catch (error) {
            throw error;
        }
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
            .populate({ path: 'creator', select: 'name', ordered: true });
    },

    // ...existing code...
    // OBTENER EXPERIENCIAS POR USUARIO (CREADOR)
    async getByUserId(userId) {
        try {
            return await Experience.find({ creator: userId })
                .populate('category', 'name icon description')
                .populate('creator', 'name')
                .sort({ createdAt: -1 });
        } catch (error) {
            throw error;
        }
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

export const getByUserId = async (userId) => {
  try {
    return await Experience.find({ creator: userId })
      .populate("category")
      .sort({ createdAt: -1 });
  } catch (error) {
    throw error;
  }
};

export default ExperienceMongoRepository;
