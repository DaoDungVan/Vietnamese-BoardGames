import { Controller, Get, Header, NotFoundException } from '@nestjs/common';
import { RoomService } from '../game/room.service';
import { metricsEnabled, registry, watchRooms } from './metrics';

@Controller('metrics')
export class MetricsController {
  constructor(rooms: RoomService) {
    watchRooms(() => rooms.stats());
  }

  @Get()
  @Header('Content-Type', registry.contentType)
  read(): Promise<string> {
    if (!metricsEnabled()) throw new NotFoundException();
    return registry.metrics();
  }
}
