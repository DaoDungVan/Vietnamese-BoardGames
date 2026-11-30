import { IsString, IsUUID, Matches } from 'class-validator';

export class ResumeDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Mã phòng gồm đúng 6 chữ số' })
  code!: string;

  // Mã bí mật server đã cấp khi vào phòng.
  @IsUUID()
  token!: string;
}
