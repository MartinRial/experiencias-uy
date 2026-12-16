import experienceRepository from "../repositories/experience-repository.mjs";
import userRepository from "../repositories/user-repository.mjs";
import { createError } from "../error/error-utils.mjs";

export const checkExperienceLimit = async (req, res, next) => {
    const userId = req.user.id;
    const user = await userRepository.getById(userId, "plan");
    if (!user || !["plus", "premium"].includes(user.plan)) {
        throw createError("Creador o plan no válido", 403);
    }
    if (user.plan === "plus" && (await experienceRepository.countByCreator(userId)) >= 10) {
        throw createError("Has alcanzado el límite de 10 experiencias del plan Plus.", 403);
    }
    next();
};
