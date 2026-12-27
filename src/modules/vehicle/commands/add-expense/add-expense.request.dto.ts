import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class ExpensePayerDto {
  @ApiProperty({ example: 'firebase-uid-123 (owner) or a contact id' })
  @IsString()
  @IsNotEmpty()
  readonly payerId: string;

  @ApiProperty({ example: 68169, description: 'Amount in cents' })
  @IsInt()
  @Min(0)
  readonly amount: number;

  // Only meaningful when this payer is the account owner — see
  // add-expense.service.ts for the rule that enforces this.
  @ApiPropertyOptional({ example: 'BANK', enum: ['BANK', 'CASH'] })
  @IsOptional()
  @IsIn(['BANK', 'CASH'])
  readonly source?: 'BANK' | 'CASH';

  // Only meaningful when this payer is the account owner — forced to true
  // for a contact, whose money never touches the owner's savings.
  @ApiProperty({
    example: true,
    description:
      'false = money already withdrawn from savings but not yet paid out',
  })
  @IsBoolean()
  readonly isSettled: boolean;

  @ApiPropertyOptional({ example: 'firebase-uid-456' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  readonly imputedToId?: string;
}

export class AddExpenseRequestDto {
  @ApiProperty({ example: "Main d'œuvre moteur" })
  @IsString()
  @IsNotEmpty()
  readonly label: string;

  @ApiProperty({ example: '2024-03-10' })
  @IsDateString()
  readonly date: string;

  @ApiProperty({ type: [ExpensePayerDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ExpensePayerDto)
  readonly payers: ExpensePayerDto[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Vehicle tasks this expense paid for — they get ticked off',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  readonly taskIds?: string[];
}
