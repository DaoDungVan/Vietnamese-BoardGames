import { IsIn } from 'class-validator';
import type { SheetCount } from '../../shared/protocol';

export class SheetCountDto {
  @IsIn([1, 2], { message: 'Mỗi ván chơi 1 hoặc 2 tờ' })
  count!: SheetCount;
}

export class ChooseSheetDto {
  // Tờ thứ nhất là 0, tờ thứ hai là 1.
  @IsIn([0, 1], { message: 'Chỉ có tờ 1 và tờ 2' })
  sheet!: number;
}
