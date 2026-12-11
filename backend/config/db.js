import mongoose from "mongoose";

let memoryServer = null;

export const connectDB = async () => {
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/hunger';

    try {
        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: process.env.MONGO_URI ? 10000 : 2000,
        });
        console.log("DB Connected");
        return;
    } catch (err) {
        if (process.env.MONGO_URI) {
            throw err;
        }
        console.warn("Local MongoDB not reachable on localhost:27017, starting embedded MongoMemoryServer...");
    }

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri('hunger');
    await mongoose.connect(memUri);
    console.log("DB Connected (embedded MongoMemoryServer)");
};

export const disconnectDB = async () => {
    await mongoose.disconnect();
    if (memoryServer) {
        await memoryServer.stop();
        memoryServer = null;
    }
};
