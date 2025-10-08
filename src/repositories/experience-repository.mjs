import experienceMongoRepository from './mongo-repository/experience-mongo-repository.mjs';
import 'dotenv/config';
import { baseConstant } from "../constants/base-constant.mjs";

let experienceRepository;  // ✅ CORREGIR TYPO

if (process.env.DB_TYPE == baseConstant.MONGO) {
    experienceRepository = experienceMongoRepository;  // ✅ CORREGIR TYPO
}

export default experienceRepository;  // ✅ CORREGIR TYPO