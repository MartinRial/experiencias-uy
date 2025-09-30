import mongoose from "mongoose";

const reservationSchema = new mongoose.Schema({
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
    status: { 
        type: String, 
        enum: ['pending', 'confirmed', 'cancelled'], 
        default: 'pending' 
    }
}, {
    timestamps: true
});

export default reservationSchema;