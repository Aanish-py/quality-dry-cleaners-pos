import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';

const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for('__cloudflare-context__');

interface CloudflareRequestContext {
  env?: Record<string, string | undefined>;
  ctx?: object;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const requestPrismaClients = new WeakMap<object, PrismaClient>();

function isCloudflareWorkersRuntime(): boolean {
  return (
    typeof (globalThis as Record<string, unknown>).WebSocketPair !== 'undefined' ||
    (typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers')
  );
}

function getCloudflareContext(): CloudflareRequestContext | undefined {
  return (globalThis as Record<symbol, CloudflareRequestContext | undefined>)[
    CLOUDFLARE_CONTEXT_SYMBOL
  ];
}

function createWorkerClient(connectionString: string): PrismaClient {
  if (!connectionString) {
    throw new Error('DATABASE_URL is missing in Cloudflare Worker environment');
  }
  const adapter = new PrismaNeon({ connectionString });
  return new PrismaClient({ adapter, log: ['error'] });
}

function getPrismaClient(): PrismaClient {
  if (isCloudflareWorkersRuntime()) {
    const cfCtx = getCloudflareContext();
    const connectionString = cfCtx?.env?.DATABASE_URL || process.env.DATABASE_URL || '';
    if (cfCtx?.ctx) {
      const existing = requestPrismaClients.get(cfCtx.ctx);
      if (existing) return existing;
      const client = createWorkerClient(connectionString);
      requestPrismaClients.set(cfCtx.ctx, client);
      return client;
    }
    return createWorkerClient(connectionString);
  }

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error']
    });
  }
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  }
});
