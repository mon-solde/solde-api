import { RepositoryPort } from '@libs/ddd';
import { IncomeSourceEntity } from '../domain/income-source.entity';
import { ReceivedIncomeProps } from '../domain/income-source.types';

export interface IncomeSourceRepositoryPort
  extends RepositoryPort<IncomeSourceEntity> {
  // Every change (values, pause, resume) is saved as a new version.
  createNewVersion(entity: IncomeSourceEntity): Promise<void>;
  // A source pays once per month: saving again corrects the first entry.
  saveReceivedIncome(
    incomeSourceId: string,
    income: ReceivedIncomeProps,
  ): Promise<void>;
  // false when nothing was received for this month.
  deleteReceivedIncome(
    incomeSourceId: string,
    year: number,
    month: number,
  ): Promise<boolean>;
}
