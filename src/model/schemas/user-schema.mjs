import mongoose  from "mongoose";

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    password: { type: String, required: true },
    email: {
        type: String,
        required: true,
        lowercase: true, // convierte a minúsculas
        match: [/.+@.+\..+/, 'Por favor ingresa un email válido'] // regex simple para validar email
    },
      role: { type: String, enum: ['user','creator'], default: 'creator' },
      plan: { type: String, enum: ['plus','premium'], default: 'plus' }

}, {
    timestamps: true
})

//indice email unico y ascendente
userSchema.index({ email: 1 }, { unique: true });

export default userSchema;



//VERIFICAR ROL DE USUARIO PARA CAMBIAR ROLES....