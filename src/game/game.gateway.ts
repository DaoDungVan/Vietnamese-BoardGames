import { Injectable, UsePipes, ValidationPipe } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { CreateRoomDto } from './dto/create-room.dto';
import { JoinRoomDto } from './dto/join-room.dto';
import { MarkDto } from './dto/mark.dto';
import { PauseDto } from './dto/pause.dto';
import { ResumeDto } from './dto/resume.dto';
import { ChooseSheetDto, SheetCountDto } from './dto/sheet.dto';
import { RoomService } from './room.service';

const validation = new ValidationPipe({ whitelist: true, transform: true });

// Sự kiện client -> server: room:create, room:join, room:resume, room:sheet-count,
// room:choose-sheet, room:start, room:pause, room:again, room:leave, game:mark,
// game:kinh.
// Sự kiện server -> client: room:state (trạng thái riêng của từng người), room:error,
// room:message, room:resume-failed, room:replaced.
@Injectable()
@WebSocketGateway()
export class GameGateway implements OnGatewayInit, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  constructor(private readonly rooms: RoomService) {}

  afterInit(): void {
    this.rooms.on('changed', (code: string) => this.broadcast(code));
  }

  handleDisconnect(client: Socket): void {
    this.rooms.disconnect(client.id);
  }

  // ValidationPipe toàn cục không áp dụng cho WebSocket nên gắn trực tiếp ở từng handler.
  @SubscribeMessage('room:create')
  @UsePipes(validation)
  create(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: CreateRoomDto,
  ): void {
    this.run(client, () => this.rooms.createRoom(client.id, dto.name, dto.avatar));
  }

  @SubscribeMessage('room:join')
  @UsePipes(validation)
  join(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: JoinRoomDto,
  ): void {
    this.run(client, () =>
      this.rooms.joinRoom(client.id, dto.code, dto.name, dto.avatar),
    );
  }

  @SubscribeMessage('room:resume')
  @UsePipes(validation)
  resume(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: ResumeDto,
  ): void {
    try {
      const replaced = this.rooms.resume(client.id, dto.code, dto.token);
      if (replaced) this.server.to(replaced).emit('room:replaced');
    } catch (e) {
      client.emit('room:resume-failed', {
        message: e instanceof Error ? e.message : 'Lỗi không xác định',
      });
    }
  }

  // Trả về giá trị để socket.io gọi ack, trình duyệt biết đã rời xong.
  @SubscribeMessage('room:leave')
  leave(@ConnectedSocket() client: Socket): { left: boolean } {
    this.rooms.leave(client.id);
    return { left: true };
  }

  @SubscribeMessage('room:start')
  start(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.rooms.startGame(client.id));
  }

  @SubscribeMessage('room:pause')
  @UsePipes(validation)
  pause(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: PauseDto,
  ): void {
    this.run(client, () => this.rooms.setPaused(client.id, dto.paused));
  }

  @SubscribeMessage('room:sheet-count')
  @UsePipes(validation)
  sheetCount(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: SheetCountDto,
  ): void {
    this.run(client, () => this.rooms.setSheetCount(client.id, dto.count));
  }

  @SubscribeMessage('room:choose-sheet')
  @UsePipes(validation)
  chooseSheet(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: ChooseSheetDto,
  ): void {
    this.run(client, () => this.rooms.chooseSheet(client.id, dto.sheet));
  }

  @SubscribeMessage('room:again')
  playAgain(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.rooms.playAgain(client.id));
  }

  @SubscribeMessage('game:mark')
  @UsePipes(validation)
  mark(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: MarkDto,
  ): void {
    this.run(client, () => this.rooms.mark(client.id, dto.number));
  }

  @SubscribeMessage('game:kinh')
  claimKinh(@ConnectedSocket() client: Socket): void {
    const message = this.run(client, () => this.rooms.claimKinh(client.id));
    if (message) client.emit('room:message', { message });
  }

  // Gửi trạng thái riêng cho từng người chơi trong phòng (socket.id là room mặc định của socket).
  private broadcast(code: string): void {
    for (const playerId of this.rooms.playerIds(code)) {
      const view = this.rooms.viewFor(playerId);
      if (view) this.server.to(playerId).emit('room:state', view);
    }
  }

  private run<T>(client: Socket, action: () => T): T | undefined {
    try {
      return action();
    } catch (e) {
      client.emit('room:error', {
        message: e instanceof Error ? e.message : 'Lỗi không xác định',
      });
      return undefined;
    }
  }
}
