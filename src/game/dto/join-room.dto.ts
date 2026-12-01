import { IsString, Length, Matches, IsOptional, MaxLength } from 'class-validator';

export class JoinRoomDto {
  // Mã PIN 6 số hiển thị trên màn hình của chủ phòng.
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Mã phòng gồm đúng 6 chữ số' })
  code!: string;

  @IsString()
  @Length(1, 20)
  name!: string;

  // Địa chỉ ảnh Google; server tự bỏ qua nếu không đúng máy chủ ảnh của Google.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;
}
