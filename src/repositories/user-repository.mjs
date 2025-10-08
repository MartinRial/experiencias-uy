import userMongoRepository from "./mongo-repository/user-mongo-repository.mjs";
import 'dotenv/config';
import { baseConstant } from "../constants/base-constant.mjs";

let userRepository;

if (process.env.DB_TYPE == baseConstant.MONGO) {  // ✅ CORREGIR
    userRepository = userMongoRepository;
}

export default userRepository;