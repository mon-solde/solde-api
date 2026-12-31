import { ExceptionBase } from '@libs/exceptions';

export class IncomeSourceNotFoundError extends ExceptionBase {
  static readonly message = 'Income source not found';
  readonly code = 'INCOME_SOURCE.NOT_FOUND';

  constructor(cause?: Error) {
    super(IncomeSourceNotFoundError.message, cause);
  }
}

export class IncomeSourceAccessDeniedError extends ExceptionBase {
  static readonly message = 'Access to this income source is denied';
  readonly code = 'INCOME_SOURCE.ACCESS_DENIED';

  constructor(cause?: Error) {
    super(IncomeSourceAccessDeniedError.message, cause);
  }
}

export class ReceivedIncomeNotFoundError extends ExceptionBase {
  static readonly message = 'No money was received from this source this month';
  readonly code = 'INCOME_SOURCE.RECEIVED_INCOME_NOT_FOUND';

  constructor(cause?: Error) {
    super(ReceivedIncomeNotFoundError.message, cause);
  }
}
