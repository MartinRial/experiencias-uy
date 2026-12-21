import mongoose from 'mongoose';
import { mongoUri } from './environment.mjs';

let connecting;

export async function connectMongo(uri = mongoUri(process.env)) {
    if (connecting) return connecting;
    if (mongoose.connection.readyState === 1) return;
    connecting = mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
        .finally(() => { connecting = undefined; });
    return connecting;
}
