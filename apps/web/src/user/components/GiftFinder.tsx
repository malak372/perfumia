import { useEffect, useMemo, useRef, useState } from 'react'
import { createGuestOrder, createHostedCheckout, suggestPersonalizedMessage, getRecommendations, uploadGiftVoice } from '../../shared/api'
import { readSession } from '../../shared/auth'
import type { CreatedOrder, Perfume, RecommendationItem, RecommendationResponse } from '../../shared/types'
import { ArrowUpRight, Check, ChevronLeft, Sparkles, X } from '../../shared/Icons'
import { PerfumeMedia } from '../../shared/PerfumeMedia'

interface Props { open: boolean; onClose: () => void; perfumes: Perfume[] }
type Stage = 'profile' | 'scent' | 'results' | 'checkout' | 'success'

const occasions = [
  { value: 'Birthday', label: 'Birthday', hint: 'A day worth celebrating' },
  { value: 'Anniversary', label: 'Anniversary', hint: 'A meaningful moment' },
  { value: 'Thank you', label: 'Thank you', hint: 'A thoughtful gesture' },
  { value: 'Just because', label: 'Just because', hint: 'A lovely surprise' },
] as const
const personalities = [
  { value: 'calm', label: 'Calm & gentle', hint: 'Thoughtful, peaceful, kind' },
  { value: 'confident', label: 'Bold & confident', hint: 'Adventurous, self-assured' },
  { value: 'elegant', label: 'Elegant & sophisticated', hint: 'Refined, graceful' },
  { value: 'cheerful', label: 'Cheerful & energetic', hint: 'Bright, playful, lively' },
] as const
const styles = [
  { value: 'classic', label: 'Classic & timeless', hint: 'Polished, traditional style' },
  { value: 'minimal', label: 'Simple & minimal', hint: 'Understated, effortless style' },
  { value: 'modern', label: 'Modern & trendy', hint: 'Fresh, contemporary style' },
  { value: 'expressive', label: 'Creative & expressive', hint: 'Distinctive, playful style' },
] as const
const progress: Record<Stage, number> = { profile: 20, scent: 42, results: 64, checkout: 86, success: 100 }
const formatPrice = (value: number | string) => `$${Number(value).toFixed(2)}`

// Keep fragrance copy rooted in actual catalog notes, without reusing the same
// generic paragraph for every perfume or implying an unverified wear experience.
const noteDescriptions: { test: RegExp; phrase: string }[] = [
  { test: /pistachio/i, phrase: 'a creamy, gently nutty accent' },
  { test: /vanilla/i, phrase: 'a soft and comforting sweetness' },
  { test: /peach/i, phrase: 'a juicy, sun-ripened fruit character' },
  { test: /citrus|bergamot|lemon|orange|grapefruit|mandarin/i, phrase: 'a fresh, sparkling lift' },
  { test: /rose/i, phrase: 'a romantic floral softness' },
  { test: /jasmine|white floral|tuberose/i, phrase: 'a luminous floral quality' },
  { test: /floral|flower|blossom|peony|violet/i, phrase: 'a delicate floral touch' },
  { test: /amber/i, phrase: 'a warm, resinous richness' },
  { test: /musk/i, phrase: 'a soft and smooth finish' },
  { test: /oud|wood|sandal|cedar/i, phrase: 'a grounded, woody depth' },
  { test: /patchouli/i, phrase: 'an earthy depth' },
  { test: /caramel|chocolate|praline|honey|toffee/i, phrase: 'a delicious, dessert-like richness' },
  { test: /berry|berries|raspberry|strawberry|cherry/i, phrase: 'a lively, fruity sweetness' },
  { test: /apple|pear|fruit/i, phrase: 'a crisp, juicy brightness' },
  { test: /spice|cinnamon|cardamom|pepper/i, phrase: 'a fragrant, spicy warmth' },
  { test: /aquatic|marine|sea|water/i, phrase: 'a refreshing, airy feel' },
]

