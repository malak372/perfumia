import {
  Boxes,
  BrainCircuit,
  CircleDollarSign,
  Gauge,
  Gift,
  Headphones,
  Mail,
  PackageSearch,
  QrCode,
  Settings,
  ShoppingBag,
  Sparkles,
  Users,
  Warehouse,
} from 'lucide-react';

export const NAVIGATION = [
  { label: 'Overview', path: '/admin', icon: Gauge, exact: true },
  { label: 'Users', path: '/admin/users', icon: Users },
  { label: 'Perfumes', path: '/admin/perfumes', icon: Sparkles },
  { label: 'Inventory', path: '/admin/inventory', icon: Warehouse },
  { label: 'Storage Bins', path: '/admin/bins', icon: Boxes },
  { label: 'Orders', path: '/admin/orders', icon: ShoppingBag },
  { label: 'Payments', path: '/admin/payments', icon: CircleDollarSign },
  { label: 'QR Codes', path: '/admin/qr-codes', icon: QrCode },
  { label: 'Hardware Jobs', path: '/admin/hardware-jobs', icon: PackageSearch },
  { label: 'AI Models', path: '/admin/ai-models', icon: BrainCircuit },
  { label: 'Support', path: '/admin/support-tickets', icon: Headphones },
  { label: 'Contact Messages', path: '/admin/contact-messages', icon: Mail },
  { label: 'System Settings', path: '/admin/system-settings', icon: Settings },
];

export const QUICK_LINKS = [
  { label: 'Generate gift QR batch', path: '/admin/qr-codes', icon: Gift },
];
