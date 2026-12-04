// Khi nào phải giữ chỗ của một người, và dọn dữ liệu khi chỗ đó bị bỏ.
import { isLocked } from '../room.event';
import type { Player, Room } from '../room.model';
import { newBauCuaRound } from './baucua.round';
import { newXiDachRound, xdActive } from './xidach.round';

// Đang có ván chưa xong, không đổi trò hay đổi cái được.
export function roundActive(room: Room): boolean {
  if (room.game === 'baucua') return room.bauCua.phase === 'shaken';
  if (room.game === 'xidach') return xdActive(room.xiDach);
  return room.status === 'playing';
}

export function isHeld(room: Room, player: Player): boolean {
  if (isLocked(room)) return true;
  if (room.game === 'loto' || !roundActive(room)) return false;
  const bets = room.game === 'baucua' ? room.bauCua.bets : room.xiDach.bets;
  return room.cai === player.token || bets.has(player.token);
}

// Đổi cái hoặc đổi trò: bỏ ván đã xong, giữ cửa đang đặt dở thì không có ý nghĩa.
export function clearFinishedRound(room: Room): void {
  if (room.bauCua.phase === 'opened') newBauCuaRound(room.bauCua);
  if (room.xiDach.phase === 'done') newXiDachRound(room.xiDach);
}

export function forgetPlayer(room: Room, token: string): void {
  if (room.bauCua.phase === 'betting') room.bauCua.bets.delete(token);
  if (room.xiDach.phase === 'betting') room.xiDach.bets.delete(token);
  if (room.cai === token) {
    room.cai = '';
    clearFinishedRound(room);
  }
}
