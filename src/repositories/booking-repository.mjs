import bookingMongoRepository from './mongo-repository/booking-mongo-repository.mjs'
import 'dotenv/config';
import { baseConstant } from '../constants/base-constant.mjs';

let bookingRepository;

if (process.env.DB_TYPE == baseConstant.MONGO) {  // ✅ CAMBIAR AQUÍ
    bookingRepository = bookingMongoRepository;
}

export default bookingRepository;