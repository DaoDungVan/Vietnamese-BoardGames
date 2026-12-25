import { Module } from '@nestjs/common';
import { AccountModule } from './account/account.module';
import { CallsModule } from './calls/calls.module';
import { GameModule } from './game/game.module';
import { PagesModule } from './pages/pages.module';
import { HealthController } from './health.controller';
import { MetricsController } from './metrics/metrics.controller';

@Module({
  imports: [GameModule, PagesModule, AccountModule, CallsModule],
  controllers: [HealthController, MetricsController],
})
export class AppModule {}
