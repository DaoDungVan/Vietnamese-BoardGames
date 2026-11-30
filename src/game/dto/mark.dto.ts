import { IsInt, Max, Min } from 'class-validator';

export class MarkDto {
  @IsInt()
  @Min(1)
  @Max(90)
  number!: number;
}
