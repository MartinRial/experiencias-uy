// Importa la librería jsonwebtoken para trabajar con JWT
import jwt from "jsonwebtoken";

// Importa las variables de entorno desde un archivo .env
// Esto hace que process.env contenga JWT_SECRET y otras variables
import "dotenv/config";

// Obtiene la clave secreta desde las variables de entorno
// Esta clave se usará para verificar la autenticidad del token JWT
const SECRET = process.env.JWT_SECRET;

export const authMiddleware = (req, res, next) => {
    console.log('🔓 INICIANDO authMiddleware...');
    
    const authHeader = req.headers.authorization;
    console.log('📋 Authorization header:', authHeader ? 'PRESENTE' : 'AUSENTE');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        console.log('❌ NO HAY TOKEN EN HEADER');
        return res.status(401).json({
            success: false,
            message: "No token"
        });
    }

    const token = authHeader.substring(7);
    console.log('🔑 Token extraído (primeros 20 chars):', token.substring(0, 20) + '...');
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        console.log('🔓 Token decodificado en authMiddleware:', JSON.stringify(decoded, null, 2));
        req.user = decoded;
        console.log('✅ req.user asignado correctamente');
        next();
    } catch (error) {
        console.log('🔴 Error verificando token:', error.message);
        return res.status(403).json({
            success: false,
            message: "Token inválido"
        });
    }
};