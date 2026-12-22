export type Lang = 'en' | 'mr' | 'hi';
export type UserRole = 'owner' | 'manager' | 'staff';
export type NavView = 'dashboard' | 'orders' | 'billing' | 'labels' | 'settings';
export type OrderStatus = 'received' | 'ready' | 'delivered' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type PaymentMode = 'Cash' | 'UPI' | 'Card';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  shopId: string;
  shopName: string;
}

export interface ShopDto {
  id: string;
  name: string;
  phone: string;
  address: string;
  gstin: string;
}

export interface CounterDto {
  nextValue: number;
  prefix: string;
  resetPolicy: 'none' | 'yearly_fy' | 'yearly_cal';
}

export interface PosConfigDto {
  lang: Lang;
  footer: string;
  waTpl: string;
  defaultDueDays: number;
  expressPct: number;
  gstOn: boolean;
  gstRatePct: number;
  maxStaffDiscountPct: number;
  maxStaffDiscountPaise: number;
  unclaimedReminderDays: number;
  labelServiceIds: string[];
}

export interface ServiceDto {
  id: string;
  code: string;
  iconKey: string;
  colorHex: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  sortOrder: number;
  isLabelDefault: boolean;
  isHidden: boolean;
}

export interface CategoryDto {
  id: string;
  slug: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  sortOrder: number;
  isHidden: boolean;
}

export interface GarmentDto {
  id: string;
  categoryId: string;
  slug: string;
  iconKey: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  sortOrder: number;
  isHidden: boolean;
}

export interface PriceDto {
  id: string;
  garmentId: string;
  serviceId: string;
  pricePaise: number;
}

export interface OrderLineDto {
  id: string;
  garmentId: string | null;
  serviceId: string | null;
  garmentName: string;
  serviceName: string;
  serviceCode: string;
  isCustom: boolean;
  qty: number;
  ratePaise: number;
  lineTotalPaise: number;
  lineNote: string;
}

export interface PaymentDto {
  id: string;
  mode: PaymentMode;
  amountPaise: number;
  isRefund: boolean;
  note: string;
  receivedAt: string;
}

export interface OrderDto {
  id: string;
  clientUuid: string | null;
  billNumber: string;
  billSeq: number;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  shopSnap: {
    name: string;
    phone: string;
    address: string;
    gstin: string;
    footer: string;
  };
  status: OrderStatus;
  dueDate: string;
  dueNice: string;
  businessDate: string;
  createdNice: string;
  subtotalPaise: number;
  express: boolean;
  expressPct: number;
  expressSurchargePaise: number;
  discountPaise: number;
  gstEnabled: boolean;
  gstRateBps: number;
  gstPaise: number;
  totalPaise: number;
  paidPaise: number;
  balancePaise: number;
  paymentStatus: PaymentStatus;
  lastPaymentMode: PaymentMode | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
  lines: OrderLineDto[];
  payments: PaymentDto[];
}

export interface LabelItemDto {
  id: string;
  orderLineId: string | null;
  serviceId: string | null;
  itemName: string;
  serviceCode: string;
  qty: number;
  checked: boolean;
}

export interface LabelTaskDto {
  id: string;
  orderId: string;
  billNumber: string;
  customerName: string;
  tagged: boolean;
  taggedAt: string | null;
  createdAt?: string;
  updatedAt: string;
  items: LabelItemDto[];
}

export interface CustomerDto {
  id: string;
  name: string;
  phone: string;
  notes: string;
}

export interface BootstrapPayload {
  todayIst: string;
  user: UserDto;
  csrfToken: string;
  shop: ShopDto;
  counter: CounterDto;
  config: PosConfigDto;
  catalog: {
    services: ServiceDto[];
    categories: CategoryDto[];
    garments: GarmentDto[];
    prices: PriceDto[];
  };
  kpis: {
    todayBilledPaise: number;
    todayCount: number;
    totalOrdersCount: number;
    unpaidTotalPaise: number;
  };
  orders: OrderDto[];
  labelTasks: LabelTaskDto[];
  customers: CustomerDto[];
}

export interface DraftLine {
  localKey: string;
  garmentId: string | null;
  serviceId: string;
  customName?: string;
  isCustom: boolean;
  qty: number;
  ratePaise: number;
  lineNote?: string;
}
