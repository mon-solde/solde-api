import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, Max, Min } from 'class-validator';

export class ReceiveIncomeRequestDto {
  @ApiProperty({ example: 2026, description: 'Year of the budget it funds' })
  @IsInt()
  @Min(2000)
  readonly year: number;

  @ApiProperty({ example: 9, description: 'Month of the budget it funds' })
  @IsInt()
  @Min(1)
  @Max(12)
  readonly month: number;

  @ApiProperty({
    example: 150000,
    description: 'Amount really received, in cents',
  })
  @IsInt()
  @Min(1)
  readonly amount: number;

  @ApiProperty({ example: '2026-08-29' })
  @IsDateString()
  readonly receivedAt: string;
}
