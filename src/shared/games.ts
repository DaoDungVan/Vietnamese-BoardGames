// Kiểu và hằng dùng chung cho các trò (server và trình duyệt).

export type GameKind = 'loto' | 'baucua' | 'xidach' | 'ghepmuoi';
export const GAMES: readonly GameKind[] = ['loto', 'baucua', 'xidach', 'ghepmuoi'];
export const GAME_NAMES: Record<GameKind, string> = {
  loto: 'Lô Tô',
  baucua: 'Bầu Cua',
  xidach: 'Xì Dách',
  ghepmuoi: 'Ghép Mười',
};

export type Face = 'bau' | 'cua' | 'tom' | 'ca' | 'ga' | 'nai';
export const FACES: readonly Face[] = ['bau', 'cua', 'tom', 'ca', 'ga', 'nai'];
export const FACE_NAMES: Record<Face, string> = {
  bau: 'Bầu',
  cua: 'Cua',
  tom: 'Tôm',
  ca: 'Cá',
  ga: 'Gà',
  nai: 'Nai',
};

// Chỉ chơi bằng điểm. Mức có sẵn, và trần cho mức tự nhập.
export const STAKES: readonly number[] = [2, 5, 10];
export const MAX_STAKE = 1000;

// Bàn xì dách: tối đa 20 người kể cả cái, quá 10 người thì thêm bộ bài thứ hai.
export const XD_MAX_SEATS = 20;
// Một bộ bài cho mỗi 10 tụ kể cả tụ của cái.
export const XD_SEATS_PER_DECK = 10;
export const XD_MAX_HANDS = 2;

// Ghép Mười: tối đa 20 người kể cả cái, cứ 5 người thêm một bộ bài, 4 cặp là thắng.
export const GM_MAX_SEATS = 20;
export const GM_SEATS_PER_DECK = 5;
export const GM_PAIRS_TO_WIN = 4;

// rank 1 là A, 11 J, 12 Q, 13 K; suit theo thứ tự bích, chuồn, rô, cơ.
export interface Card {
  rank: number;
  suit: number;
}

export interface ScoreRow {
  name: string;
  net: number;
  rounds: number;
  // Số lần rớt mạng giữa ván.
  drops: number;
}

export interface HistoryEntry {
  title: string;
  detail: string;
}

export interface CaiView {
  // null khi chưa ai làm cái.
  name: string | null;
  you: boolean;
  online: boolean;
}

export type Bets = Partial<Record<Face, number>>;

export type BauCuaPhase = 'betting' | 'shaken' | 'opened';

export interface BauCuaView {
  kind: 'baucua';
  phase: BauCuaPhase;
  round: number;
  mine: Bets;
  // Người nhận đã bấm Chốt.
  ready: boolean;
  // Số người đang có mạng (không tính cái) đã chốt và tổng số.
  readyCount: number;
  voters: number;
  // Tên những người chưa chốt.
  waiting: string[];
  // Những người đã đặt; result chỉ có sau khi mở bát.
  players: { name: string; you: boolean; bets: Bets; result: number | null }[];
  // Chỉ gửi sau khi mở bát.
  dice: Face[] | null;
  caiResult: number | null;
}

export type XdPhase = 'betting' | 'cutting' | 'playing' | 'dealer' | 'done';

export interface XdResult {
  outcome: 'win' | 'lose' | 'push';
  delta: number;
  // Lý do hoặc tên bài của người chơi, ví dụ "Quắc 24", "Rớt mạng".
  label: string;
}

export interface XdSeatView {
  // Mã tụ, dùng để cái chỉ tụ muốn xét.
  id: string;
  name: string;
  // 1 hoặc 2 khi người đó chơi hai tụ, 0 khi chỉ một.
  tu: number;
  you: boolean;
  online: boolean;
  bet: number;
  count: number;
  // null khi bài còn úp với người nhận.
  cards: Card[] | null;
  turn: boolean;
  stood: boolean;
  result: XdResult | null;
}

// Một tụ của chính người nhận (cái thì là bài cái).
export interface XdOwnHand {
  id: string;
  tu: number;
  bet: number;
  cards: Card[];
  label: string;
  turn: boolean;
  result: XdResult | null;
}

export interface XiDachView {
  kind: 'xidach';
  phase: XdPhase;
  round: number;
  // Điểm đặt của từng tụ của người nhận.
  myBets: number[];
  hands: XdOwnHand[];
  seats: XdSeatView[];
  dealer: {
    count: number;
    cards: Card[] | null;
    label: string | null;
    // Đã lật cho cả bàn xem.
    shown: boolean;
    result: number | null;
  };
  turn: string | null;
  yourTurn: boolean;
  cutter: string | null;
  youCut: boolean;
  canDraw: boolean;
  canStand: boolean;
  canCheck: boolean;
  canSkip: boolean;
  // Cái khoe được bài của mình.
  canShow: boolean;
}

export type GmPhase = 'waiting' | 'playing' | 'done';
// pick: ăn lá người trước vừa bỏ hoặc bốc; discard: bỏ 1 lá.
export type GmStep = 'pick' | 'discard';

// Nước vừa đi; card là null khi lá đó không ai khác được biết.
export interface GmLast {
  name: string;
  // claim: giành lá vừa bỏ để thắng khi chưa tới lượt.
  action: 'take' | 'draw' | 'discard' | 'claim';
  card: Card | null;
  // Chỉ có khi claim: người bỏ lá đó.
  from?: string;
}

export interface GmView {
  kind: 'ghepmuoi';
  phase: GmPhase;
  round: number;
  // Người trong ván theo thứ tự đi.
  seats: { name: string; you: boolean; online: boolean; count: number; turn: boolean }[];
  // Bài của người nhận: các cặp đứng trước (pairs cặp), lá lẻ đứng sau.
  hand: Card[];
  pairs: number;
  table: Card[];
  deckLeft: number;
  turn: string | null;
  yourTurn: boolean;
  step: GmStep | null;
  // Lá trên cùng của bàn (người trước vừa bỏ) ghép được và đang tới lượt mình.
  canTake: boolean;
  canDraw: boolean;
  canDeal: boolean;
  last: GmLast | null;
  winner: string | null;
  winnerHand: Card[] | null;
}

export interface TableView {
  cai: CaiView;
  // Đang giữ chỗ người nhận vì ván chưa xong.
  held: boolean;
  board: ScoreRow[];
  history: HistoryEntry[];
  round: BauCuaView | XiDachView | GmView;
}
