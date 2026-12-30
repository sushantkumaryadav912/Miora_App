import {
  Utensils, Car, Home, ShoppingCart, Film, Heart, Plane, GraduationCap,
  Gift, Wrench, Phone, Zap, Droplet, Wifi, Baby, PawPrint, Dumbbell,
  Book, Briefcase, PiggyBank, CreditCard, Receipt, Coffee, Bus,
  Smartphone, Tv, Trash2, Stethoscope, Pill, Shirt, Sparkles, Circle,
  type LucideIcon,
} from 'lucide-react-native';

const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  car: Car,
  home: Home,
  shopping: ShoppingCart,
  entertainment: Film,
  film: Film,
  health: Heart,
  heart: Heart,
  travel: Plane,
  education: GraduationCap,
  graduation: GraduationCap,
  gifts: Gift,
  maintenance: Wrench,
  phone: Phone,
  electricity: Zap,
  water: Droplet,
  internet: Wifi,
  kids: Baby,
  pets: PawPrint,
  fitness: Dumbbell,
  books: Book,
  work: Briefcase,
  savings: PiggyBank,
  card: CreditCard,
  receipt: Receipt,
  coffee: Coffee,
  transport: Bus,
  mobile: Smartphone,
  streaming: Tv,
  groceries: ShoppingCart,
  medical: Stethoscope,
  pharmacy: Pill,
  clothing: Shirt,
  misc: Sparkles,
  circle: Circle,
  trash: Trash2,
};

export const CATEGORY_ICONS = Object.keys(ICON_MAP);

export function getCategoryIcon(name: string): LucideIcon {
  return ICON_MAP[name] ?? Circle;
}

export const CATEGORY_COLORS = [
  '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
  '#06b6d4', '#a855f7',
];

export const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', icon: 'utensils', color: '#f59e0b' },
  { name: 'Transport', icon: 'car', color: '#0ea5e9' },
  { name: 'Shopping', icon: 'shopping', color: '#ec4899' },
  { name: 'Entertainment', icon: 'film', color: '#8b5cf6' },
  { name: 'Health', icon: 'heart', color: '#ef4444' },
  { name: 'Bills & Utilities', icon: 'receipt', color: '#14b8a6' },
  { name: 'Groceries', icon: 'shopping', color: '#10b981' },
  { name: 'Subscriptions', icon: 'streaming', color: '#6366f1' },
  { name: 'Random / Misc', icon: 'misc', color: '#f97316' },
  { name: 'Education', icon: 'graduation', color: '#06b6d4' },
];
