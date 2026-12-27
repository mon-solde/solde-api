import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

export class AddTaskRequestDto {
  @ApiProperty({ example: 'Radars de recul' })
  // Trimmed first, so a line of spaces counts as empty.
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  readonly label: string;
}
