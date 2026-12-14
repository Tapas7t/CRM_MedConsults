import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

// Force Node.js to use Google and Cloudflare Public DNS for MongoDB SRV lookups
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore if custom DNS is not permitted
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache || { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

export async function connectDB(): Promise<typeof mongoose> {
  let uri = env.MONGODB_URI;

  if (env.NODE_ENV === 'test') {
    if (process.env.TEST_TARGET === 'atlas') {
      if (!env.MONGODB_URI_TEST) {
        throw new Error('MONGODB_URI_TEST is required when NODE_ENV=test');
      }
      if (env.MONGODB_URI_TEST === env.MONGODB_URI) {
        throw new Error(
          'Refusing to connect: MONGODB_URI_TEST is identical to development database MONGODB_URI!'
        );
      }
      uri = env.MONGODB_URI_TEST;
    } else {
      const testUri = process.env.TEST_MONGODB_URI || process.env.MONGODB_MEMORY_SERVER_URI;
      if (testUri) {
        uri = testUri;
      } else {
        if (!env.MONGODB_URI_TEST) {
          throw new Error('MONGODB_URI_TEST is required when NODE_ENV=test');
        }
        uri = env.MONGODB_URI_TEST;
      }
    }

    if (uri === env.MONGODB_URI) {
      throw new Error(
        'Refusing to connect to development database MONGODB_URI during test execution!'
      );
    }
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts: mongoose.ConnectOptions = {
      bufferCommands: false,
    };

    cached.promise = mongoose.connect(uri, opts).then((m) => {
      return m;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  cached.conn = null;
  cached.promise = null;
}

export function isDBConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
