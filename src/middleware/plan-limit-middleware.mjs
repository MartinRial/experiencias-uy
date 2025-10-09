import experienceRepository from "../repositories/experience-repository.mjs";
import { createError } from "../error/error-utils.mjs";

export const checkExperienceLimit = async (req, res, next) => {
    try {
        
        const userId = req.user.id;
        const userPlan = req.user.plan;
        
        
        // ✅ USUARIOS PREMIUM = ILIMITADAS
        if (userPlan === 'premium') {
            return next();
        }
        
        // ✅ USUARIOS PLUS = MÁXIMO 10
        if (userPlan === 'plus') {
            
            // Contar experiencias existentes del usuario
            const experienceCount = await experienceRepository.countByCreator(userId);
            
            if (experienceCount >= 10) {
                
                // ✅ USAR createError Y next(error):
                const error = createError(
                    'Has alcanzado el límite de 10 experiencias para usuarios plus. Actualiza a premium para experiencias ilimitadas.',
                    403
                );
                
                // ✅ AGREGAR PROPIEDADES EXTRA AL ERROR:
                error.currentCount = experienceCount;
                error.maxAllowed = 10;
                error.suggestions = [
                    "Actualiza a premium para experiencias ilimitadas",
                    "Elimina alguna experiencia existente para liberar espacio"
                ];
                error.actions = {
                    upgrade: "PATCH /api/v1/users/update-plan",
                    listMine: `GET /api/v1/experiences?creator=${userId}`,
                    delete: "DELETE /api/v1/experiences/:id"
                };
                
                throw error;  // ✅ VA AL ERROR HANDLER
            }
            
            return next();
        }
        
        // ❌ Plan no reconocido
        throw createError(`Plan de usuario no válido: ${userPlan}`, 400);
        
    } catch (error) {
        next(error);  // ✅ USAR EL ERROR HANDLER
    }
};