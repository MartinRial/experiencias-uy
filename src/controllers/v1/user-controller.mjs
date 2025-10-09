import userRepository from "../../repositories/user-repository.mjs";
import jwt from "jsonwebtoken";

export const updatePlan = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await userRepository.findUserById(userId);
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }
        
        if (user.plan !== 'plus') {
            return res.status(400).json({
                success: false,
                message: 'Solo usuarios con plan plus pueden actualizar a premium',
                currentPlan: user.plan
            });
        }
        
        const updatedUser = await userRepository.updateUserPlan(userId, 'premium');
        
        if (!updatedUser) {
            return res.status(500).json({
                success: false,
                message: 'Error interno al actualizar el plan'
            });
        }
        
        // 🔥 GENERAR NUEVO TOKEN CON PLAN ACTUALIZADO
        const newToken = jwt.sign(
            { 
                id: updatedUser._id, 
                email: updatedUser.email, 
                role: updatedUser.role,
                plan: updatedUser.plan // ← Ahora 'premium'
            },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.json({
            success: true,
            message: 'Plan actualizado exitosamente a premium',
            token: newToken, // ← Devuelve el nuevo token
            user: {
                id: updatedUser._id,
                name: updatedUser.name,
                email: updatedUser.email,
                role: updatedUser.role,
                plan: updatedUser.plan,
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