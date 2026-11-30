import { IsString, Length, Matches } from 'class-validator';

export class JoinRoomDto {
  // Mã PIN 6 số hiển thị trên màn hình của chủ phòng.
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Mã phòng gồm đúng 6 chữ số' })
  code!: string;

  @IsString()
  @Length(1, 20)
  name!: string;
}
