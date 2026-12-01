// Luật đánh dấu và kinh áp dụng cho một người chơi trong phòng.
import { BadRequestException } from '@nestjs/common';
import { allNumbers, findCompleteRow, rowNumbers } from './loto.logic';
import type { Player, Room } from './room.model';

// Các tờ được chơi trong ván. Ván 1 tờ thì tờ còn lại bị khóa.
export function activeSheets(room: Room, player: Player): number[] {
  return room.sheetCount === 2 ? [0, 1] : [player.chosen ?? 0];
}

// Người chơi tự đánh trên tờ dò: bấm số nào cũng được, bấm lần nữa để bỏ.
// Hệ thống không đánh hộ; đúng hay sai chỉ được kiểm tra khi bấm Kinh.
export function toggleMark(room: Room, player: Player, n: number): void {
  const open = activeSheets(room, player).some((i) =>
    allNumbers(player.sheets[i].rows).includes(n),
  );
  if (!open) {
    throw new BadRequestException(`Số ${n} nằm trên tờ đã khóa`);
  }
  if (player.marks.has(n)) player.marks.delete(n);
  else player.marks.add(n);
}

export type KinhResult =
  | { won: true; note: string }
  | { won: false; message: string };

// Đủ 5 số một hàng ngang (đã gọi và đã đánh) trên tờ đang chơi là kinh.
export function checkKinh(room: Room, player: Player): KinhResult {
  const active = activeSheets(room, player);
  const tickets = active.map((i) => player.sheets[i].rows);
  const hit = (n: number) => player.marks.has(n) && room.caller.isCalled(n);
  const found = findCompleteRow(tickets, hit);
  if (!found) {
    const marked = findCompleteRow(tickets, (n) => player.marks.has(n));
    return {
      won: false,
      message: marked
        ? 'Kinh chưa đúng: hàng bạn đánh còn số chưa được gọi.'
        : 'Chưa có hàng nào đủ 5 số đã đánh dấu.',
    };
  }
  const numbers = rowNumbers(tickets[found.sheet], found.row).join(' - ');
  const sheet = active[found.sheet] + 1;
  return {
    won: true,
    note: `${player.name} KINH! Tờ ${sheet}, hàng ${found.row + 1}: ${numbers}`,
  };
}
