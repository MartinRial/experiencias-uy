import bookingMongoRepository from './mongo-repository/booking-mongo-repository.mjs'
import 'dotenv/config';
import { baseConstant } from '../constants/base-constant.mjs';

let bookingRepository;

if (process.env.BASE_IN_USE == baseConstant.MONGO) {
    bookingRepository = bookingMongoRepository;
}

export default bookingRepository;