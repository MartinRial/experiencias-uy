import  experienceMongoRepository from './mongo-repository/experience-mongo-repository.mjs';
import 'dotenv/config';
import { baseConstant } from "../constants/base-constant.mjs";

let erxperienceRepository;

if (process.env.BASE_IN_USE == baseConstant.MONGO) {
    erxperienceRepository = experienceMongoRepository;
}


export default erxperienceRepository;