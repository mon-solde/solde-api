/**
 * Application routes with its version
 * https://github.com/Sairyss/backend-best-practices#api-versioning
 */

// Root
const vehiclesRoot = 'vehicles';
const walletsRoot = 'wallets';
const debtsRoot = 'debts';
const contactsRoot = 'contacts';
const recurringChargesRoot = 'recurring-charges';
const incomeSourcesRoot = 'income-sources';
const savingsRoot = 'savings/events';
const registrationFlowsRoot = 'registration-flows';
const passengersRoot = 'passengers';
const registrationDocumentTypesRoot = 'registration-document-types';
const adminRoot = 'admin';

// Api Versions
const v1 = 'v1';

export const routesV1 = {
  version: v1,
  vehicle: {
    root: vehiclesRoot,
    byId: `${vehiclesRoot}/:vehicleId`,
    expenses: `${vehiclesRoot}/:vehicleId/expenses`,
    expenseById: `${vehiclesRoot}/:vehicleId/expenses/:expenseId`,
    expensePayment: `${vehiclesRoot}/:vehicleId/expenses/:expenseId/payment`,
    events: `${vehiclesRoot}/:vehicleId/events`,
    eventById: `${vehiclesRoot}/:vehicleId/events/:eventId`,
    tasks: `${vehiclesRoot}/:vehicleId/tasks`,
    taskById: `${vehiclesRoot}/:vehicleId/tasks/:taskId`,
    taskCompletion: `${vehiclesRoot}/:vehicleId/tasks/:taskId/completion`,
    // Not under `vehicles/`, where it would be read as a vehicle id.
    allTasks: 'vehicle-tasks',
    participants: `${vehiclesRoot}/:vehicleId/participants`,
    sale: `${vehiclesRoot}/:vehicleId/sale`,
    saleDeposit: `${vehiclesRoot}/:vehicleId/sale/deposit`,
  },
  wallet: {
    root: walletsRoot,
    delete: `/${walletsRoot}/:id`,
  },
  debt: {
    root: debtsRoot,
    lent: `${debtsRoot}/lent`,
    borrowed: `${debtsRoot}/borrowed`,
    byId: `${debtsRoot}/:id`,
    repayments: `${debtsRoot}/:id/repayments`,
    repaymentById: `${debtsRoot}/:id/repayments/:repaymentId`,
    repaymentDeposit: `${debtsRoot}/:id/repayments/:repaymentId/deposit`,
    handover: `${debtsRoot}/:id/handover`,
    settled: `${debtsRoot}/:id/settled`,
    forgiven: `${debtsRoot}/:id/forgiven`,
  },
  contact: {
    root: contactsRoot,
    byId: `${contactsRoot}/:id`,
    reactivate: `${contactsRoot}/:id/reactivate`,
  },
  monthlyBudget: {
    root: 'monthly-budgets',
    byYearMonth: 'monthly-budgets/:year/:month',
  },
  savings: {
    root: savingsRoot,
    byId: `${savingsRoot}/:id`,
    settle: `${savingsRoot}/:id/settle`,
  },
  recurringCharge: {
    root: recurringChargesRoot,
    byId: `${recurringChargesRoot}/:id`,
    activate: `${recurringChargesRoot}/:id/activate`,
    deactivate: `${recurringChargesRoot}/:id/deactivate`,
  },
  incomeSource: {
    root: incomeSourcesRoot,
    byId: `${incomeSourcesRoot}/:id`,
    activate: `${incomeSourcesRoot}/:id/activate`,
    deactivate: `${incomeSourcesRoot}/:id/deactivate`,
    receivedIncomes: `${incomeSourcesRoot}/:id/received-incomes`,
    receivedIncomeByYearMonth: `${incomeSourcesRoot}/:id/received-incomes/:year/:month`,
  },
  registrationFlow: {
    me: `${registrationFlowsRoot}/me`,
    emailAvailability: `${registrationFlowsRoot}/me/email-availability`,
    documents: `${registrationFlowsRoot}/me/documents`,
    documentUrl: `${registrationFlowsRoot}/me/documents/:documentTypeId/url`,
  },
  registrationDocumentType: {
    root: registrationDocumentTypesRoot,
  },
  passenger: {
    root: passengersRoot,
  },
  admin: {
    validateRegistrationDocument: `${adminRoot}/registration-documents/:documentId/validate`,
  },
};
