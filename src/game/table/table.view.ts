// Phần riêng của các trò bàn (Bầu Cua, Xì Dách, Ghép Mười) trong trạng thái phòng gửi cho từng người.
import type { TableView } from '../../shared/games';
import type { Player, Room } from '../room.model';
import { bauCuaView } from './baucua.round';
import { ghepMuoiView } from './ghepmuoi.view';
import { isHeld } from './hold';
import { scoreRows } from './score';
import { xiDachView } from './xidach.view';

export function tableView(room: Room, player: Player): TableView | null {
  if (room.game === 'loto') return null;
  const cai = room.players.get(room.cai);
  const { board, view } = {
    baucua: { board: room.bauCua.board, view: bauCuaView },
    xidach: { board: room.xiDach.board, view: xiDachView },
    ghepmuoi: { board: room.ghepMuoi.board, view: ghepMuoiView },
  }[room.game];
  return {
    cai: {
      name: cai?.name ?? null,
      you: room.cai === player.token,
      online: Boolean(cai?.socketId),
    },
    held: isHeld(room, player),
    board: scoreRows(board),
    history: board.history,
    round: view(room, player),
  };
}
