import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
export const ArrowUpRight = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
export const ArrowRight = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M5 12h14"/><path d="m14 7 5 5-5 5"/></svg>
export const Sparkles = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="m12 3-1.1 3.1a6 6 0 0 1-3.8 3.8L4 11l3.1 1.1a6 6 0 0 1 3.8 3.8L12 19l1.1-3.1a6 6 0 0 1 3.8-3.8L20 11l-3.1-1.1a6 6 0 0 1-3.8-3.8L12 3Z"/><path d="m19 3-.4 1.1a2.5 2.5 0 0 1-1.5 1.5L16 6l1.1.4a2.5 2.5 0 0 1 1.5 1.5L19 9l.4-1.1a2.5 2.5 0 0 1 1.5-1.5L22 6l-1.1-.4a2.5 2.5 0 0 1-1.5-1.5L19 3Z"/></svg>
export const Bag = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M6.5 8h11l1 12h-13l1-12Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>
export const User = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><circle cx="12" cy="8" r="3.4"/><path d="M5.5 20c.8-4 3-6 6.5-6s5.7 2 6.5 6"/></svg>
export const Search = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>
export const Heart = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M20.8 4.7a5.4 5.4 0 0 0-7.6 0L12 5.9l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.7a5.4 5.4 0 0 0 0-7.6Z"/></svg>
export const Gift = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M7.5 9C5 9 4.5 5.5 6.5 4.5 9 3.3 12 8 12 9M16.5 9c2.5 0 3-3.5 1-4.5C15 3.3 12 8 12 9"/></svg>
export const Box = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.4 7.7 7.6 4.4 7.6-4.4M12 12v9"/></svg>
export const Qr = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 14h2v4h-2zM14 18h4v2h-4z"/></svg>
export const Message = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M20 15a4 4 0 0 1-4 4H8l-4 3v-7a4 4 0 0 1-1-2.6V8a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4v7Z"/></svg>
export const Check = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="m5 12 4 4L19 6"/></svg>
export const ChevronLeft = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="m15 18-6-6 6-6"/></svg>
export const X = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="m6 6 12 12M18 6 6 18"/></svg>
export const Camera = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M4 7h3l1.5-2h7L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg>
export const Lock = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
export const Play = (p:P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M8.2 5.5c0-1.1 1.2-1.8 2.2-1.2l8.2 5.5c.9.6.9 1.9 0 2.5l-8.2 5.5c-1 .7-2.2 0-2.2-1.2v-11Z"/></svg>
export const DashboardIcon = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
export const BottleIcon = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M9 3h6v4l2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9l2-2V3Z"/><path d="M9 7h6M8 12h8"/></svg>
export const Plus = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M12 5v14M5 12h14"/></svg>
export const Edit = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="m4 20 4.2-1 10.6-10.6a2 2 0 0 0-2.8-2.8L5.4 16.2 4 20Z"/><path d="m14.5 7.1 2.8 2.8"/></svg>
export const Upload = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 20h14"/></svg>
export const LogOut = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9"/></svg>
export const MenuDots = (p:P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>

export const Bell = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/><path d="M10 21h4"/></svg>
export const Settings = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><circle cx="12" cy="12" r="3.25"/><path d="M9.2 3.7h5.6l.8 2.2 1.5.9 2.3-.4 2.5 4.6-1.6 1.8v1.7l1.6 1.8-2.5 4.6-2.3-.4-1.5.9-.8 2.2H9.2l-.8-2.2-1.5-.9-2.3.4-2.5-4.6 1.6-1.8v-1.7l-1.6-1.8 2.5-4.6 2.3.4 1.5-.9.8-2.2Z" transform="translate(0 -1.5) scale(1 .94)"/></svg>
export const ChevronDown = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><path d="m6 9 6 6 6-6"/></svg>
export const CalendarIcon = (p:P) => <svg viewBox="0 0 24 24" {...base} {...p}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>
