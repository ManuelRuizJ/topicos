/* eslint-disable react-refresh/only-export-components */
import {
  Award, Baby, Bike, BookOpen, Briefcase, Bus, Car, Coffee, Coins, Dog, Dumbbell, Gamepad2, Gift, GraduationCap,
  HeartPulse, Home, Laptop, Music, Package, Plane, Plug, Shield, ShoppingBag, Smartphone, Sparkles, Tag, Target,
  Utensils, Wallet, Shirt, PiggyBank, Ticket, Wifi, Palette,
} from "lucide-react"

export const ICONOS = {
  utensils: Utensils, coffee: Coffee, bus: Bus, car: Car, bike: Bike, "graduation-cap": GraduationCap,
  "book-open": BookOpen, "gamepad-2": Gamepad2, music: Music, ticket: Ticket, "heart-pulse": HeartPulse,
  dumbbell: Dumbbell, plug: Plug, wifi: Wifi, smartphone: Smartphone, home: Home, package: Package,
  "shopping-bag": ShoppingBag, shirt: Shirt, gift: Gift, dog: Dog, baby: Baby, palette: Palette, award: Award,
  briefcase: Briefcase, coins: Coins, wallet: Wallet, "piggy-bank": PiggyBank, laptop: Laptop, plane: Plane,
  shield: Shield, target: Target, sparkles: Sparkles, tag: Tag,
}

export const PALETA = [
  "#22d3ee", "#38bdf8", "#818cf8", "#a78bfa", "#c084fc", "#f472b6", "#fb7185",
  "#f97316", "#fbbf24", "#facc15", "#a3e635", "#4ade80", "#34d399", "#94a3b8",
]

export function Icono({ nombre, size = 18, ...props }) {
  const Componente = ICONOS[nombre] ?? Tag
  return <Componente size={size} {...props} />
}
