// Phần riêng của Bầu Cua / Xì Dách trong trạng thái phòng gửi cho từng người.
import type { TableView } from '../../shared/games';
import type { Player, Room } from '../room.model';
import { bauCuaView } from './baucua.round';
import { isHeld } from './hold';
import { scoreRows } from './score';
import { xiDachView } from './xidach.view';

export function tableView(room: Room, player: Player): TableView | null {
  if (room.game === 'loto') return null;
  const cai = room.players.get(room.cai);
  const board = room.game === 'baucua' ? room.bauCua.board : room.xiDach.board;
  return {
    cai: {
      name: cai?.name ?? null,
      you: room.cai === player.token,
      online: Boolean(cai?.socketId),
    },
    held: isHeld(room, player),
    board: scoreRows(board),
    history: board.history,
    round:
      room.game === 'baucua' ? bauCuaView(room, player) : xiDachView(room, player),
  };
}
