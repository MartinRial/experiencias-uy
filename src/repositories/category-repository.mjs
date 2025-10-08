import categoryMongoRepository from "./mongo-repository/category-mongo-repository.mjs";
import "dotenv/config";
import { baseConstant } from "../constants/base-constant.mjs";

let categoryRepository;

if (process.env.DB_TYPE == baseConstant.MONGO) {
    categoryRepository = categoryMongoRepository;
}

export default categoryRepository;