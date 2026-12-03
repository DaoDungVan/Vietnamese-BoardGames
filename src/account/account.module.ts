import { Logger, Module } from '@nestjs/common';
import { Pool } from 'pg';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { ACCOUNT_STORE, AccountStore } from './account.store';
import { accountSyncEnabled, databaseUrl, googleClientId } from './config';
import { GOOGLE_VERIFIER, LibraryGoogleVerifier } from './google.verifier';
import { PostgresAccountStore } from './postgres.store';

function createStore(): AccountStore | null {
  if (!accountSyncEnabled()) return null;
  const pool = new Pool({
    connectionString: databaseUrl(),
    max: 3,
    connectionTimeoutMillis: 10000,
  });
  // Kết nối rảnh bị đóng từ phía cơ sở dữ liệu không được làm sập server game.
  pool.on('error', (error) => new Logger('Database').warn(error.message));
  return new PostgresAccountStore(pool);
}

@Module({
  controllers: [AccountController],
  exports: [AccountService],
  providers: [
    AccountService,
    { provide: ACCOUNT_STORE, useFactory: createStore },
    {
      provide: GOOGLE_VERIFIER,
      useFactory: () => new LibraryGoogleVerifier(googleClientId()),
    },
  ],
})
export class AccountModule {}
