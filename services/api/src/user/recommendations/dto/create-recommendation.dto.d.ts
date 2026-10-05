export declare class CreateRecommendationDto {
    recipientName: string;
    age?: number;
    recipientGender?: 'FEMALE' | 'MALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
    interests?: string[];
    budget: number;
    description?: string;
    preferredNotes?: string[];
    fragrancePreferences?: string[];
    intensity?: 'LIGHT' | 'MEDIUM' | 'STRONG';
    longevity?: 'SHORT' | 'MODERATE' | 'LONG';
    fragranceStyle?: string;
}
