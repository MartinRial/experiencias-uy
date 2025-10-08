import mongoose from "mongoose";
import bookingSchema from "./schemas/booking-schema.mjs";

const Booking = mongoose.model("Booking", bookingSchema);
export default Booking;
