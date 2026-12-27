import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateTaskRequestDto {
  @ApiProperty({ example: 'Clignotant arrière droit' })
  // Trimmed first, so a line of spaces counts as empty.
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  readonly label: string;
}
