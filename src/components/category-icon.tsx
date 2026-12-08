'use client';

import React from 'react';
import {
  AirplaneTilt,
  BookOpen,
  Car,
  FilmSlate,
  ForkKnife,
  Gift,
  Heartbeat,
  House,
  Lightning,
  Question,
  ShoppingCart,
  TShirt,
  type IconWeight,
} from '@phosphor-icons/react';

interface CategoryIconProps {
  name: string;
  className?: string;
  weight?: IconWeight;
}

const CATEGORY_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string; weight?: IconWeight }>
> = {
  ShoppingCart,
  Utensils: ForkKnife,
  Car,
  Zap: Lightning,
  Film: FilmSlate,
  HeartPulse: Heartbeat,
  Shirt: TShirt,
  HelpCircle: Question,
  Gift,
  Home: House,
  BookOpen,
  Plane: AirplaneTilt,
};

export default function CategoryIcon({
  name,
  className,
  weight = 'duotone',
}: CategoryIconProps) {
  const IconComponent = CATEGORY_ICON_MAP[name] || Question;
  return <IconComponent className={className} weight={weight} />;
}
