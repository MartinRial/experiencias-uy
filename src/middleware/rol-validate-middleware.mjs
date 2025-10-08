export const validateRoleMiddleware = (...allowedRoles) => {
    return (req, res, next) => {
        console.log('🔍 Validando roles permitidos:', allowedRoles);
        console.log('👤 Usuario actual:', req.user?.email || 'Sin email');
        
        if (!req.user) {
            console.log('❌ No hay usuario en req.user');
            return res.status(401).json({ 
                success: false,
                message: "Token requerido. Debes estar logueado." 
            });
        }

        console.log('🎭 Rol del usuario:', req.user.role);
        
        const userRole = req.user.role;
        const hasRole = allowedRoles.includes(userRole);
        
        if (!hasRole) {
            console.log(`❌ Acceso denegado. Rol requerido: [${allowedRoles.join(', ')}], Usuario tiene: ${userRole}`);
            return res.status(403).json({ 
                success: false,
                message: `Acceso denegado. Se requiere rol: ${allowedRoles.join(' o ')}.` 
            });
        }
        
        console.log('✅ Validación de rol exitosa');
        next();
    };
};

// ✅ HELPERS CORREGIDOS (solo roles que existen)
export const requireCreator = validateRoleMiddleware('creator');
export const requireUser = validateRoleMiddleware('user');  // ← CAMBIO: solo 'user'
export const requireAnyRole = validateRoleMiddleware('creator', 'user');  // ← SIN 'admin'

