import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { LogLevel } from '../../domain/enums';
import { StructuredLoggerService } from '../logging/structured-logger.service';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly redisUrl: string;
  private readonly clientInstance: Redis;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: StructuredLoggerService,
  ) {
    this.redisUrl = this.configService.get<string>(
      'REDIS_URL',
      'redis://localhost:6379',
    );
    this.clientInstance = new Redis(this.redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.clientInstance.connect();
      this.logger.logInfra(
        LogLevel.INFO,
        'Conexão com Redis estabelecida.',
        RedisService.name,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.ERROR,
        `Falha ao conectar no Redis: ${message}`,
        RedisService.name,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.clientInstance.quit();
    this.logger.logInfra(
      LogLevel.INFO,
      'Conexão com Redis encerrada.',
      RedisService.name,
    );
  }

  get client(): Redis {
    return this.clientInstance;
  }

  get bullConnectionOptions(): {
    host: string;
    port: number;
    password?: string;
    username?: string;
    db?: number;
    maxRetriesPerRequest: null;
  } {
    const parsed = new URL(this.redisUrl);
    const dbSegment = parsed.pathname.replace('/', '');

    return {
      host: parsed.hostname || 'localhost',
      port: parsed.port ? Number(parsed.port) : 6379,
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      db: dbSegment ? Number(dbSegment) : undefined,
      maxRetriesPerRequest: null,
    };
  }
}
