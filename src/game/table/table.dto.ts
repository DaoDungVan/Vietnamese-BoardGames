import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { Face, FACES, MAX_STAKE } from '../../shared/games';

export class StakeDto {
  // 0 là rút lại.
  @IsInt({ message: 'Điểm đặt phải là số nguyên' })
  @Min(0)
  @Max(MAX_STAKE, { message: `Đặt tối đa ${MAX_STAKE} điểm` })
  amount!: number;
}

export class ReadyDto {
  @IsBoolean({ message: 'Yêu cầu chốt không hợp lệ' })
  ready!: boolean;
}

export class XdBetDto extends StakeDto {
  // Tụ thứ nhất là 0, tụ thứ hai là 1. Gửi 0 điểm là bỏ tụ đó và tụ sau.
  @IsOptional()
  @IsIn([0, 1], { message: 'Mỗi người tối đa 2 tụ' })
  tu?: number;
}

export class FaceBetDto extends StakeDto {
  @IsIn([...FACES], { message: 'Cửa không hợp lệ' })
  face!: Face;
}

export class CutDto {
  // Chỗ cắt tính theo phần trăm xấp bài.
  @IsInt()
  @Min(1)
  @Max(99)
  at!: number;
}

// Chỉ một lá cụ thể (Ghép Mười). Nhiều bộ bài thì hai lá giống nhau như nhau.
export class CardDto {
  @IsInt({ message: 'Lá bài không hợp lệ' })
  @Min(1)
  @Max(13)
  rank!: number;

  @IsInt({ message: 'Lá bài không hợp lệ' })
  @Min(0)
  @Max(3)
  suit!: number;
}

export class CheckDto {
  // Bỏ trống là xét hết.
  @IsOptional()
  @IsString()
  @Length(1, 40)
  id?: string;
}
