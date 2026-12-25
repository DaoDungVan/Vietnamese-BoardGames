import { IsString, Length, Matches, IsOptional, MaxLength } from 'class-validator';
import { ROOM_CODE } from '../../shared/event';

export class JoinRoomDto {
  // Mã hiển thị trên màn hình của chủ phòng: 6 số, hoặc mã event.
  @IsString()
  @Matches(ROOM_CODE, { message: 'Mã phòng gồm đúng 6 chữ số' })
  code!: string;

  @IsString()
  @Length(1, 20, { message: 'Vui lòng nhập tên' })
  name!: string;

  // Địa chỉ ảnh Google; server tự bỏ qua nếu không đúng máy chủ ảnh của Google.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;
}
