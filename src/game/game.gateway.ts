import {
  ForbiddenException,
  Injectable,
  OnModuleDestroy,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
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
import type { MarkReply } from '../shared/protocol';
import { AccountService } from '../account/account.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { EventModeDto, EventOpenDto } from './dto/event.dto';
import { JoinRoomDto } from './dto/join-room.dto';
import { MarkDto } from './dto/mark.dto';
import { PauseDto } from './dto/pause.dto';
import { ResumeDto } from './dto/resume.dto';
import { ChooseSheetDto, SheetCountDto } from './dto/sheet.dto';
import { RoomBroadcast } from './room.broadcast';
import { RoomService } from './room.service';

const validation = new ValidationPipe({ whitelist: true, transform: true });

// Sự kiện client -> server: room:create, room:join, room:resume, room:sheet-count,
// room:choose-sheet, room:start, room:pause, room:again, room:leave, game:mark,
// game:kinh, room:sync, event:open, event:mode, event:close.
// Sự kiện server -> client: room:state (trạng thái riêng của từng người), room:error,
// room:message, room:resume-failed, room:replaced, room:closed.
@Injectable()
@WebSocketGateway()
export class GameGateway implements OnGatewayInit, OnGatewayDisconnect, OnModuleDestroy {
  @WebSocketServer()
  private server!: Server;

  // Phòng đông thì gom nhiều thay đổi vào một lượt gửi.
  private readonly batch = new RoomBroadcast(
    (code) => this.broadcast(code),
    (code) => this.rooms.playerIds(code).length,
  );

  constructor(
    private readonly rooms: RoomService,
    private readonly accounts: AccountService,
  ) {}

  afterInit(): void {
    this.rooms.on('changed', (code: string) => this.batch.request(code));
    this.rooms.on('acted', (id: string) => this.echo(id));
    this.rooms.on('destroyed', (room: { code: string }) => this.batch.forget(room.code));
    this.rooms.on('closed', (ids: string[]) => {
      for (const id of ids) this.server.to(id).emit('room:closed');
    });
  }

  onModuleDestroy(): void {
    this.batch.stop();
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
    this.run(client, () => this.rooms.createRoom(client.id, dto.name, dto.avatar, dto.game));
  }

  // Chỉ tài khoản chủ event (EVENT_OWNER_EMAIL) mở được; server tự kiểm tra phiên.
  @SubscribeMessage('event:open')
  @UsePipes(validation)
  async openEvent(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: EventOpenDto,
  ): Promise<void> {
    try {
      if (!(await this.accounts.isEventOwner(dto.session))) {
        throw new ForbiddenException('Tài khoản này không mở được event');
      }
      // Đã ngắt trong lúc chờ kiểm tra thì không tạo chỗ ngồi ma.
      if (!client.connected) return;
      const replaced = this.rooms.openEvent(client.id, dto.name, dto.avatar);
      if (replaced) this.server.to(replaced).emit('room:replaced');
      this.echo(client.id);
    } catch (e) {
      this.fail(client, e);
    }
  }

  @SubscribeMessage('event:mode')
  @UsePipes(validation)
  eventMode(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: EventModeDto,
  ): void {
    this.run(client, () => this.rooms.setEventMode(client.id, dto.mode));
  }

  @SubscribeMessage('event:close')
  closeEvent(@ConnectedSocket() client: Socket): void {
    this.run(client, () => this.rooms.closeEvent(client.id));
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
      this.echo(client.id);
    } catch (e) {
      client.emit('room:resume-failed', {
        message: e instanceof Error ? e.message : 'Lỗi không xác định',
      });
    }
  }

  // Trình duyệt hỏi khi nghi mình đang kẹt trạng thái cũ (client/freshness.ts).
  @SubscribeMessage('room:sync')
  sync(@ConnectedSocket() client: Socket): { synced: boolean } {
    this.send(client.id);
    return { synced: true };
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

  // Trả lời bằng ack đúng danh sách số đã đánh, không gửi lại cả trạng thái phòng:
  // phòng đông thì mỗi trạng thái vài chục KB, bấm liên tục sẽ ì.
  @SubscribeMessage('game:mark')
  @UsePipes(validation)
  mark(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: MarkDto,
  ): MarkReply {
    try {
      this.rooms.mark(client.id, dto.number);
    } catch (e) {
      this.fail(client, e);
    }
    return { marks: this.rooms.marksOf(client.id) };
  }

  @SubscribeMessage('game:kinh')
  claimKinh(@ConnectedSocket() client: Socket): void {
    const message = this.run(client, () => this.rooms.claimKinh(client.id));
    if (message) client.emit('room:message', { message });
  }

  // Người vừa bấm thấy kết quả ngay, không phải đợi lượt gửi gộp.
  private echo(socketId: string): void {
    const code = this.rooms.codeOf(socketId);
    if (code && this.batch.pending(code)) this.send(socketId);
  }

  // Gửi trạng thái riêng cho từng người chơi trong phòng (socket.id là room mặc định của socket).
  private broadcast(code: string): void {
    for (const playerId of this.rooms.playerIds(code)) this.send(playerId);
  }

  private send(playerId: string): void {
    const view = this.rooms.viewFor(playerId);
    if (view) this.server.to(playerId).emit('room:state', view);
  }

  private run<T>(client: Socket, action: () => T): T | undefined {
    try {
      const result = action();
      this.echo(client.id);
      return result;
    } catch (e) {
      this.fail(client, e);
      return undefined;
    }
  }

  private fail(client: Socket, e: unknown): void {
    client.emit('room:error', {
      message: e instanceof Error ? e.message : 'Lỗi không xác định',
    });
  }
}
