import mongoose from "mongoose";
import reservationSchema from "./schemas/reservation-schema.mjs";

const Reservation = mongoose.model("Reservation", reservationSchema);
export default Reservation;
