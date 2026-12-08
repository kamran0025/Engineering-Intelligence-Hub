import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.schema.js';

/** Typed access to the validated environment. The only way the app reads configuration. */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true });
  }

  /** The 32-byte AES-256-GCM key for stored GitHub tokens. */
  get tokenEncryptionKey(): Buffer {
    return Buffer.from(this.get('TOKEN_ENCRYPTION_KEY'), 'base64');
  }
}
