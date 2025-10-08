import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET;

export const authMiddleware = (req, res, next) => {
    console.log('🔓 INICIANDO authMiddleware...');
    
    const authHeader = req.headers.authorization;
    console.log('📋 Authorization header:', authHeader ? 'PRESENTE' : 'AUSENTE');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        console.log('❌ NO HAY TOKEN EN HEADER');
        return res.status(401).json({
            success: false,
            message: "Token requerido"
        });
    }

    const token = authHeader.substring(7);
    console.log('🔑 Token extraído (primeros 20 chars):', token.substring(0, 20) + '...');
    
    try {
        const decoded = jwt.verify(token, SECRET);
        console.log('🔓 Token decodificado en authMiddleware:', JSON.stringify(decoded, null, 2));
        
        if (!decoded.id || !decoded.email || !decoded.role) {
            console.log('❌ Token válido pero payload incompleto');
            return res.status(401).json({
                success: false,
                message: "Token inválido - campos requeridos faltantes"
            });
        }
        
        req.user = decoded;
        console.log('✅ req.user asignado correctamente');
        next();
        
    } catch (error) {
        console.log('🔴 Error verificando token:', error.message);
        
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: "Token expirado"
            });
        }
        
        return res.status(401).json({
            success: false,
            message: "Token inválido"
        });
    }
};

export default authMiddleware;