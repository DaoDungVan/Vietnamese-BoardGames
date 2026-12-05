// Diễn biến ván chơi: bắt đầu, quay số, tạm dừng, đánh dấu, kinh, chơi tiếp, event.
import { BadRequestException, Injectable } from '@nestjs/common';
import type { EventMode, RoomStatus, SheetCount } from '../shared/protocol';
import { judgeDraw, resetEvent } from './room.event';
import { RoomLobby, Seat } from './room.lobby';
import { dealNewRound, Room } from './room.model';
import { applyPause } from './room.pause';
import { checkKinh, toggleMark } from './room.rules';

export { DRAW_INTERVAL_MS, OFFLINE_GRACE_MS, RNG } from './room.lobby';

// Ván 1 tờ ít chỗ phải dò nên quay nhanh hơn ván 2 tờ.
export const SINGLE_SHEET_MS = 6000;

@Injectable()
export class RoomService extends RoomLobby {
  setSheetCount(socketId: string, count: SheetCount): void {
    const { room } = this.hostSeat(socketId, 'waiting');
    room.sheetCount = count;
    this.emit('changed', room.code);
  }

  // Ván 1 tờ: chọn tờ trước khi bắt đầu, vì sau khi quay số thì chọn là lợi thế.
  chooseSheet(socketId: string, sheet: number): void {
    const { room, player } = this.seatOf(socketId);
    if (room.status !== 'waiting' || room.sheetCount !== 1) {
      throw new BadRequestException('Chỉ chọn tờ trước khi bắt đầu ván 1 tờ');
    }
    player.chosen = sheet;
    this.emit('changed', room.code);
  }

  // Kiểu event chỉ đổi được trước khi chốt danh sách.
  setEventMode(socketId: string, mode: EventMode): void {
    const { room } = this.hostSeat(socketId, 'waiting');
    if (!room.event || room.event.started) {
      throw new BadRequestException('Không đổi được kiểu event lúc này');
    }
    room.event.mode = mode;
    this.emit('changed', room.code);
  }

  // Chủ event đóng phòng bất cứ lúc nào; mã hết hiệu lực ngay.
  closeEvent(socketId: string): void {
    const { room, player } = this.seatOf(socketId);
    if (!room.event || room.hostToken !== player.token) {
      throw new BadRequestException('Chỉ chủ event mới đóng được');
    }
    const ids = this.playerIds(room.code);
    this.destroy(room);
    this.emit('closed', ids);
  }

  startGame(socketId: string): void {
    const { room } = this.hostSeat(socketId, 'waiting');
    if (room.game !== 'loto') throw new BadRequestException('Phòng đang chơi trò khác');
    if (room.event) {
      if (!room.event.started && room.players.size < 2) {
        throw new BadRequestException('Event cần ít nhất 2 người');
      }
      room.event.started = true;
    }
    room.status = 'playing';
    for (const player of room.players.values()) {
      // Người đang tạm rớt mạng vẫn có chỗ trong ván.
      if (player.removal) clearTimeout(player.removal);
      player.removal = null;
      // Chưa chọn thì chơi tờ 1.
      if (room.sheetCount === 1) player.chosen ??= 0;
    }
    this.startDrawing(room);
    this.emit('changed', room.code);
  }

  // Tạm dừng thì ngừng quay số; quay tiếp thì đợi trọn một nhịp mới ra số.
  setPaused(socketId: string, paused: boolean): void {
    const { room, player } = this.playingSeat(socketId);
    if (!applyPause(room, player, paused)) return;
    if (paused) this.stopDrawing(room);
    else this.startDrawing(room);
    this.emit('changed', room.code);
  }

  // "Chơi tiếp": giữ phòng và mã, phát tờ mới cho mọi người, quay lại màn chờ.
  // Event đã có người được uống free thì đây là mở event mới.
  playAgain(socketId: string): void {
    const { room } = this.hostSeat(socketId, 'finished');
    const over = room.event?.champion ? room.event : null;
    if (over) resetEvent(room, over);
    dealNewRound(room, this.rng);
    if (over) {
      for (const player of room.players.values()) {
        if (!player.socketId) this.scheduleRemoval({ room, player });
      }
    }
    this.emit('changed', room.code);
  }

  // Đánh dấu chỉ đổi dữ liệu của chính người đó nên không phát 'changed';
  // gateway trả marksOf() cho đúng người bấm.
  mark(socketId: string, n: number): void {
    const { room, player } = this.playingSeat(socketId);
    if (player.out) throw new BadRequestException('Bạn đã Kinh, đang ngồi xem');
    toggleMark(room, player, n);
  }

  // null khi kết nối không có chỗ trong phòng nào.
  marksOf(socketId: string): number[] | null {
    const seat = this.seats.get(socketId);
    return seat ? [...seat.player.marks].sort((a, b) => a - b) : null;
  }

  // Trả về thông báo riêng cho người bấm Kinh. Người kinh đầu tiên thắng.
  claimKinh(socketId: string): string {
    const { room, player } = this.playingSeat(socketId);
    if (room.event) {
      throw new BadRequestException('Event tự tính Kinh, không cần bấm');
    }
    const result = checkKinh(room, player);
    if (!result.won) return result.message;
    room.winner = player.name;
    this.finish(room, result.note);
    return 'Bạn KINH!';
  }

  private startDrawing(room: Room): void {
    // DRAW_INTERVAL_MS đặt ngắn hơn nữa thì ván 1 tờ theo luôn.
    const ms =
      room.sheetCount === 1 ? Math.min(this.drawIntervalMs, SINGLE_SHEET_MS) : this.drawIntervalMs;
    room.timer = setInterval(() => this.tick(room.code), ms);
  }

  private tick(code: string): void {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing') return;
    const n = room.caller.draw();
    // Hết số thì kết thúc ở nhịp kế tiếp, để còn kịp Kinh với số cuối cùng.
    if (n === null) {
      this.finish(room, 'Đã quay hết 90 số, không ai kinh.');
      return;
    }
    room.notes = [`Số ${n}`];
    const verdict = room.event ? judgeDraw(room, room.event) : null;
    if (verdict?.endRound) {
      this.finish(room, verdict.note);
      return;
    }
    if (verdict) room.notes.push(verdict.note);
    this.emit('changed', code);
  }

  // Kết thúc ván nhưng giữ phòng. Ai đang rớt mạng được giữ chỗ thêm một lúc;
  // event đã chốt danh sách thì giữ đến khi mở event mới.
  private finish(room: Room, note: string): void {
    this.stopDrawing(room);
    room.paused = false;
    room.status = 'finished';
    room.notes = [note];
    this.releaseOffline(room);
    this.emit('changed', room.code);
  }

  // Thao tác chỉ chủ phòng được làm, ở đúng giai đoạn của phòng.
  private hostSeat(socketId: string, status: RoomStatus): Seat {
    const seat = this.seatOf(socketId);
    if (seat.room.hostToken !== seat.player.token) {
      throw new BadRequestException('Chỉ chủ phòng mới làm được việc này');
    }
    if (seat.room.status !== status) {
      throw new BadRequestException(
        status === 'finished' ? 'Ván chưa kết thúc' : 'Ván đã bắt đầu',
      );
    }
    return seat;
  }

  private playingSeat(socketId: string): Seat {
    const seat = this.seatOf(socketId);
    if (seat.room.status !== 'playing') {
      throw new BadRequestException('Ván chưa bắt đầu hoặc đã kết thúc');
    }
    return seat;
  }
}
