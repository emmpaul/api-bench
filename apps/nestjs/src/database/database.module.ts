import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import mssql from 'mssql';
import type { Environment } from '../config/environment.js';
import { CoreProcedures } from './core-procedures.js';
import { registerExactValueHandlers } from './mssql-values.js';

registerExactValueHandlers();

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => ({
        type: 'mssql',
        driver: mssql,
        host: config.get('CORE_DB_HOST', { infer: true }),
        port: config.get('CORE_DB_PORT', { infer: true }),
        username: config.get('CORE_DB_USER', { infer: true }),
        password: config.get('CORE_DB_PASSWORD', { infer: true }),
        database: config.get('CORE_DB_DATABASE', { infer: true }),
        pool: { max: config.get('CORE_DB_POOL', { infer: true }) },
        options: { encrypt: true, trustServerCertificate: true, useUTC: true },
        extra: { validateConnection: 'socket' },
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
  ],
  providers: [CoreProcedures],
  exports: [CoreProcedures],
})
export class DatabaseModule {}
