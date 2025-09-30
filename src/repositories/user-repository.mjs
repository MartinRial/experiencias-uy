// repositories/user-repository.js
import userMongoRepository from "./mongo-repository/user-mongo-repository.mjs";
import 'dotenv/config';

// ver comentarios en user-repository
let userRepository;

if (process.env.DB === "mysql") {
  userRepository = userMongoRepository;
} else {
  userRepository = userMongoRepository;
}

export default userRepository;
