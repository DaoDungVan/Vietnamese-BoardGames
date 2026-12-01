import { Module } from '@nestjs/common';
import { AccountModule } from './account/account.module';
import { GameModule } from './game/game.module';
import { PagesModule } from './pages/pages.module';

@Module({
  imports: [GameModule, PagesModule, AccountModule],
})
export class AppModule {}
