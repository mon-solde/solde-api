import { ApiProperty } from '@nestjs/swagger';

export class MonthlyRecurringChargeResponseDto {
  @ApiProperty() id: string;
  @ApiProperty({ required: false }) recurringChargeId?: string;
  @ApiProperty() label: string;
  @ApiProperty({ description: 'Amount in cents' }) amount: number;
  @ApiProperty({ enum: ['AUTOMATIC', 'MANUAL'] }) type: 'AUTOMATIC' | 'MANUAL';
  @ApiProperty({ required: false }) dueDay?: number;
}

export class MonthlyIncomeResponseDto {
  @ApiProperty() incomeSourceId: string;
  @ApiProperty() label: string;
  @ApiProperty({
    required: false,
    description: 'Usual amount in cents, absent when nothing was expected',
  })
  expectedAmount?: number;
  @ApiProperty({ required: false }) expectedDay?: number;
  @ApiProperty({
    required: false,
    description: 'Real amount in cents, absent until received',
  })
  receivedAmount?: number;
  @ApiProperty({ required: false }) receivedAt?: Date;
}

export class MonthlyBudgetResponseDto {
  @ApiProperty() year: number;
  @ApiProperty() month: number;
  @ApiProperty({ description: 'Total really received, in cents' })
  receivedAmount: number;
  @ApiProperty({
    description: 'Received - charges in cents, 0 until they are covered',
  })
  savedAmount: number;
  @ApiProperty({ type: [MonthlyRecurringChargeResponseDto] })
  recurringCharges: MonthlyRecurringChargeResponseDto[];
  @ApiProperty({ type: [MonthlyIncomeResponseDto] })
  incomes: MonthlyIncomeResponseDto[];
}
