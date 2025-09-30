import mongoose from "mongoose";
import experiencesSchema from "./schemas/experience-schema.mjs";

const Experience = mongoose.model("Experience", experiencesSchema);
export default Experience;