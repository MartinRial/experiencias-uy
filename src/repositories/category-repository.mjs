import categoryMongoRepository from "./mongo-repository/category-mongo-repository.mjs";
import "dotenv/config";
import { baseConstant } from "../constants/base-constant.mjs";

const getCategoryRepository = () => {
    // Asegúrate que baseConstant.MONGO === "MONGO"
    if (
        process.env.DB_TYPE === baseConstant.MONGO ||
        process.env.DB_TYPE === "MONGO" ||
        !process.env.DB_TYPE
    ) {
        return categoryMongoRepository;
    }
    throw new Error(`Tipo de base de datos no soportado: ${process.env.DB_TYPE}`);
};

export default getCategoryRepository();