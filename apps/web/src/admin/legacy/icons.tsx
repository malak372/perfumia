import type { SVGProps } from 'react'

type Props = Omit<SVGProps<SVGSVGElement>, 'name'> & { size?: number }
export type IconName = 'AlertTriangle' | 'ArrowDownToLine' | 'Bell' | 'Boxes' | 'BrainCircuit' | 'ChevronDown' | 'ChevronLeft' | 'ChevronRight' | 'CheckCircle2' | 'CircleDollarSign' | 'Clock3' | 'CreditCard' | 'Eye' | 'EyeOff' | 'FileDown' | 'Gauge' | 'Gift' | 'Headphones' | 'ImagePlus' | 'Link2Off' | 'LockKeyhole' | 'LogOut' | 'Mail' | 'Menu' | 'MessageSquareReply' | 'PackageCheck' | 'PackageSearch' | 'Pencil' | 'Plus' | 'Power' | 'PowerOff' | 'QrCode' | 'RefreshCw' | 'Reply' | 'RotateCcw' | 'Search' | 'Settings' | 'ShieldCheck' | 'ShoppingBag' | 'SlidersHorizontal' | 'Sparkles' | 'Trash2' | 'Unlock' | 'Users' | 'Warehouse' | 'X' | 'XCircle'

const icons: Record<IconName, string> = {
  AlertTriangle: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 4h.01"/>',
  ArrowDownToLine: '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
  Bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"/>',
  Boxes: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="8" y="13" width="8" height="8" rx="1"/>',
  BrainCircuit: '<path d="M12 6c-1-4-7-3-7 1-3 1-3 5 0 6-1 4 4 7 7 4m0-11c1-4 7-3 7 1 3 1 3 5 0 6 1 4-4 7-7 4V6M8 10h2m4 3h2"/>',
  ChevronDown: '<path d="m6 9 6 6 6-6"/>',
  ChevronLeft: '<path d="m15 6-6 6 6 6"/>',
  ChevronRight: '<path d="m9 6 6 6-6 6"/>',
  CheckCircle2: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
  Clock3: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6h4"/>',
  CreditCard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  CircleDollarSign: '<circle cx="12" cy="12" r="9"/><path d="M15 8H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H9m3-15v2m0 14v-2"/>',
  Eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  EyeOff: '<path d="M3 3 21 21M2 12s4-7 10-7 10 7 10 7a16 16 0 0 1-3 4M9 18a11 11 0 0 1-7-6"/>',
  FileDown: '<path d="M6 2h8l4 4v7M6 2v20h12v-4M14 2v5h4m-6 3v9m-4-4 4 4 4-4"/>',
  Gauge: '<path d="M4 18a9 9 0 1 1 16 0M12 13l5-5M5 18h14"/>',
  Gift: '<rect x="3" y="10" width="18" height="11" rx="2"/><path d="M12 10v11M3 14h18M12 10s-7 0-7-4 6-4 7 4m0 0s7 0 7-4-6-4-7 4"/>',
  Headphones: '<path d="M3 13v-2a9 9 0 0 1 18 0v2M3 13h4v8H5a2 2 0 0 1-2-2v-6Zm18 0h-4v8h2a2 2 0 0 0 2-2v-6Z"/>',
  ImagePlus: '<rect x="2" y="3" width="20" height="18" rx="2"/><path d="m3 17 6-6 5 5 3-3 4 4M15 7v4m-2-2h4"/>',
  Link2Off: '<path d="M8 8H6a4 4 0 0 0 0 8h2m8 0h2a4 4 0 0 0 0-8h-2M3 3l18 18"/>',
  LockKeyhole: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v3"/>',
  LogOut: '<path d="M10 4H4v16h6M14 8l4 4-4 4M18 12H9"/>',
  Mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m2 7 10 7 10-7"/>',
  Menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  MessageSquareReply: '<path d="M21 12V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11l5 3V12ZM13 8l-3 3 3 3M10 11h7"/>',
  PackageCheck: '<path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10m3-7 2 2 4-4"/>',
  PackageSearch: '<path d="m12 2 9 5v7M12 2 3 7v10l9 5 4-2M3 7l9 5 9-5M12 12v10"/><circle cx="18" cy="18" r="3"/><path d="m20.5 20.5 2 2"/>',
  Pencil: '<path d="m4 20 4.2-1 11-11a2 2 0 0 0-3-3L5.2 16 4 20Z"/>',
  Plus: '<path d="M12 5v14M5 12h14"/>',
  Power: '<path d="M12 2v10M6 5a9 9 0 1 0 12 0"/>',
  PowerOff: '<path d="M12 2v10M6 5a9 9 0 1 0 12 0M3 3l18 18"/>',
  QrCode: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zm5 0h2v6h-2zM14 20h3"/>',
  RefreshCw: '<path d="M20 8A8 8 0 0 0 6 5L4 7m0-4v4h4M4 16a8 8 0 0 0 14 3l2-2m0 4v-4h-4"/>',
  Reply: '<path d="m10 8-6 5 6 5v-3h4a6 6 0 0 1 6 6v-4a9 9 0 0 0-9-9h-1V8Z"/>',
  RotateCcw: '<path d="M3 12a9 9 0 1 0 3-7l-3 3m0-6v6h6"/>',
  Search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  Settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  ShieldCheck: '<path d="m12 2 9 4v6c0 6-4 9-9 10-5-1-9-4-9-10V6l9-4Zm-4 10 3 3 5-6"/>',
  ShoppingBag: '<path d="M5 8h14l1 13H4L5 8Zm4 1V6a3 3 0 0 1 6 0v3"/>',
  SlidersHorizontal: '<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  Sparkles: '<path d="m12 2-2.5 7.5L2 12l7.5 2.5L12 22l2.5-7.5L22 12l-7.5-2.5L12 2Z"/>',
  Trash2: '<path d="M4 7h16M9 4h6M6 7l1 14h10l1-14M10 11v6m4-6v6"/>',
  Unlock: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0"/>',
  Users: '<circle cx="9" cy="8" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 5a3 3 0 0 1 0 6m0 4a5 5 0 0 1 5 5"/>',
  Warehouse: '<path d="M2 9 12 3l10 6v12H2V9Zm5 12v-8h10v8M2 9h20"/>',
  X: '<path d="M5 5 19 19M19 5 5 19"/>',
  XCircle: '<circle cx="12" cy="12" r="10"/><path d="M8 8 16 16M16 8l-8 8"/>',
}
// Paths are compiled constants, never user-supplied.
export function LegacyIcon({ name, size = 19, ...props }: Props & { name: IconName }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props} dangerouslySetInnerHTML={{__html: icons[name]}} />
}
export const AlertTriangle = (props: Props) => <LegacyIcon name="AlertTriangle" {...props} />
export const ArrowDownToLine = (props: Props) => <LegacyIcon name="ArrowDownToLine" {...props} />
export const Bell = (props: Props) => <LegacyIcon name="Bell" {...props} />
export const Boxes = (props: Props) => <LegacyIcon name="Boxes" {...props} />
export const BrainCircuit = (props: Props) => <LegacyIcon name="BrainCircuit" {...props} />
export const ChevronDown = (props: Props) => <LegacyIcon name="ChevronDown" {...props} />
export const ChevronLeft = (props: Props) => <LegacyIcon name="ChevronLeft" {...props} />
export const ChevronRight = (props: Props) => <LegacyIcon name="ChevronRight" {...props} />
export const CheckCircle2 = (props: Props) => <LegacyIcon name="CheckCircle2" {...props} />
export const Clock3 = (props: Props) => <LegacyIcon name="Clock3" {...props} />
export const CreditCard = (props: Props) => <LegacyIcon name="CreditCard" {...props} />
export const CircleDollarSign = (props: Props) => <LegacyIcon name="CircleDollarSign" {...props} />
export const Eye = (props: Props) => <LegacyIcon name="Eye" {...props} />
export const EyeOff = (props: Props) => <LegacyIcon name="EyeOff" {...props} />
export const FileDown = (props: Props) => <LegacyIcon name="FileDown" {...props} />
export const Gauge = (props: Props) => <LegacyIcon name="Gauge" {...props} />
export const Gift = (props: Props) => <LegacyIcon name="Gift" {...props} />
export const Headphones = (props: Props) => <LegacyIcon name="Headphones" {...props} />
export const ImagePlus = (props: Props) => <LegacyIcon name="ImagePlus" {...props} />
export const Link2Off = (props: Props) => <LegacyIcon name="Link2Off" {...props} />
export const LockKeyhole = (props: Props) => <LegacyIcon name="LockKeyhole" {...props} />
export const LogOut = (props: Props) => <LegacyIcon name="LogOut" {...props} />
export const Mail = (props: Props) => <LegacyIcon name="Mail" {...props} />
export const Menu = (props: Props) => <LegacyIcon name="Menu" {...props} />
export const MessageSquareReply = (props: Props) => <LegacyIcon name="MessageSquareReply" {...props} />
export const PackageCheck = (props: Props) => <LegacyIcon name="PackageCheck" {...props} />
export const PackageSearch = (props: Props) => <LegacyIcon name="PackageSearch" {...props} />
export const Pencil = (props: Props) => <LegacyIcon name="Pencil" {...props} />
export const Plus = (props: Props) => <LegacyIcon name="Plus" {...props} />
export const Power = (props: Props) => <LegacyIcon name="Power" {...props} />
export const PowerOff = (props: Props) => <LegacyIcon name="PowerOff" {...props} />
export const QrCode = (props: Props) => <LegacyIcon name="QrCode" {...props} />
export const RefreshCw = (props: Props) => <LegacyIcon name="RefreshCw" {...props} />
export const Reply = (props: Props) => <LegacyIcon name="Reply" {...props} />
export const RotateCcw = (props: Props) => <LegacyIcon name="RotateCcw" {...props} />
export const Search = (props: Props) => <LegacyIcon name="Search" {...props} />
export const Settings = (props: Props) => <LegacyIcon name="Settings" {...props} />
export const ShieldCheck = (props: Props) => <LegacyIcon name="ShieldCheck" {...props} />
export const ShoppingBag = (props: Props) => <LegacyIcon name="ShoppingBag" {...props} />
export const SlidersHorizontal = (props: Props) => <LegacyIcon name="SlidersHorizontal" {...props} />
export const Sparkles = (props: Props) => <LegacyIcon name="Sparkles" {...props} />
export const Trash2 = (props: Props) => <LegacyIcon name="Trash2" {...props} />
export const Unlock = (props: Props) => <LegacyIcon name="Unlock" {...props} />
export const Users = (props: Props) => <LegacyIcon name="Users" {...props} />
export const Warehouse = (props: Props) => <LegacyIcon name="Warehouse" {...props} />
export const X = (props: Props) => <LegacyIcon name="X" {...props} />
export const XCircle = (props: Props) => <LegacyIcon name="XCircle" {...props} />
