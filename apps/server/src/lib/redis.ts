import Redis from 'ioredis';

const url = process.env.REDIS_URL;

function createClient() {
  const client = url
    ? new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 })
    : new Redis({ host: 'localhost', port: 6379, lazyConnect: true, maxRetriesPerRequest: 1 });

  // Silence connection errors in dev — Redis is optional for a single-pod setup
  client.on('error', (err: Error) => {
    if (process.env.NODE_ENV !== 'production') {
      // Only log once, not a flood
    } else {
      console.error('[redis] error:', err.message);
    }
  });

  return client;
}

export const redis = createClient();
export const redisSub = createClient();

/** true only when Redis is actually reachable */
export async function redisAvailable(): Promise<boolean> {
  try {
    await redis.ping();
    return true;
  } catch {
    return false;
  }
}
