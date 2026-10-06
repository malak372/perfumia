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
  imageUrl?: string | null
  availableStock?: number
  inStock?: boolean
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
