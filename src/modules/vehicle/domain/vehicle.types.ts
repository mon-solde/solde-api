export interface VehicleParticipantProps {
  contactId: string;
  profitShare: number;
}

export interface SoldVehicleProps {
  id: string;
  salePrice: number;
  soldAt: Date;
  cashierId: string;
  bankAmount?: number;
  cashAmount?: number;
  // Only meaningful when the cashier is the vehicle owner. false = sale
  // proceeds received but not yet deposited into savings.
  isSettled: boolean;
}

export interface VehicleProps {
  ownerId: string;
  name: string;
  purchaseDate: Date;
  purchasePrice: number;
  participants: VehicleParticipantProps[];
  soldVehicle?: SoldVehicleProps;
}

export interface CreateVehicleProps {
  ownerId: string;
  name: string;
  purchaseDate: Date;
  purchasePrice: number;
  participants: VehicleParticipantProps[];
}

export enum VehicleStatus {
  active = 'ACTIVE',
  sold = 'SOLD',
}
