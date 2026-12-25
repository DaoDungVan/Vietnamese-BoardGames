import { IsString, Length, IsOptional, MaxLength, IsIn } from 'class-validator';
import { GameKind, GAMES } from '../../shared/games';

export class CreateRoomDto {
  @IsString()
  @Length(1, 20, { message: 'Vui lòng nhập tên' })
  name!: string;

  // Địa chỉ ảnh Google; server tự bỏ qua nếu không đúng máy chủ ảnh của Google.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;

  // Bỏ trống là lô tô.
  @IsOptional()
  @IsIn([...GAMES], { message: 'Trò chơi không hợp lệ' })
  game?: GameKind;
}
