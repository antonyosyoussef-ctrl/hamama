import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common'
import Redis from 'ioredis'

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name)
  private client!: Redis

  onModuleInit(): void {
    const host = process.env['REDIS_HOST'] ?? 'localhost'
    const port = parseInt(process.env['REDIS_PORT'] ?? '6379', 10)
    const password = process.env['REDIS_PASSWORD'] ?? undefined

    this.client = new Redis({
      host,
      port,
      password,
      lazyConnect: true,
      enableReadyCheck: false,
      family: 4,
    })

    this.client.on('error', (err: Error) => {
      this.logger.error(`Redis connection error: ${err.message}`)
    })

    this.client.on('connect', () => {
      this.logger.log('Redis connected successfully')
    })
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit()
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.client.set(key, value, 'EX', ttlSeconds)
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key)
  }

  async del(key: string): Promise<void> {
    await this.client.del(key)
  }

  async incr(key: string): Promise<number> {
    return this.client.incr(key)
  }

  async decr(key: string): Promise<number> {
    return this.client.decr(key)
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    await this.client.expire(key, ttlSeconds)
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key)
    return result === 1
  }

  async ttl(key: string): Promise<number> {
    return this.client.ttl(key)
  }
}
