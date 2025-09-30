import mongoose from "mongoose";
import userSchema from "./schemas/user-schema.mjs";

const User = mongoose.model("User", userSchema);
export default User;