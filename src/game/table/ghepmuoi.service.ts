// Thao tác của Ghép Mười: kiểm tra đúng người, đúng trò rồi chuyển cho luật ván.
import { BadRequestException, Injectable } from '@nestjs/common';
import { Card, GM_MAX_SEATS, GM_SEATS_PER_DECK } from '../../shared/games';
import type { Player, Room } from '../room.model';
import { RoomService } from '../room.service';
import * as gm from './ghepmuoi.round';
import { createDeck, shuffle } from './xidach.logic';

type Seat = { room: Room; player: Player };

@Injectable()
export class GhepMuoiService {
  constructor(private readonly rooms: RoomService) {}

  // Ai đang có mạng thì vào ván; quá số ghế thì người vào sau ngồi xem.
  deal(socketId: string): void {
    const { room, player } = this.caiSeat(socketId);
    if (room.ghepMuoi.phase !== 'waiting') throw new BadRequestException('Ván đã bắt đầu');
    const others = Array.from(room.players.values())
      .filter((p) => p !== player && p.socketId !== null)
      .slice(0, GM_MAX_SEATS - 1);
    if (!others.length) throw new BadRequestException('Cần thêm ít nhất 1 người chơi');
    const players = [player, ...others];
    const decks = Math.ceil(players.length / GM_SEATS_PER_DECK);
    gm.deal(room.ghepMuoi, shuffle(createDeck(decks), this.rooms.random), players);
    this.settled(room);
  }

  take(socketId: string, card: Card): void {
    this.act(socketId, (state, token) => gm.take(state, token, card));
  }

  draw(socketId: string): void {
    this.act(socketId, (state, token) => gm.draw(state, token, this.rooms.random));
  }

  discard(socketId: string, card: Card): void {
    this.act(socketId, (state, token) => gm.discard(state, token, card));
  }

  skip(socketId: string): void {
    const { room } = this.caiSeat(socketId);
    this.apply(room, () => gm.skip(room.ghepMuoi));
  }

  next(socketId: string): void {
    const { room } = this.caiSeat(socketId);
    if (room.ghepMuoi.phase !== 'done') throw new BadRequestException('Ván chưa xong');
    gm.newGmRound(room.ghepMuoi);
    this.settled(room);
  }

  private act(socketId: string, action: (state: gm.GhepMuoiState, token: string) => void): void {
    const { room, player } = this.seat(socketId);
    this.apply(room, () => action(room.ghepMuoi, player.token));
  }

  // Luật ván báo lỗi bằng Error thường; đổi thành lỗi trả cho người chơi.
  private apply(room: Room, action: () => void): void {
    try {
      action();
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
    this.settled(room);
  }

  // Hết ván thì người đang rớt mạng không cần giữ chỗ nữa.
  private settled(room: Room): void {
    if (room.ghepMuoi.phase === 'done') this.rooms.releaseOffline(room);
    this.rooms.emit('changed', room.code);
  }

  private seat(socketId: string): Seat {
    const seat = this.rooms.seatOf(socketId);
    if (seat.room.game !== 'ghepmuoi') throw new BadRequestException('Phòng đang chơi trò khác');
    return seat;
  }

  private caiSeat(socketId: string): Seat {
    const seat = this.seat(socketId);
    if (seat.room.cai !== seat.player.token) {
      throw new BadRequestException('Chỉ cái mới làm được việc này');
    }
    return seat;
  }
}
