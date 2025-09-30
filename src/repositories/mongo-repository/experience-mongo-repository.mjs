import Experience from '../../model/experience.mjs';

const ExperienceMongoRepository = {
    // ✅ CREATE (ya tienes - mejorar error handling)
    async createExperience(data) {
        try {
            const experience = new Experience(data);
            return await experience.save();
        } catch (error) {
            console.log('Error creating experience: ' + error.message);
            throw error; // ✅ AGREGAR ESTO
        }
    },

    // ✅ AGREGAR - READ ALL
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

    // ✅ AGREGAR - READ BY ID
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

    // ✅ AGREGAR - UPDATE
    async update(id, data) {
        try {
            console.log('🔄 Actualizando experiencia ID:', id);
            return await Experience.findByIdAndUpdate(id, data, { 
                new: true, // Devolver documento actualizado
                runValidators: true // Ejecutar validaciones de schema
            })
            .populate('category', 'name icon description')
            .populate('creator', 'name email');
        } catch (error) {
            console.log('Error updating experience:', error.message);
            throw error;
        }
    },

    // ✅ AGREGAR - DELETE
    async delete(id) {
        try {
            console.log('🗑️ Eliminando experiencia ID:', id);
            return await Experience.findByIdAndDelete(id);
        } catch (error) {
            console.log('Error deleting experience:', error.message);
            throw error;
        }
    }
};

export default ExperienceMongoRepository;