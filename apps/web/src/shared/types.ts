export type ScentIntensity = 'LIGHT' | 'MEDIUM' | 'STRONG'
export type LongevityPreference = 'SHORT' | 'MODERATE' | 'LONG'

export interface Perfume {
  id: string
  sku: string
  name: string
  brand: string
  price: number | string
  fragranceFamily: string
  notes: string[]
  tags: string[]
  intensity?: ScentIntensity | null
  longevity?: LongevityPreference | null
  description?: string | null
  descriptionAr?: string | null
  translationStale?: boolean
  imageStoragePath?: string | null
  imageUrl?: string | null
  availableStock?: number
  inStock?: boolean
  active?: boolean
  createdAt?: string
  updatedAt?: string
  collection?: string | null
  size?: string | null
  gender?: string | null
  country?: string | null
  referenceCode?: string | null
  barcode?: string | null
  productionDate?: string | null
  expirationDate?: string | null
  shortDescription?: string | null
}

export interface RecommendationItem {
  id: string
  rank: number
  score: number | string
  reason: string
  perfume: Perfume
}

export interface RecommendationResponse {
  preferenceId: string
  recommendationRunId: string
  recommendationEngine: {
    type: 'AI' | 'RULE_BASED'
    provider: string | null
    model: string | null
  }
  recommendations: RecommendationItem[]
  guestToken?: string
  guestTokenExpiresAt?: string
}

export interface RecommendationRequest {
  recipientName: string
  age?: number
  recipientGender?: 'FEMALE' | 'MALE' | 'OTHER' | 'PREFER_NOT_TO_SAY'
  interests?: string[]
  budget: number
  description?: string
  preferredNotes?: string[]
  fragrancePreferences?: string[]
  intensity?: ScentIntensity
  longevity?: LongevityPreference
  fragranceStyle?: string
}

export interface CreateOrderRequest {
  preferenceId: string
  recommendationRunId: string
  selectedPerfumeId: string
  source: 'WEB'
  deliveryMethod: 'PICKUP' | 'DELIVERY'
  recipientFullName?: string
  recipientPhone?: string
  deliveryCity?: string
  deliveryArea?: string
  deliveryStreet?: string
  deliveryBuilding?: string
  deliveryNotes?: string
  contactEmail: string
  contactPhone?: string
  giftMessageType?: 'NONE' | 'TEXT' | 'VOICE'
  messageText?: string
}

export interface CreatedOrder {
  id: string
  orderNumber: string
  status: string
  unitPrice: number
  deliveryFee?: number
  total?: number
  trackingToken?: string
  trackingPath?: string
  giftMessage?: {
    type: string
    messageText?: string | null
    voiceReady?: boolean
    qrAssociated?: boolean
    qrUrl?: string | null
  }
}

export interface TrackingOrder {
  id: string
  orderNumber: string
  source: string
  status: string
  unitPrice: number
  createdAt: string
  updatedAt: string
  perfume?: Perfume | null
  recipientName?: string | null
  hardware?: {
    status: string
    errorCode?: string | null
    errorMessage?: string | null
  } | null
  giftMessage?: {
    type: string
    messageText?: string | null
    voiceReady?: boolean
    qrAssociated?: boolean
    qrUrl?: string | null
    qrAssociatedAt?: string | null
  } | null
}

export interface AuthUser {
  id: string
  email: string
  name?: string | null
  role: 'USER' | 'ADMIN' | string
}

export interface AuthSession {
  user: AuthUser
  accessToken: string
  refreshToken: string
  expiresAt?: number
}

export interface AdminPerfumesResponse {
  success: boolean
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPreviousPage: boolean
  }
  perfumes: Perfume[]
}

export interface AdminDashboardResponse {
  success: boolean
  statistics: {
    users: { total: number; active: number; deleted: number }
    perfumes: { total: number; active: number; inactive: number }
    inventory: { bins: number; totalQuantity: number; totalReservedQuantity: number }
    orders: { total: number; processing: number; completed: number; failed: number; cancelled: number }
    payments: { total: number; paid: number; pending: number; failed: number; refunded: number }
    hardware: { totalJobs: number; active: number; errors: number }
    support: { totalTickets: number; openTickets: number; newContactMessages: number }
    qrCodes: { total: number; assigned: number; unassigned: number }
  }
}

export interface AdminPerfumePayload {
  sku: string
  name: string
  brand: string
  price: number
  fragranceFamily: string
  notes: string[]
  tags: string[]
  intensity?: ScentIntensity
  longevity?: LongevityPreference
  description?: string
  collection?: string | null
  size?: string | null
  gender?: string | null
  country?: string | null
  referenceCode?: string | null
  barcode?: string | null
  productionDate?: string | null
  expirationDate?: string | null
  shortDescription?: string | null
}
