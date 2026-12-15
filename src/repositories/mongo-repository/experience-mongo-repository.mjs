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

    // UPDATE
    async update(id, creatorId, data) {
        const changes = Object.fromEntries(
            Object.entries(data).filter(([field]) => editableFields.includes(field))
        );
        return Experience.findOneAndUpdate(
            { _id: id, creator: creatorId },
            { $set: changes },
            { returnDocument: 'after', runValidators: true }
        )
            .populate('category', 'name icon description')
            .populate('creator', 'name');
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
    async delete(id, creatorId) {
        return Experience.findOneAndDelete({ _id: id, creator: creatorId });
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