import Experience from '../../model/experience.mjs';

const ExperienceMongoRepository = {
    // CREATE
    async createExperience(data) {
        try {
            const experience = new Experience(data);
            return await experience.save();
        } catch (error) {
            console.log('Error creating experience: ' + error.message);
            throw error;
        }
    },

    // READ ALL
    async getAll() {
        try {
            console.log('📋 Obteniendo todas las experiencias...');
            return await Experience.find()
                .populate('category', 'name icon description')
                .populate('creator', 'name email')
                .sort({ createdAt: -1 });
        } catch (error) {
            console.log('Error getting all experiences:', error.message);
            throw error;
        }
    },

    // READ BY ID
    async getById(id) {
        try {
            console.log('🔍 Buscando experiencia por ID:', id);
            return await Experience.findById(id)
                .populate('category', 'name icon description')
                .populate('creator', 'name email');
        } catch (error) {
            console.log('Error getting experience by ID:', error.message);
            throw error;
        }
    },

    // UPDATE
    async update(id, data) {
        try {
            console.log('🔄 Actualizando experiencia ID:', id);
            return await Experience.findByIdAndUpdate(id, data, { 
                new: true,
                runValidators: true
            })
            .populate('category', 'name icon description')
            .populate('creator', 'name email');
        } catch (error) {
            console.log('Error updating experience:', error.message);
            throw error;
        }
    },

    // DELETE
    async delete(id) {
        try {
            console.log('🗑️ Eliminando experiencia ID:', id);
            return await Experience.findByIdAndDelete(id);
        } catch (error) {
            console.log('Error deleting experience:', error.message);
            throw error;
        }
    },  // ✅ COMA AGREGADA

    // ✅ COUNT BY CREATOR - DENTRO DEL OBJETO
    async countByCreator(creatorId) {
        try {
            console.log(`🔢 Contando experiencias del creador: ${creatorId}`);
            return await Experience.countDocuments({ creator: creatorId });
        } catch (error) {
            console.log('Error counting experiences by creator:', error.message);
            throw error;
        }
    }  
};

export default ExperienceMongoRepository;