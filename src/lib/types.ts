
export interface Customer {
  id: string; // Firestore document ID
  name: string;
  docType?: 'cpf' | 'cnpj' | 'none';
  cpfCnpj?: string;
  address: string;
  number: string;
  complemento?: string;
  city: string;
  state: string;
  cep: string;
  phone: string;
}

export interface Product {
  id: string; // Firestore document ID
  code: string;
  name: string;
  description?: string;
  price?: number;
}

export interface SaleProductItem {
  productId: string;
  productName?: string; // Denormalized
  quantity: number;
  unitPrice: number; // Denormalized from product at time of sale
  totalPrice: number;
}

export interface Sale {
  id: string; // Firestore document ID
  saleCode: string; // User-friendly 5-digit ID
  customerId: string;
  customerName?: string; // Denormalized
  customerAddress?: string; // Denormalized
  customerPhone?: string; // Denormalized for WhatsApp integration
  items: SaleProductItem[];
  description?: string;
  totalAmount: number;
  saleDate: string | Date; // ISO string
  isPaid: boolean;
  paymentDate?: string | Date | null; // ISO string or null
  isDelivered: boolean;
  deliveryDate: string | Date; // ISO string - PLANNED delivery date
  actualDeliveryDate?: string | Date | null; // ISO string or null - ACTUAL delivery date
}

export interface Note {
  id: string; // Firestore document ID
  title: string;
  description?: string;
  isPinned: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

// Tipos para Gerenciamento de Usuários
export interface UserActionPermissions {
  view: boolean;
  add: boolean;
  edit: boolean;
  delete: boolean;
}

export const APP_MODULES = ['customers', 'products', 'sales', 'notes', 'financial', 'users', 'deliveries', 'system_logs', 'ranking'] as const;
export type AppModule = typeof APP_MODULES[number];

export type AppModulePermissions = {
  [K in AppModule]: UserActionPermissions;
};

export interface User {
  id: string; // Firestore document ID
  username: string;
  password?: string;
  permissions: AppModulePermissions;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

// Tipo para Log do Sistema
export interface SystemLog {
  id: string; // Firestore document ID
  timestamp: string; // ISO string
  username: string;
  action: string; // Ex: "Cliente criado", "Produto atualizado"
  details?: Record<string, any>; // Opcional: para informações adicionais, ex: { customerId: '123', customerName: 'John Doe' }
}

    