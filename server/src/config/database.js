import { setServers } from 'node:dns/promises';
import mongoose from 'mongoose';

export async function connectDatabase(uri, dnsServer) {
  if (dnsServer && uri.startsWith('mongodb+srv://')) {
    setServers([dnsServer]);
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  } catch (error) {
    if (error.syscall === 'querySrv' || error.syscall === 'queryTxt') {
      throw new Error(`MongoDB Atlas DNS lookup failed (${error.code}). Check your DNS resolver or use the standard mongodb:// URI from Atlas.`);
    }

    if (error.code === 18 || error.codeName === 'AuthenticationFailed' || error.code === 8000) {
      throw new Error('MongoDB authentication failed. Check the Atlas database username and password.');
    }

    if (error.name === 'MongooseServerSelectionError') {
      throw new Error('Could not reach MongoDB. Check that the database is running and, for Atlas, that your IP is on the access list.');
    }

    throw new Error('MongoDB connection failed. Check MONGODB_URI and database access.');
  }
}
