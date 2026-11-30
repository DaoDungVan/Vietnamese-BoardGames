import { Module } from '@nestjs/common';
import { GameModule } from './game/game.module';
import { PagesModule } from './pages/pages.module';

@Module({
  imports: [GameModule, PagesModule],
})
export class AppModule {}
