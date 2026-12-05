// Một người ở bàn có cái rớt mạng quá lâu: xử theo từng trò. Cái rớt thì hủy ván
// và nhả vai cái.
import type { Rng } from '../loto.logic';
import type { Player, Room } from '../room.model';
import { cancelShake } from './baucua.round';
import { drop as gmDrop, newGmRound } from './ghepmuoi.round';
import { clearFinishedRound, roundActive } from './hold';
import { addDrop } from './score';
import * as xd from './xidach.round';

export function applyDrop(room: Room, player: Player, rng: Rng): void {
  const { token } = player;
  if (room.cai === token) {
    // Ghép Mười không tính điểm nên không có bảng đếm rớt mạng.
    if (roundActive(room) && room.game !== 'ghepmuoi') {
      const board = room.game === 'baucua' ? room.bauCua.board : room.xiDach.board;
      addDrop(board, token, player.name);
    }
    if (room.game === 'baucua') cancelShake(room.bauCua);
    else if (room.game === 'xidach') xd.abort(room.xiDach);
    else if (room.ghepMuoi.phase === 'playing') newGmRound(room.ghepMuoi);
    room.cai = '';
    clearFinishedRound(room);
  } else if (room.game === 'baucua') {
    // Đã lắc thì cửa đặt vẫn tính: kết quả không phụ thuộc ai còn mạng.
    if (room.bauCua.phase === 'betting') room.bauCua.bets.delete(token);
  } else if (room.game === 'ghepmuoi') {
    gmDrop(room.ghepMuoi, token, rng);
  } else if (room.xiDach.phase === 'betting') {
    room.xiDach.bets.delete(token);
  } else {
    xd.drop(room.xiDach, token);
  }
}
