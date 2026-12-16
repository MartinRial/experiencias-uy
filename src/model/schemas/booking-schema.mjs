import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    experience: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Experience',
        required: true
    },
    numberOfParticipants: {
        type: Number,
        required: true,
        min: 1,
        default: 1
    },
    totalPrice: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ['confirmed', 'cancelled'],
        default: 'confirmed'
    },
    notes: {
        type: String,
        maxLength: 500
    },
    previousCancellations: {
        type: [{
            _id: false,
            numberOfParticipants: Number,
            totalPrice: Number,
            notes: String,
            cancelledAt: Date,
            reactivatedAt: Date
        }],
        default: undefined,
        select: false
    }
}, {
    timestamps: true
});

// ✅ ÍNDICE ÚNICO COMPUESTO (user + experience)
// Previene reservas duplicadas del mismo usuario en la misma experiencia
bookingSchema.index({ user: 1, experience: 1 }, { unique: true });

// ✅ ÍNDICE PARA CONSULTAS POR EXPERIENCIA Y ESTADO
// Útil para ver reservas confirmadas/canceladas de una experiencia
bookingSchema.index({ experience: 1, status: 1 });

// ✅ ÍNDICE PARA CONSULTAS POR USUARIO
// Útil para "mis reservas"
bookingSchema.index({ user: 1, createdAt: -1 });

export default bookingSchema;
