// Diễn biến một ván bầu cua trong phòng: đặt cửa -> cái lắc -> cái mở bát.
import { BadRequestException } from '@nestjs/common';
import {
  BauCuaPhase,
  BauCuaView,
  Bets,
  Face,
  FACE_NAMES,
} from '../../shared/games';
import type { Rng } from '../loto.logic';
import type { Player, Room } from '../room.model';
import { netOf, rollDice } from './baucua.logic';
import { addHistory, addResult, Board, createBoard, formatDelta } from './score';

export interface BauCuaState {
  phase: BauCuaPhase;
  round: number;
  // Khóa là token.
  bets: Map<string, Bets>;
  // Đã lắc thì có kết quả, nhưng chưa mở thì không gửi cho ai.
  dice: Face[] | null;
  results: Map<string, number>;
  board: Board;
}

export const createBauCua = (): BauCuaState => ({
  phase: 'betting',
  round: 1,
  bets: new Map(),
  dice: null,
  results: new Map(),
  board: createBoard(),
});

function requireCai(room: Room, player: Player): void {
  if (room.cai !== player.token) {
    throw new BadRequestException('Chỉ cái mới làm được việc này');
  }
}

// amount 0 là bỏ cửa đó.
export function setBet(room: Room, player: Player, face: Face, amount: number): void {
  const state = room.bauCua;
  if (state.phase !== 'betting') {
    throw new BadRequestException('Đã khóa cửa, đợi ván sau');
  }
  if (room.cai === player.token) throw new BadRequestException('Cái không đặt cửa');
  const bets: Bets = { ...state.bets.get(player.token) };
  if (amount > 0) bets[face] = amount;
  else delete bets[face];
  if (Object.keys(bets).length) state.bets.set(player.token, bets);
  else state.bets.delete(player.token);
}

export function shake(room: Room, player: Player, rng: Rng): void {
  const state = room.bauCua;
  requireCai(room, player);
  if (state.phase !== 'betting') throw new BadRequestException('Đã lắc rồi');
  if (!state.bets.size) throw new BadRequestException('Chưa ai đặt cửa');
  state.dice = rollDice(rng);
  state.phase = 'shaken';
}

export function openBowl(room: Room, player: Player): void {
  const state = room.bauCua;
  requireCai(room, player);
  if (state.phase !== 'shaken' || !state.dice) {
    throw new BadRequestException('Chưa lắc');
  }
  let caiNet = 0;
  const lines: string[] = [];
  for (const [token, bets] of state.bets) {
    const delta = netOf(bets, state.dice);
    const name = room.players.get(token)?.name ?? 'Đã rời';
    state.results.set(token, delta);
    addResult(state.board, token, name, delta);
    lines.push(`${name} ${formatDelta(delta)}`);
    caiNet -= delta;
  }
  addResult(state.board, player.token, player.name, caiNet);
  lines.push(`Cái ${player.name} ${formatDelta(caiNet)}`);
  addHistory(state.board, {
    title: `Ván ${state.round}: ${state.dice.map((d) => FACE_NAMES[d]).join(', ')}`,
    detail: lines.join(' · '),
  });
  state.phase = 'opened';
}

// Ván mới: bỏ hết cửa đã đặt.
export function newBauCuaRound(state: BauCuaState): void {
  if (state.phase === 'opened') state.round++;
  state.phase = 'betting';
  state.bets.clear();
  state.results.clear();
  state.dice = null;
}

export function nextByCai(room: Room, player: Player): void {
  requireCai(room, player);
  if (room.bauCua.phase !== 'opened') throw new BadRequestException('Ván chưa mở');
  newBauCuaRound(room.bauCua);
}

// Cái rớt mạng quá lâu khi đã lắc: hủy ván, giữ nguyên cửa đã đặt.
export function cancelShake(state: BauCuaState): void {
  if (state.phase !== 'shaken') return;
  state.phase = 'betting';
  state.dice = null;
}

export function bauCuaView(room: Room, player: Player): BauCuaView {
  const state = room.bauCua;
  const opened = state.phase === 'opened';
  const players = Array.from(state.bets, ([token, bets]) => ({
    name: room.players.get(token)?.name ?? 'Đã rời',
    you: token === player.token,
    bets,
    result: opened ? (state.results.get(token) ?? 0) : null,
  }));
  return {
    kind: 'baucua',
    phase: state.phase,
    round: state.round,
    mine: { ...state.bets.get(player.token) },
    players,
    dice: opened ? state.dice : null,
    caiResult: opened
      ? 0 - Array.from(state.results.values()).reduce((a, b) => a + b, 0)
      : null,
  };
}
