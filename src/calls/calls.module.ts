import { Logger, Module } from '@nestjs/common';
import { Pool } from 'pg';
import { AccountModule } from '../account/account.module';
import { databaseUrl } from '../account/config';
import { CallsController } from './calls.controller';
import { CallsService } from './calls.service';
import { CALL_STORE, CallStore } from './calls.store';
import { PostgresCallStore } from './postgres.calls';

function createStore(): CallStore | null {
  if (!databaseUrl()) return null;
  const pool = new Pool({
    connectionString: databaseUrl(),
    max: 3,
    connectionTimeoutMillis: 10000,
  });
  // Kết nối rảnh bị đóng từ phía cơ sở dữ liệu không được làm sập server game.
  pool.on('error', (error) => new Logger('Database').warn(error.message));
  return new PostgresCallStore(pool);
}

@Module({
  imports: [AccountModule],
  controllers: [CallsController],
  providers: [CallsService, { provide: CALL_STORE, useFactory: createStore }],
})
export class CallsModule {}
