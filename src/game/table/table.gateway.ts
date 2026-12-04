// Sự kiện socket cho làm cái, Bầu Cua và Xì Dách. Trạng thái trả về vẫn
// đi qua room:state của GameGateway.
import { UsePipes, ValidationPipe } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { RoomService } from '../room.service';
import { CheckDto, CutDto, FaceBetDto, ReadyDto, XdBetDto } from './table.dto';
import { TableService } from './table.service';

const validation = new ValidationPipe({ whitelist: true, transform: true });

@WebSocketGateway()
export class TableGateway {
  constructor(
    private readonly table: TableService,
    private readonly rooms: RoomService,
  ) {}

  @SubscribeMessage('cai:claim')
  claim(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.claimCai(client.id));
  }

  @SubscribeMessage('cai:release')
  release(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.releaseCai(client.id));
  }

  @SubscribeMessage('bc:bet')
  @UsePipes(validation)
  bauCuaBet(@ConnectedSocket() client: Socket, @MessageBody() dto: FaceBetDto): void {
    this.run(client, () => this.table.bauCuaBet(client.id, dto.face, dto.amount));
  }

  @SubscribeMessage('bc:ready')
  @UsePipes(validation)
  bauCuaReady(@ConnectedSocket() client: Socket, @MessageBody() dto: ReadyDto): void {
    this.run(client, () => this.table.bauCuaReady(client.id, dto.ready));
  }

  // Không gửi gì là lắc bình thường; { force: true } là không đợi người chưa chốt.
  @SubscribeMessage('bc:shake')
  shake(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): void {
    const force = (body as { force?: unknown } | null)?.force === true;
    this.run(client, () => this.table.shake(client.id, force));
  }

  @SubscribeMessage('bc:open')
  open(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.open(client.id));
  }

  @SubscribeMessage('bc:next')
  bauCuaNext(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.bauCuaNext(client.id));
  }

  @SubscribeMessage('xd:bet')
  @UsePipes(validation)
  xiDachBet(@ConnectedSocket() client: Socket, @MessageBody() dto: XdBetDto): void {
    this.run(client, () => this.table.xiDachBet(client.id, dto.amount, dto.tu));
  }

  @SubscribeMessage('xd:shuffle')
  shuffle(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.shuffle(client.id));
  }

  @SubscribeMessage('xd:cut')
  @UsePipes(validation)
  cut(@ConnectedSocket() client: Socket, @MessageBody() dto: CutDto): void {
    this.run(client, () => this.table.cut(client.id, dto.at));
  }

  @SubscribeMessage('xd:draw')
  draw(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.draw(client.id));
  }

  @SubscribeMessage('xd:stand')
  stand(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.stand(client.id));
  }

  @SubscribeMessage('xd:check')
  @UsePipes(validation)
  check(@ConnectedSocket() client: Socket, @MessageBody() dto: CheckDto): void {
    this.run(client, () => this.table.check(client.id, dto.id));
  }

  @SubscribeMessage('xd:skip')
  skip(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.skip(client.id));
  }

  @SubscribeMessage('xd:show')
  show(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.show(client.id));
  }

  @SubscribeMessage('xd:next')
  xiDachNext(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.table.xiDachNext(client.id));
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
