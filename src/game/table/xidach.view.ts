// Phần xì dách gửi riêng cho từng người. Bài của người khác chỉ gửi khi đã lật.
import type { XdOwnHand, XdSeatView, XiDachView } from '../../shared/games';
import type { Player, Room } from '../room.model';
import { canTakeMore, handLabel, oldEnough, PLAYER_MIN } from './xidach.logic';
import { DEALER_TURN, dealerCanCheck, turnHand, XdHand } from './xidach.round';
import { dealerCanShow } from './xidach.settle';

// Các tụ trong danh sách bàn: lúc đặt thì theo mức đã đặt, đã chia thì theo bài.
function seats(room: Room, viewer: Player): XdSeatView[] {
  const state = room.xiDach;
  if (state.phase === 'betting') {
    return Array.from(room.players.values()).flatMap((player) => {
      const bets = state.bets.get(player.token) ?? [];
      return bets.map((bet, i) => ({
        id: `${player.id}:${i}`,
        name: player.name,
        tu: bets.length > 1 ? i + 1 : 0,
        you: player === viewer,
        online: player.socketId !== null,
        bet,
        count: 0,
        cards: null,
        turn: false,
        stood: false,
        result: null,
      }));
    });
  }
  return state.order.map((id) => {
    const hand = state.hands.get(id)!;
    const player = room.players.get(hand.owner);
    const visible = hand.open || state.phase === 'done' || hand.owner === viewer.token;
    return {
      id,
      name: player?.name ?? hand.name,
      tu: hand.tu,
      you: hand.owner === viewer.token,
      online: Boolean(player?.socketId),
      bet: hand.bet,
      count: hand.cards.length,
      cards: visible ? hand.cards : null,
      turn: state.turn === id,
      stood: hand.stood,
      result: hand.result,
    };
  });
}

function ownHands(room: Room, viewer: Player): XdOwnHand[] {
  const state = room.xiDach;
  const view = (id: string, hand: XdHand): XdOwnHand => ({
    id,
    tu: hand.tu,
    bet: hand.bet,
    cards: hand.cards,
    label: handLabel(hand.cards),
    turn: state.turn === id,
    result: hand.result,
  });
  if (state.dealer === viewer.token && state.dealerHand) {
    return [view(DEALER_TURN, state.dealerHand)];
  }
  return state.order
    .filter((id) => state.hands.get(id)!.owner === viewer.token)
    .map((id) => view(id, state.hands.get(id)!));
}

export function xiDachView(room: Room, viewer: Player): XiDachView {
  const state = room.xiDach;
  const isCai = room.cai === viewer.token;
  const dealer = state.dealerHand;
  const seesDealer = Boolean(
    dealer && (dealer.open || state.dealer === viewer.token),
  );
  const active = turnHand(state);
  const yourTurn = active?.owner === viewer.token;
  let turn: string | null = null;
  if (active) {
    const name = room.players.get(active.owner)?.name ?? active.name;
    turn = active.tu ? `${name} tụ ${active.tu}` : name;
  }

  return {
    kind: 'xidach',
    phase: state.phase,
    round: state.round,
    myBets: [...(state.bets.get(viewer.token) ?? [])],
    hands: ownHands(room, viewer),
    seats: seats(room, viewer),
    dealer: {
      count: dealer?.cards.length ?? 0,
      cards: seesDealer ? dealer!.cards : null,
      label: seesDealer ? handLabel(dealer!.cards) : null,
      shown: Boolean(dealer?.open),
      result:
        state.phase === 'done' && state.order.length
          ? 0 - state.order.reduce((s, id) => s + (state.hands.get(id)?.result?.delta ?? 0), 0)
          : null,
    },
    turn,
    yourTurn,
    cutter: state.cutter ? (room.players.get(state.cutter)?.name ?? null) : null,
    youCut: state.cutter === viewer.token,
    canDraw: yourTurn && canTakeMore(active.cards),
    // Cái không dằn, cái xét.
    canStand:
      yourTurn && state.turn !== DEALER_TURN && oldEnough(active.cards, PLAYER_MIN),
    canCheck: isCai && dealerCanCheck(state),
    canShow: isCai && state.dealer === viewer.token && dealerCanShow(state),
    canSkip: isCai && state.phase === 'playing' && Boolean(state.turn),
  };
}
