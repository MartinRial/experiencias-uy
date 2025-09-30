// ✅ FUNCIÓN 1: Validar que esté logueado (cualquier rol)
export const requireAuth = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: "Token requerido. Debes estar logueado."
        });
    }
    next();
};

export const requireCreator = (req, res, next) => {
    console.log('🔍 Validando rol creator...');
    console.log('👤 req.user completo:', JSON.stringify(req.user, null, 2));
    console.log('🎭 req.user.role:', req.user?.role);
    console.log('📧 req.user.email:', req.user?.email);
    
    if (!req.user) {
        console.log('❌ NO HAY USUARIO EN req.user');
        return res.status(401).json({
            success: false,
            message: "Token requerido. Debes estar logueado."
        });
    }

    if (req.user.role !== 'creator') {
        console.log('❌ ROL INCORRECTO. Esperado: creator, Recibido:', req.user.role);
        return res.status(403).json({
            success: false,
            message: "Acceso denegado. Se requiere rol 'creator'."
        });
    }

    console.log('✅ Rol creator validado correctamente');
    next();
};