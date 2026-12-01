import { IsString, Length, IsOptional, MaxLength } from 'class-validator';

export class CreateRoomDto {
  @IsString()
  @Length(1, 20)
  name!: string;

  // Địa chỉ ảnh Google; server tự bỏ qua nếu không đúng máy chủ ảnh của Google.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;
}
