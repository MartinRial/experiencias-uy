import experienceMongoRepository from './mongo-repository/experience-mongo-repository.mjs';
import 'dotenv/config';
import { baseConstant } from "../constants/base-constant.mjs";

let experienceRepository;

if (process.env.BASE_IN_USE == baseConstant.MONGO) {
    experienceRepository = experienceMongoRepository;
}


export default experienceRepository;