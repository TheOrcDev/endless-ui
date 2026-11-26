"use client";

import {
  ArrowRight, Bell, Calendar, Check, ChevronDown, ChevronRight, Download, Gamepad2, Heart, Home, Lock, Mail,
  Moon, Music, Palette, Pause, Pencil, Play, Plus, Rocket, Search, Settings, Sparkles, Star, Sun, Trash2,
  Upload, User, X, Zap, type LucideIcon,
} from "lucide-react";

import type { IconId } from "@/lib/catalog/schema-parts";

const MAP: Record<IconId, LucideIcon> = {
  search: Search, plus: Plus, check: Check, x: X, "chevron-down": ChevronDown, "chevron-right": ChevronRight,
  settings: Settings, user: User, heart: Heart, star: Star, bell: Bell, mail: Mail, download: Download,
  upload: Upload, trash: Trash2, pencil: Pencil, play: Play, pause: Pause, sun: Sun, moon: Moon, lock: Lock,
  zap: Zap, sparkles: Sparkles, gamepad: Gamepad2, rocket: Rocket, music: Music, calendar: Calendar,
  palette: Palette, "arrow-right": ArrowRight, home: Home,
};

export function Icon({ name, size = "1.1em" }: { name: IconId; size?: string }) {
  const C = MAP[name];
  return <C aria-hidden style={{ width: size, height: size, flexShrink: 0 }} strokeWidth={2.25} />;
}
