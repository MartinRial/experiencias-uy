import userRepository from "../../repositories/user-repository.mjs";
import { createSession } from "../../services/session-service.mjs";
import { createError } from "../../error/error-utils.mjs";

export const updatePlan = async (req, res) => {
    const updated = await userRepository.updateUserPlan(req.user.id);
    if (!updated) throw createError("Solo los creadores con plan Plus pueden actualizar a Premium", 400);

    const { token, user } = createSession(updated);
    res.json({
        success: true,
        message: "Plan actualizado exitosamente a premium",
        token,
        user: { ...user, updatedAt: updated.updatedAt }
    });
};

export const getProfile = async (req, res) => {
    const user = await userRepository.findUserById(req.user.id);
    if (!user) throw createError("Usuario no encontrado", 404);
    res.json({ success: true, user });
};
