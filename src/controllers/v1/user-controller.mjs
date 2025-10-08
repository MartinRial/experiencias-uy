import userRepository from "../../repositories/user-repository.mjs";

export const updatePlan = async (req, res) => {
    try {
        console.log('🚀 Iniciando upgrade de plan...');
        
        // ✅ OBTENER ID DEL TOKEN JWT (no de params)
        const userId = req.user.id;
        console.log(`👤 Usuario solicitando upgrade: ${userId}`);
        
        // ✅ 1. BUSCAR USUARIO ACTUAL
        const user = await userRepository.findUserById(userId);
        if (!user) {
            console.log('❌ Usuario no encontrado');
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }
        
        console.log(`📊 Plan actual del usuario: ${user.plan}`);
        
        // ✅ 2. VERIFICAR QUE ESTÉ EN PLAN 'PLUS' (según letra)
        if (user.plan !== 'plus') {
            console.log('❌ Usuario no está en plan plus');
            return res.status(400).json({
                success: false,
                message: 'Solo usuarios con plan plus pueden actualizar a premium',
                currentPlan: user.plan,
                hint: 'Este usuario ya tiene plan premium o un plan inválido'
            });
        }
        
        // ✅ 3. ACTUALIZAR A PREMIUM (fijo, según letra)
        console.log('⬆️ Actualizando plan a premium...');
        const updatedUser = await userRepository.updateUserPlan(userId, 'premium');
        
        if (!updatedUser) {
            console.log('❌ Error actualizando usuario');
            return res.status(500).json({
                success: false,
                message: 'Error interno al actualizar el plan'
            });
        }
        
        console.log('✅ Upgrade completado exitosamente');
        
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
        console.error('💥 Error en upgrade de plan:', error.message);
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
        console.log(`🔍 Obteniendo perfil para usuario ID: ${userId}`);
        const user = await userRepository.findUserById(userId);
        if (!user) {
            console.log('❌ Usuario no encontrado');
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
        console.error('💥 Error al obtener perfil de usuario:', error.message);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: error.message
        });
    }
};