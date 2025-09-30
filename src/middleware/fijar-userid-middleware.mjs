export const fijarUserId = (req, res, next) => {
    try {
        console.log('🔄 fijarUserId ejecutándose...');
        console.log('📝 req.user:', req.user);
        console.log('📝 req.body antes:', req.body);
        
        if (req.user && req.user.id) {
            req.body.userId = req.user.id;
            req.body.creator = req.user.id;  // ✅ ASEGURAR QUE ESTA LÍNEA EXISTA
            
            console.log('✅ Body después de fijar:', req.body);
        } else {
            console.log('❌ req.user no encontrado');
        }
        
        next();
    } catch (error) {
        console.error('Error en fijarUserId:', error);
        return res.status(500).json({
            success: false,
            message: 'Error interno'
        });
    }
};