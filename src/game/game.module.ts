import { Module } from '@nestjs/common';
import { GameGateway } from './game.gateway';
import { DRAW_INTERVAL_MS, RNG, RoomService } from './room.service';

@Module({
  providers: [
    GameGateway,
    RoomService,
    {
      provide: DRAW_INTERVAL_MS,
      useFactory: () => Number(process.env.DRAW_INTERVAL_MS ?? 5000),
    },
    { provide: RNG, useValue: Math.random },
  ],
  exports: [RoomService],
})
export class GameModule {}
