
export enum Species {
  CANINE = 'Canina',
  FELINE = 'Felina',
}

export interface Expense {
  id: string;
  name: string;
  amount: number;
  comment: string;
  invoiceNumber: string;
  date: string;
}

export interface Appointment {
  id: string;
  clientName: string;
  clientDni: string;
  clientPhone: string;
  clientCity?: string; // New field
  date: string;
  time: string;
  type: 'Presencial' | 'Videollamada';
  species: Species; // Helper to filter breeds
  breed: string;
  sex: 'Macho' | 'Hembra';
  color?: string; // New field
  quotedPrice: number;
  status: 'Pendiente' | 'Completado' | 'Cancelado' | 'No Asistió';
  notes?: string;
  reminder?: string; // New field for notification preference
}

export interface Pet {
  id: string;
  species: Species;
  breed: string;
  sex: 'Macho' | 'Hembra';
  color: string;
  birthDate: string;
  entryDate: string;
  
  // Costs
  costPet: number;      // Costo Mascota (Purchase Price)
  costPurchase: number; // Costo Canil
  costMicrochip: number; // Costo Microchip (New)
  costShippingStore: number;
  costShippingClient: number;
  
  // Health - Vaccine I
  vaccine1: boolean;
  vaccine1Date?: string;
  vaccine1Cost: number; // 25 or 0
  
  // Health - Vaccine II
  vaccine2: boolean;
  vaccine2Date?: string;
  vaccine2Cost: number; // 25 or 0
  
  // Health - Deworming
  deworming1: boolean;
  deworming1Date?: string;
  deworming1Cost: number; // 1 or 0
  
  deworming2: boolean;
  deworming2Date?: string;
  deworming2Cost: number; // 1 or 0
  
  // Sales & Status
  saleDate?: string;
  status: 'Disponible' | 'Vendido' | 'Reservado';
  deliveryDate?: string; // For Reserved status
  reservationAmount?: number; // Monto Reserva
  totalSaleAmount?: number;   // Monto Venta Total (Agreed price)
  
  // Calculated dynamically usually, but stored for snapshot if sold
  costFood: number; 
  costMaintenance: number;
  costTotal: number;
  
  priceSale: number;
  utility: number;
  
  // Client Info
  clientName: string;
  clientPhone: string;
  city: string;
  
  // Meta
  photoUrl?: string; // base64 or placeholder
  microchip: string;
  salesPerson: string;
  leadSource: string;
  comments: string;
}

export interface FilterState {
  search: string;
  species: string;
  status: string;
  startDate: string;
  endDate: string;
}

export type Page = 'dashboard' | 'inventory' | 'add-pet' | 'ai-assistant' | 'expenses' | 'appointments';