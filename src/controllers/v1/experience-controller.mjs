import experienceRepository from "../../repositories/experience-repository.mjs";
import * as bookingService from "../../services/booking-service.mjs";
import { saveWithImages } from "../../services/image-service.mjs";
import { deleteValue } from "../../services/redis-service.mjs";
import { createError } from "../../error/error-utils.mjs";
import userRepository from "../../repositories/user-repository.mjs";

function withAvailability({ occupancy = 0, ...experience }, now = Date.now()) {
    const isExpired = new Date(experience.date).getTime() <= now;
    const availableSpots = isExpired ? 0 : Math.max(0, Math.floor(experience.capacity - occupancy));
    return { ...experience, availableSpots, isAvailable: availableSpots > 0, isExpired };
}

async function readExperiences(viewerId, filter) {
    const rows = await experienceRepository.findWithOccupancy(viewerId, filter);
    const now = Date.now();
    return rows.map(row => withAvailability(row, now));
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

    await deleteValue(`user:${userId}:experience_count`);

    //  Responder
    return res.status(201).json({
      success: true,
      message: "Experiencia creada exitosamente",
      data: withAvailability(experience.toObject?.() ?? experience),
    });
  } catch (error) {
    next(error);
  }
};


export const getAllExperiences = async (req, res) => {
    const experiences = await readExperiences(req.user.id);
    res.set('Cache-Control', 'no-store').json({ success: true, source: 'database', experiences });
};

export const getExperienceById = async (req, res) => {
    const { id } = req.params;
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
        throw createError('ID debe ser un ObjectId válido de MongoDB (24 caracteres hexadecimales)', 400);
    }

    const [experience] = await readExperiences(req.user.id, { id });
    if (!experience) throw createError('Experiencia no encontrada', 404);
    res.set('Cache-Control', 'no-store').json({
        success: true,
        source: 'database',
        message: 'Experiencia obtenida exitosamente',
        data: experience
    });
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
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia actualizada exitosamente',
            data: withAvailability(updatedExperience)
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
        
        await deleteValue(`user:${userId}:experience_count`);
        
        return res.status(200).json({
            success: true,
            message: 'Experiencia eliminada exitosamente'
        });
        
    } catch (error) {
        next(error);
    }
}
export const getExperiencesByUser = async (req, res) => {
    const { userId } = req.params;
    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
        throw createError('El ID de usuario no es válido. Debe ser un ObjectId de MongoDB.', 400);
    }

    const experiences = await readExperiences(req.user.id, { creatorId: userId });
    res.set('Cache-Control', 'no-store').json({ success: true, source: 'database', experiences });
};
