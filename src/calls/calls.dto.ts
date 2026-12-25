import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';
import { CALL_NUMBER_MAX, CALL_NUMBER_MIN, CALL_TEXT_MAX } from '../shared/calls';

const NUMBER_ERROR = 'Số phải là số nguyên từ 1 đến 90';
const TEXT_ERROR = 'Câu rao phải dài từ 1 đến 200 ký tự';

// Dùng cho cả thêm (POST) và sửa (PUT): luôn gửi đủ số và câu.
export class CallDto {
  @IsInt({ message: NUMBER_ERROR })
  @Min(CALL_NUMBER_MIN, { message: NUMBER_ERROR })
  @Max(CALL_NUMBER_MAX, { message: NUMBER_ERROR })
  number!: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: TEXT_ERROR })
  @Length(1, CALL_TEXT_MAX, { message: TEXT_ERROR })
  text!: string;
}
