import userRepository from "../../repositories/user-repository.mjs";

export const updatePlan = async (req, res) => {
    try {
        
        // ✅ OBTENER ID DEL TOKEN JWT (no de params)
        const userId = req.user.id;
        
        // ✅ 1. BUSCAR USUARIO ACTUAL
        const user = await userRepository.findUserById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }
        
        
        // ✅ 2. VERIFICAR QUE ESTÉ EN PLAN 'PLUS' (según letra)
        if (user.plan !== 'plus') {
            return res.status(400).json({
                success: false,
                message: 'Solo usuarios con plan plus pueden actualizar a premium',
                currentPlan: user.plan,
                hint: 'Este usuario ya tiene plan premium o un plan inválido'
            });
        }
        
        // ✅ 3. ACTUALIZAR A PREMIUM (fijo, según letra)
        const updatedUser = await userRepository.updateUserPlan(userId, 'premium');
        
        if (!updatedUser) {
            return res.status(500).json({
                success: false,
                message: 'Error interno al actualizar el plan'
            });
        }
        
        
        // ✅ 4. RESPUESTA EXITOSA
        res.json({
            success: true,
            message: 'Plan actualizado exitosamente a premium',
            user: {
                id: updatedUser._id,
                name: updatedUser.name,
                email: updatedUser.email,
                role: updatedUser.role,
                plan: updatedUser.plan,  // Ahora será 'premium'
                updatedAt: updatedUser.updatedAt
            }
        });
        
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: error.message
        });
    }
};


// OBTENER PERFIL DEL USUARIO (sin password)
export const getProfile = async (req, res) => {
    try {
        const userId = req.user.id; // ID del usuario autenticado desde el token
        const user = await userRepository.findUserById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }
        // Eliminar el campo de contraseña antes de enviar la respuesta
        const { password, ...userProfile } = user.toObject();
        res.json({
            success: true,
            user: userProfile
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: error.message
        });
    }
};