import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsPositive,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class WithdrawalReasonRequestDto {
  @ApiProperty({
    enum: ['CHARGE', 'TRANSFER'],
    description: 'TRANSFER = between the bank and cash savings',
  })
  @IsIn(['CHARGE', 'TRANSFER'])
  type: 'CHARGE' | 'TRANSFER';

  @ApiProperty({ required: false, description: 'Required for a CHARGE' })
  @ValidateIf((reason: WithdrawalReasonRequestDto) => reason.type === 'CHARGE')
  @IsString()
  @IsNotEmpty()
  recurringChargeId?: string;
}

export class CreateManualSavingsEventRequestDto {
  @ApiProperty({ enum: ['ADDITION', 'WITHDRAWAL'] })
  @IsIn(['ADDITION', 'WITHDRAWAL'])
  kind: 'ADDITION' | 'WITHDRAWAL';

  @ApiProperty({ enum: ['BANK', 'CASH'] })
  @IsIn(['BANK', 'CASH'])
  source: 'BANK' | 'CASH';

  @ApiProperty({ example: 5000, description: 'Amount in cents' })
  @IsInt()
  @IsPositive()
  amount: number;

  @ApiProperty({
    required: false,
    description: 'Required for an ADDITION, a precision for a WITHDRAWAL',
  })
  @ValidateIf(
    ({ kind, label }: CreateManualSavingsEventRequestDto) =>
      kind === 'ADDITION' || label !== undefined,
  )
  @IsString()
  @MaxLength(150)
  label?: string;

  @ApiProperty({
    required: false,
    type: WithdrawalReasonRequestDto,
    description: 'Required for a WITHDRAWAL, ignored for an ADDITION',
  })
  @ValidateIf(
    ({ kind }: CreateManualSavingsEventRequestDto) => kind === 'WITHDRAWAL',
  )
  @IsObject()
  @ValidateNested()
  @Type(() => WithdrawalReasonRequestDto)
  reason?: WithdrawalReasonRequestDto;

  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiProperty({
    description:
      'WITHDRAWAL: false = taken out but not yet spent. ADDITION: false = received but not yet deposited into savings.',
  })
  @IsBoolean()
  isSettled: boolean;
}