function naturalJoin(items: string[]): string {
  if (items.length < 2) return items[0] || ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

function fragranceIntro(perfume: Perfume): string {
  const notes = Array.from(new Set((perfume.notes || []).map(n => n.trim()).filter(Boolean))).slice(0, 4)
  const family = (perfume.fragranceFamily || '').trim()
  const kind = family.toLowerCase()
  // Use an existing editorial scent description when the catalog provides one.
  // Skip packaging, manufacturing, ingredients and shipping copy.
  const catalog = [perfume.shortDescription, perfume.description].filter(Boolean).join(' ')
  const sentences = catalog.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter(sentence =>
    sentence.length >= 40 && sentence.length <= 260 &&
    !/(bottle|packag|spray|product details|collection|travel|manufactur|alcohol|aqua|flammable|ingredient|\bml\b|fl\.?\s?oz|china|warning|external use|volume:|brand:|delivery)/i.test(sentence) &&
    /(scent|fragrance|aroma|notes?|floral|fruit|warm|fresh|sweet|wood|amber|musk|vanilla|citrus|perfume)/i.test(sentence),
  )
  const editorial = sentences.slice(0, 4).join(' ')
  const count = editorial.trim().split(/\s+/).length
  if (count >= 50 && count <= 100) return editorial

  if (notes.length >= 2) {
    const has = (part: RegExp) => notes.some(note => part.test(note))
    const noteText = naturalJoin(notes.slice(0, 3).map(note => note.toLowerCase()))
    // Distinct narrative for familiar note combinations, grounded only in listed notes.
    if (has(/pistachio/i) && has(/vanilla/i))
      return `Creamy pistachio and soft vanilla give this ${kind || 'gourmand'} fragrance its inviting, dessert-inspired personality. The nutty quality of pistachio meets vanilla's gentle sweetness, while ${has(/citrus|bergamot|lemon|orange/i) ? 'a touch of citrus adds a bright, lively contrast to the warmer notes' : 'the other listed notes add contrast to the comforting blend'}. The result suggests a playful yet cozy scent profile: a lovely option to explore for someone drawn to sweet, gourmand fragrances with a little character.`
    if (has(/peach/i) && has(/floral|rose|jasmine|flower/i))
      return `Juicy peach brings a cheerful, fruity sparkle to this ${kind || 'fruity floral'} fragrance, balanced by the gentle softness of floral notes. ${has(/musk/i) ? 'Musk adds a smooth, subtle touch that rounds out the sweeter accents.' : 'The combination keeps the fruit and floral qualities in balance.'} Together, the listed notes suggest a lighthearted and romantic scent personality—bright enough to feel playful, yet soft enough to feel graceful. It is an appealing profile for someone who enjoys fresh fruit with a delicate floral twist.`
    if (has(/amber/i) && has(/floral|rose|jasmine|flower/i))
      return `Warm amber meets delicate floral notes in this ${kind || 'floral amber'} fragrance, creating a contrast between soft petals and a richer, enveloping warmth. ${has(/musk/i) ? 'A touch of musk smooths the composition, lending the blend a gentle, understated finish.' : 'The remaining notes add their own dimension to the floral warmth.'} Rather than leaning entirely fresh or entirely deep, its listed notes suggest an elegant balance of softness and richness. A beautiful scent direction for someone who appreciates classic florals with a warmer side.`
    const details = notes.slice(0, 3).map(note => {
      const impression = noteDescriptions.find(entry => entry.test.test(note))?.phrase
      return impression ? `${note.toLowerCase()} brings ${impression}` : `${note.toLowerCase()} adds another facet`
    })
    const mood = /gourmand|sweet/i.test(kind) ? 'comforting and indulgent' : /fruit/i.test(kind) ? 'bright and inviting' : /floral/i.test(kind) ? 'soft and graceful' : /woody|amber|spicy/i.test(kind) ? 'warm and composed' : /fresh|citrus|aquatic/i.test(kind) ? 'fresh and lively' : 'balanced and expressive'
    return `A ${mood} ${kind || 'fragrance'} built around ${noteText}. ${details.join('; ')}. These elements offer contrasting textures within the fragrance's listed scent profile, giving it a character of its own. For someone choosing a gift, the combination is worth considering for its particular mix of notes—not simply because it belongs to a popular fragrance family.`
  }
  if (notes.length === 1) {
    const impression = noteDescriptions.find(entry => entry.test.test(notes[0]))?.phrase
    return `This ${kind || 'fragrance'} features ${notes[0].toLowerCase()} among its listed notes${impression ? `, bringing ${impression}` : ''}. It is a useful starting point for discovering the fragrance's character, especially if that note is already a favorite. The remaining layers have not been described in our catalog, so we prefer to keep the introduction focused on the details we can confirm.`
  }
  return editorial || `Part of our ${family || 'curated'} fragrance selection, this perfume has not yet been given a detailed scent profile in our catalog. We would rather keep the description accurate than invent notes or promise how it will smell. More fragrance details will help make this choice easier to compare with the others.`