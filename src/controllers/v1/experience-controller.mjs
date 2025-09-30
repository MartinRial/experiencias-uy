import experienceRepository from "../../repositories/experience-repository.mjs";

export const createExperience = async (req, res) => {
    try {
        const experience = await experienceRepository.createExperience(req.body);
        return res.status(201).json(experience);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const getAllExperiences = async (req, res) => {
    try {
        console.log('🔄 Obteniendo todas las experiencias...');
        
        const experiences = await experienceRepository.getAll();
        
        return res.status(200).json({
            success: true,
            message: 'Experiencias obtenidas exitosamente',
            data: experiences,
            count: experiences.length
        });
        
    } catch (error) {
        console.error('Error getting experiences:', error.message);
        return res.status(500).json({ 
            success: false,
            error: error.message 
        });
    }
};

export const getExperienceById = async (req, res) => {
    try {
        const { id } = req.params;
        console.log('🔄 Obteniendo experiencia por ID:', id);
        
        // ✅ Validar formato de ObjectId antes de consultar
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'ID debe ser un ObjectId válido de MongoDB (24 caracteres hexadecimales)'
            });
        }
        
        const experience = await experienceRepository.getById(id);
        
        if (!experience) {
            return res.status(404).json({
                success: false,
                message: 'Experiencia no encontrada'
            });
        }
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia obtenida exitosamente',
            data: experience
        });
        
    } catch (error) {
        console.error('Error getting experience by ID:', error.message);
        
        // ✅ Manejo específico de errores de MongoDB
        if (error.name === 'CastError') {
            return res.status(400).json({
                success: false,
                message: 'ID inválido. Debe ser un ObjectId de MongoDB válido'
            });
        }
        
        return res.status(500).json({ 
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};


// ✅ UPDATE - Actualizar experiencia
export const updateExperience = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        
        console.log('🔄 Actualizando experiencia:', id);
        console.log('👤 Usuario:', userId);
        
        // Verificar que la experiencia existe
        const experience = await experienceRepository.getById(id);
        if (!experience) {
            return res.status(404).json({
                success: false,
                message: 'Experiencia no encontrada'
            });
        }
        
        // ✅ AGREGAR LOGS PARA VER LA COMPARACIÓN:
        console.log('👤 req.user.id:', userId);
        console.log('👤 Tipo de req.user.id:', typeof userId);
        console.log('🏗️ experience.creator:', experience.creator);
        console.log('🏗️ experience.creator._id:', experience.creator._id);
        console.log('🏗️ experience.creator._id.toString():', experience.creator._id.toString());
        console.log('⚖️ Comparación ===:', experience.creator._id.toString() === userId.toString());
        
        // ✅ CORREGIR - Usar experience.creator._id en lugar de experience.creator
        if (experience.creator._id.toString() !== userId.toString()) {
            console.log('❌ ACCESO DENEGADO - IDs no coinciden');
            return res.status(403).json({
                success: false,
                message: 'No tienes permisos para modificar esta experiencia'
            });
        }
        
        console.log('✅ ACCESO PERMITIDO - Usuario es el creador');
        
        // Actualizar
        const updatedExperience = await experienceRepository.update(id, req.body);
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia actualizada exitosamente',
            data: updatedExperience
        });
        
    } catch (error) {
        console.error('Error updating experience:', error.message);
        return res.status(500).json({ 
            success: false,
            error: error.message 
        });
    }
};


// ✅ DELETE - Eliminar experiencia  
export const deleteExperience = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        
        console.log('🔄 Eliminando experiencia:', id);
        console.log('👤 Usuario:', userId);
        
        // Verificar que la experiencia existe
        const experience = await experienceRepository.getById(id);
        if (!experience) {
            return res.status(404).json({
                success: false,
                message: 'Experiencia no encontrada'
            });
        }
        
        // ✅ CORREGIR - Usar experience.creator._id
        if (experience.creator._id.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permisos para eliminar esta experiencia'
            });
        }
        
        // Eliminar
        await experienceRepository.delete(id);
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia eliminada exitosamente'
        });
        
    } catch (error) {
        console.error('Error deleting experience:', error.message);
        return res.status(500).json({ 
            success: false,
            error: error.message 
        });
    }
};