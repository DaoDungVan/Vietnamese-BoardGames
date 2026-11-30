import { Module } from '@nestjs/common';
import { GameModule } from '../game/game.module';
import { PagesController } from './pages.controller';

@Module({
  imports: [GameModule],
  controllers: [PagesController],
})
export class PagesModule {}
