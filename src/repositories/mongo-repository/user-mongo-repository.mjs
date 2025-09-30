// Importamos el modelo de usuario definido con Mongoose
import User from "../../model/user.mjs";

// Objeto que contiene funciones para interactuar con la base de datos MongoDB
const userMongoRepository = {
    // Obtener todos los usuarios almacenados en la colección
    async getAll() {
        return await User.find();
    },

    // Obtener un usuario específico por su ID
    async getById(id) {
        return await User.findById(id);
    },

    // Buscar un usuario por su dirección de correo electrónico
    async findUserByEmail(email) {
        return await User.findOne({ email });
    },

    // Crear un nuevo usuario con los datos proporcionados
    // ✅ CREAR CON SANITIZACIÓN
    async create(data) {
        try {
            const user = new User(data);
            const userCreado = await user.save();
            delete userCreado._doc.password; // ✅ ELIMINAR PASSWORD
            return userCreado;
        } catch (error) {
            console.log('No se pudo crear el usuario:', error.message);
            throw error;
        }
    },

    // Actualizar los datos de un usuario por su ID
    // El parámetro { new: true } indica que se devuelva el documento actualizado
    async update(id, data) {
        return await User.findByIdAndUpdate(id, data, { new: true });
    },

    // Eliminar un usuario por su ID
    async remove(id) {
        return await User.findByIdAndDelete(id);
    }
};

// Exportamos el repositorio para poder utilizarlo en otras partes de la aplicación
export default userMongoRepository;
