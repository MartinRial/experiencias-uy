import experienceRepository from "../../repositories/experience-repository.mjs";
import * as bookingService from "../../services/booking-service.mjs";
import { saveWithImages } from "../../services/image-service.mjs";
import { getValue, setValue, deleteValue } from "../../services/redis-service.mjs";
import { createError } from "../../error/error-utils.mjs";

import userRepository from "../../repositories/user-repository.mjs"; // ← Importa el repo de usuarios

// Las entradas anteriores pueden contener el correo del creador.
const allExperiencesKey = "experiences:v2:all";
const experienceKey = (id) => `experiences:v2:item:${id}`;
const userExperiencesKey = (userId) => `experiences:v2:user:${userId}`;

// Redis devuelve objetos planos, fuera de la proyección de Mongoose.
function publicCachedExperience(experience) {
    const { creator } = experience;
    if (!creator || typeof creator !== "object") return experience;
    return { ...experience, creator: { _id: creator._id, name: creator.name } };
}

export const createExperience = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const user = await userRepository.getById(userId, "plan");
    if (!user) throw createError("Creador no encontrado", 403);

    if (user.plan === "plus" && (await experienceRepository.countByCreator(userId)) >= 10) {
      return res.status(400).json({
        success: false,
        message:
          "Has alcanzado el límite de 10 experiencias para usuarios plus. Actualiza a premium para experiencias ilimitadas.",
      });
    }

    //  Agregar el creador al body antes de guardar
    const experienceData = {
      ...req.body,
      creator: userId, //  aquí se asocia la experiencia al usuario logueado
    };

    //  Crear experiencia
    const experience = await saveWithImages(userId, experienceData.images, [], () =>
      experienceRepository.createExperience(experienceData)
    );

    //  Invalidar cache
    await deleteValue(allExperiencesKey);
    await deleteValue(userExperiencesKey(userId));
    await deleteValue(`user:${userId}:experience_count`);

    //  Responder
    return res.status(201).json({
      success: true,
      message: "Experiencia creada exitosamente",
      data: experience,
    });
  } catch (error) {
    next(error);
  }
};


export const getAllExperiences = async (req, res, next) => {
    try {
        //  INTENTAR DESDE CACHE PRIMERO
        const cacheKey = allExperiencesKey;
        const cachedExperiences = await getValue(cacheKey);
        
        if (cachedExperiences) {
            return res.json({
                success: true,
                source: 'cache',
                experiences: cachedExperiences.map(publicCachedExperience)
            });
        }
        
        //  NO HAY CACHE - CONSULTAR BD
        const experiences = await experienceRepository.getAll();
        
        //  GUARDAR EN CACHE POR 5 MINUTOS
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
        
        //  VALIDAR OBJECTID FORMAT
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            throw createError('ID debe ser un ObjectId válido de MongoDB (24 caracteres hexadecimales)', 400);
        }
        
        //  CACHE INDIVIDUAL POR EXPERIENCIA
        const cacheKey = experienceKey(id);
        const cachedExperience = await getValue(cacheKey);
        
        if (cachedExperience) {
            return res.status(200).json({
                success: true,
                source: 'cache',
                message: 'Experiencia obtenida exitosamente',
                data: publicCachedExperience(cachedExperience)
            });
        }
        
        const experience = await experienceRepository.getById(id);
        
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }
        
        //  GUARDAR EN CACHE POR 10 MINUTOS
        await setValue(cacheKey, experience, 600);
        
        return res.status(200).json({
            success: true,
            source: 'database',
            message: 'Experiencia obtenida exitosamente',
            data: experience
        });
        
    } catch (error) {
        //  MANEJO ESPECÍFICO DE CastError (Mongoose)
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
        
        // Verificar que la experiencia existe
        const experience = await experienceRepository.getById(id);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }
        
        // Verificar ownership
        if (experience.creator?._id?.toString() !== userId.toString()) {
            throw createError('No tienes permisos para modificar esta experiencia', 403);
        }

        const updatedExperience = await saveWithImages(userId, req.body.images, experience.images, () =>
            bookingService.updateExperience(id, userId, req.body)
        );
        if (!updatedExperience) {
            throw createError('Experiencia no encontrada o no te pertenece', 404);
        }
        
        //  INVALIDAR CACHE AL ACTUALIZAR
        await deleteValue(allExperiencesKey);
        await deleteValue(experienceKey(id));
        await deleteValue(userExperiencesKey(userId));
        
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
        
       
        
        // Verificar que la experiencia existe
        const experience = await experienceRepository.getById(id);
        if (!experience) {
            throw createError('Experiencia no encontrada', 404);
        }
        
        // Verificar ownership
        if (experience.creator?._id?.toString() !== userId.toString()) {
            throw createError('No tienes permisos para eliminar esta experiencia', 403);
        }
        
        // Eliminar
        const deletedExperience = await bookingService.deleteExperience(id, userId);
        if (!deletedExperience) {
            throw createError('Experiencia no encontrada o no te pertenece', 404);
        }
        
        //  INVALIDAR CACHE AL ELIMINAR
        await deleteValue(allExperiencesKey);
        await deleteValue(experienceKey(id));
        await deleteValue(userExperiencesKey(userId));
        await deleteValue(`user:${userId}:experience_count`);
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia eliminada exitosamente'
        });
        
    } catch (error) {
        next(error);
    }
}
export const getExperiencesByUser = async (req, res, next) => {
  try {
    const { userId } = req.params;

    //  Validar formato de ObjectId (24 hex chars)
    if (!userId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: "El ID de usuario no es válido. Debe ser un ObjectId de MongoDB.",
      });
    }

    //  Intentar desde cache
    const cacheKey = userExperiencesKey(userId);
    const cached = await getValue(cacheKey);
    if (cached) {
      return res.status(200).json({
        success: true,
        source: "cache",
        experiences: cached.map(publicCachedExperience),
      });
    }

    //  Consultar base de datos
    const experiences = await experienceRepository.getByUserId(userId);

    //  Guardar en cache (5 min)
    await setValue(cacheKey, experiences, 300);

    return res.status(200).json({
      success: true,
      source: "database",
      experiences,
    });
  } catch (error) {
    console.error("Error en getExperiencesByUser:", error);
    next(error);
  }
};
