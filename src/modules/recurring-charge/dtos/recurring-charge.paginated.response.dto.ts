import { ApiProperty } from '@nestjs/swagger';
import { PaginatedResponseDto } from '@src/libs/api/paginated.response.base';
import { RecurringChargeTotals } from '../domain/recurring-charge.types';
import { RecurringChargeResponseDto } from './recurring-charge.response.dto';

export class RecurringChargeTotalsResponseDto implements RecurringChargeTotals {
  @ApiProperty({ description: 'Sum of automatic charges, in cents' })
  automatic: number;
  @ApiProperty({ description: 'Sum of manual charges, in cents' })
  manual: number;
  @ApiProperty({ description: 'automatic + manual, in cents' })
  total: number;
}

export class RecurringChargePaginatedResponseDto extends PaginatedResponseDto<RecurringChargeResponseDto> {
  @ApiProperty({ type: RecurringChargeResponseDto, isArray: true })
  readonly data: readonly RecurringChargeResponseDto[];

  @ApiProperty({ type: RecurringChargeTotalsResponseDto })
  readonly totals: RecurringChargeTotalsResponseDto;

  constructor(props: RecurringChargePaginatedResponseDto) {
    super(props);
    this.totals = props.totals;
  }
}
