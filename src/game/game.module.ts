import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { GameGateway } from './game.gateway';
import { DRAW_INTERVAL_MS, RNG, RoomService } from './room.service';
import { GhepMuoiGateway } from './table/ghepmuoi.gateway';
import { GhepMuoiService } from './table/ghepmuoi.service';
import { secureRandom } from './secure-random';
import { TableGateway } from './table/table.gateway';
import { TableService } from './table/table.service';

@Module({
  imports: [AccountModule],
  providers: [
    GameGateway,
    RoomService,
    TableGateway,
    TableService,
    GhepMuoiGateway,
    GhepMuoiService,
    {
      provide: DRAW_INTERVAL_MS,
      useFactory: () => Number(process.env.DRAW_INTERVAL_MS ?? 10000),
    },
    { provide: RNG, useValue: secureRandom },
  ],
  exports: [RoomService],
})
export class GameModule {}
