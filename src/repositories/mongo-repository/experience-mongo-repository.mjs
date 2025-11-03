import Experience from '../../model/experience.mjs';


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
                .populate('creator', 'name email')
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
                .populate('creator', 'name email');
        } catch (error) {
            throw error;
        }
    },

    // UPDATE
    async update(id, data) {
        try {
            return await Experience.findByIdAndUpdate(id, data, { 
                new: true,
                runValidators: true
            })
            .populate('category', 'name icon description')
            .populate('creator', 'name email');
        } catch (error) {
            throw error;
        }
    },

    // ...existing code...
    // OBTENER EXPERIENCIAS POR USUARIO (CREADOR)
    async getByUserId(userId) {
        try {
            return await Experience.find({ creator: userId })
                .populate('category', 'name icon description')
                .populate('creator', 'name email')
                .sort({ createdAt: -1 });
        } catch (error) {
            throw error;
        }
    },
    // DELETE
    async delete(id) {
        try {
            return await Experience.findByIdAndDelete(id);
        } catch (error) {
            throw error;
        }
    },  // ✅ COMA AGREGADA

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