import CategoryMongoRepository from "./mongo-repository/category-mongo-repository.mjs";
import 'dotenv/config';
import { baseConstant } from "../constants/base-constant.mjs";

console.log('🔄 Cargando categoryRepository...'); // ✅ Debug
console.log('📝 BASE_IN_USE:', process.env.BASE_IN_USE); // ✅ Debug
console.log('📝 baseConstant.MONGO:', baseConstant.MONGO); // ✅ Debug

let categoryRepository;

if (process.env.BASE_IN_USE == baseConstant.MONGO) {
    categoryRepository = CategoryMongoRepository;
    console.log('✅ CategoryMongoRepository asignado'); // ✅ Debug
} else {
    console.log('❌ BASE_IN_USE no coincide con MONGO'); // ✅ Debug
}

console.log('📝 categoryRepository final:', categoryRepository); // ✅ Debug
export default categoryRepository;