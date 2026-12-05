// Sự kiện socket của Ghép Mười. Làm cái dùng chung cai:claim ở table.gateway.ts.
import { UsePipes, ValidationPipe } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { RoomService } from '../room.service';
import { GhepMuoiService } from './ghepmuoi.service';
import { CardDto } from './table.dto';

const validation = new ValidationPipe({ whitelist: true, transform: true });

@WebSocketGateway()
export class GhepMuoiGateway {
  constructor(
    private readonly game: GhepMuoiService,
    private readonly rooms: RoomService,
  ) {}

  @SubscribeMessage('gm:deal')
  deal(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.game.deal(client.id));
  }

  @SubscribeMessage('gm:take')
  @UsePipes(validation)
  take(@ConnectedSocket() client: Socket, @MessageBody() dto: CardDto): void {
    this.run(client, () => this.game.take(client.id, { rank: dto.rank, suit: dto.suit }));
  }

  @SubscribeMessage('gm:draw')
  draw(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.game.draw(client.id));
  }

  @SubscribeMessage('gm:discard')
  @UsePipes(validation)
  discard(@ConnectedSocket() client: Socket, @MessageBody() dto: CardDto): void {
    this.run(client, () => this.game.discard(client.id, { rank: dto.rank, suit: dto.suit }));
  }

  @SubscribeMessage('gm:skip')
  skip(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.game.skip(client.id));
  }

  @SubscribeMessage('gm:next')
  next(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.game.next(client.id));
  }

  private run(client: Socket, action: () => void): void {
    try {
      action();
      this.rooms.emit('acted', client.id);
    } catch (e) {
      client.emit('room:error', {
        message: e instanceof Error ? e.message : 'Lỗi không xác định',
      });
    }
  }
}
