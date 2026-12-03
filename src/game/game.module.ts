import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { GameGateway } from './game.gateway';
import { DRAW_INTERVAL_MS, RNG, RoomService } from './room.service';
import { secureRandom } from './secure-random';

@Module({
  imports: [AccountModule],
  providers: [
    GameGateway,
    RoomService,
    {
      provide: DRAW_INTERVAL_MS,
      useFactory: () => Number(process.env.DRAW_INTERVAL_MS ?? 10000),
    },
    { provide: RNG, useValue: secureRandom },
  ],
  exports: [RoomService],
})
export class GameModule {}
