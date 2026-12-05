// Phần Ghép Mười gửi cho từng người. Bài trên tay chỉ gửi cho chính chủ; chỉ bài
// của người thắng được lật khi hết ván. Bài trong bộ bốc không gửi cho ai.
import type { GmView } from '../../shared/games';
import { arrange } from '../../shared/pairs';
import type { Player, Room } from '../room.model';
import { hasUseful } from './ghepmuoi.round';

export function ghepMuoiView(room: Room, player: Player): GmView {
  const state = room.ghepMuoi;
  const playing = state.phase === 'playing';
  const isCai = room.cai === player.token;
  const mine = state.hands.get(player.token);
  const { pairs, singles } = arrange(mine?.cards ?? []);
  const yourTurn = playing && state.turn === player.token;
  const winner = state.winner ? state.hands.get(state.winner) : undefined;
  const winning = winner ? arrange(winner.cards) : null;

  return {
    kind: 'ghepmuoi',
    phase: state.phase,
    round: state.round,
    seats: state.order.map((token) => ({
      name: state.hands.get(token)!.name,
      you: token === player.token,
      online: Boolean(room.players.get(token)?.socketId),
      count: state.hands.get(token)!.cards.length,
      turn: state.turn === token,
    })),
    hand: [...pairs.flat(), ...singles],
    pairs: pairs.length,
    table: [...state.table],
    deckLeft: state.deck.length,
    turn: state.turn ? state.hands.get(state.turn)!.name : null,
    yourTurn,
    step: playing ? state.step : null,
    canDraw: yourTurn && state.step === 'pick' && !hasUseful(state, mine!.cards),
    canDeal: isCai && state.phase === 'waiting',
    canSkip: isCai && playing && state.turn !== room.cai,
    last: state.last,
    winner: winner ? winner.name : null,
    winnerHand: winning ? [...winning.pairs.flat(), ...winning.singles] : null,
  };
}
