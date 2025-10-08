import experienceRepository from "../../repositories/experience-repository.mjs";
import { getValue, setValue, deleteValue } from "../../services/redis-service.mjs";
import { createError } from "../../error/error-utils.mjs";

export const createExperience = async (req, res, next) => {
    try {
        const experience = await experienceRepository.createExperience(req.body);
        
        // ✅ INVALIDAR CACHE AL CREAR NUEVA EXPERIENCIA
        await deleteValue('experiences:all');
        await deleteValue(`user:${req.user.id}:experience_count`);
        
        return res.status(201).json({
            success: true,
            message: 'Experiencia creada exitosamente',
            data: experience
        });
    } catch (error) {
        next(error);
    }
};

export const getAllExperiences = async (req, res, next) => {
    try {
        // ✅ INTENTAR DESDE CACHE PRIMERO
        const cacheKey = 'experiences:all';
        const cachedExperiences = await getValue(cacheKey);
        
        if (cachedExperiences) {
            console.log('📋 Experiencias obtenidas desde cache');
            return res.json({
                success: true,
                source: 'cache',
                experiences: cachedExperiences
            });
        }
        
        // ❌ NO HAY CACHE - CONSULTAR BD
        console.log('🔍 Consultando experiencias en BD...');
        const experiences = await experienceRepository.getAll();
        
        // ✅ GUARDAR EN CACHE POR 5 MINUTOS
        await setValue(cacheKey, experiences, 300);
        
        res.json({
            success: true,
            source: 'database',
            experiences: experiences
        });
        
    } catch (error) {
        next(error);
    }
};

export const getExperienceById = async (req, res, next) => {
    try {
        const { id } = req.params;
        console.log('🔄 Obteniendo experiencia por ID:', id);
        
        // ✅ VALIDAR OBJECTID FORMAT
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            throw createError('ID debe ser un ObjectId válido de MongoDB (24 caracteres hexadecimales)', 400);
        }
        
        // ✅ CACHE INDIVIDUAL POR EXPERIENCIA
        const cacheKey = `experience:${id}`;
        const cachedExperience = await getValue(cacheKey);
        
        if (cachedExperience) {
            console.log('📋 Experiencia obtenida desde cache');
            return res.status(200).json({
                success: true,
                source: 'cache',
                message: 'Experiencia obtenida exitosamente',
                data: cachedExperience
            });
        }
        
        const experience = await experienceRepository.getById(id);
        
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }
        
        // ✅ GUARDAR EN CACHE POR 10 MINUTOS
        await setValue(cacheKey, experience, 600);
        
        return res.status(200).json({
            success: true,
            source: 'database',
            message: 'Experiencia obtenida exitosamente',
            data: experience
        });
        
    } catch (error) {
        // ✅ MANEJO ESPECÍFICO DE CastError (Mongoose)
        if (error.name === 'CastError') {
            return next(createError('ID inválido. Debe ser un ObjectId de MongoDB válido', 400));
        }
        
        next(error);
    }
};

export const updateExperience = async (req, res, next) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        
        console.log('🔄 Actualizando experiencia:', id);
        console.log('👤 Usuario:', userId);
        
        // Verificar que la experiencia existe
        const experience = await experienceRepository.getById(id);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }
        
        // Verificar ownership
        if (experience.creator._id.toString() !== userId.toString()) {
            console.log('❌ ACCESO DENEGADO - IDs no coinciden');
            throw createError('No tienes permisos para modificar esta experiencia', 403);
        }
         
        console.log('✅ ACCESO PERMITIDO - Usuario es el creador');
        
        // Actualizar
        const updatedExperience = await experienceRepository.update(id, req.body);
        
        // ✅ INVALIDAR CACHE AL ACTUALIZAR
        await deleteValue('experiences:all');
        await deleteValue(`experience:${id}`);
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia actualizada exitosamente',
            data: updatedExperience
        });
        
    } catch (error) {
        next(error);
    }
};

export const deleteExperience = async (req, res, next) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        
        console.log('🔄 Eliminando experiencia:', id);
        console.log('👤 Usuario:', userId);
        
        // Verificar que la experiencia existe
        const experience = await experienceRepository.getById(id);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }
        
        // Verificar ownership
        if (experience.creator._id.toString() !== userId.toString()) {
            throw createError('No tienes permisos para eliminar esta experiencia', 403);
        }
        
        // Eliminar
        await experienceRepository.delete(id);
        
        // ✅ INVALIDAR CACHE AL ELIMINAR
        await deleteValue('experiences:all');
        await deleteValue(`experience:${id}`);
        await deleteValue(`user:${userId}:experience_count`);
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia eliminada exitosamente'
        });
        
    } catch (error) {
        next(error);
    }
};