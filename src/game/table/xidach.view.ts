// Phần xì dách gửi riêng cho từng người. Bài của người khác chỉ gửi khi đã lật.
import type { XdSeatView, XiDachView } from '../../shared/games';
import type { Player, Room } from '../room.model';
import { canTakeMore, DEALER_MIN, handLabel, oldEnough, PLAYER_MIN } from './xidach.logic';
import { dealerCanCheck, XdHand, XiDachState } from './xidach.round';

function seatView(
  room: Room,
  viewer: Player,
  token: string,
  hand: XdHand | undefined,
): XdSeatView {
  const state = room.xiDach;
  const player = room.players.get(token);
  const done = state.phase === 'done';
  const visible = Boolean(hand && (hand.open || done || token === viewer.token));
  return {
    id: player?.id ?? '',
    name: player?.name ?? hand?.name ?? 'Đã rời',
    you: token === viewer.token,
    online: Boolean(player?.socketId),
    bet: state.bets.get(token) ?? 0,
    count: hand?.cards.length ?? 0,
    cards: visible ? hand!.cards : null,
    turn: state.turn === token,
    stood: hand?.stood ?? false,
    result: hand?.result ?? null,
  };
}

function ownHand(state: XiDachState, token: string): XdHand | undefined {
  if (state.dealer === token) return state.dealerHand ?? undefined;
  return state.hands.get(token);
}

export function xiDachView(room: Room, viewer: Player): XiDachView {
  const state = room.xiDach;
  const isCai = room.cai === viewer.token;
  const hand = ownHand(state, viewer.token);
  const cards = hand?.cards ?? [];
  const dealing = state.phase === 'betting';
  const tokens = dealing
    ? Array.from(room.players.keys()).filter((t) => state.bets.has(t))
    : state.order;
  const dealer = state.dealerHand;
  const showDealer = Boolean(
    dealer && (dealer.open || state.phase === 'done' || state.dealer === viewer.token),
  );
  const yourTurn = state.turn === viewer.token;
  const min = state.dealer === viewer.token ? DEALER_MIN : PLAYER_MIN;
  const nameOf = (token: string | null): string | null =>
    token ? (room.players.get(token)?.name ?? null) : null;

  return {
    kind: 'xidach',
    phase: state.phase,
    round: state.round,
    myBet: state.bets.get(viewer.token) ?? 0,
    hand: cards,
    handLabel: handLabel(cards),
    seats: tokens.map((t) => seatView(room, viewer, t, state.hands.get(t))),
    dealer: {
      count: dealer?.cards.length ?? 0,
      cards: showDealer ? dealer!.cards : null,
      label: showDealer ? handLabel(dealer!.cards) : null,
      result:
        state.phase === 'done' && state.order.length
          ? 0 - state.order.reduce((s, t) => s + (state.hands.get(t)?.result?.delta ?? 0), 0)
          : null,
    },
    turn: nameOf(state.turn),
    yourTurn,
    cutter: nameOf(state.cutter),
    youCut: state.cutter === viewer.token,
    canDraw: yourTurn && canTakeMore(cards),
    // Cái không dằn, cái xét.
    canStand: yourTurn && state.dealer !== viewer.token && oldEnough(cards, min),
    canCheck: isCai && dealerCanCheck(state),
    canSkip: isCai && state.phase === 'playing' && Boolean(state.turn),
  };
}
