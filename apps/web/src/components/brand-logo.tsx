"use client";

import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 38, className }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 drop-shadow-md", className)}
      aria-label="NEXORA Brand Logo"
    >
      <defs>
        <linearGradient id="nexoraBgComp" x1="8" y1="8" x2="120" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1324" />
          <stop offset="55%" stopColor="#13223D" />
          <stop offset="100%" stopColor="#090F1D" />
        </linearGradient>
        <linearGradient id="nexoraGoldComp" x1="24" y1="24" x2="104" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="nexoraGoldSoftComp" x1="24" y1="96" x2="104" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="120"
        height="120"
        rx="28"
        fill="url(#nexoraBgComp)"
        stroke="url(#nexoraGoldComp)"
        strokeWidth="4"
      />
      <rect
        x="13"
        y="13"
        width="102"
        height="102"
        rx="21"
        stroke="#F59E0B"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <path
        d="M34 94V34H47.5L80.5 74.5V34H94V94H80.5L47.5 53.5V94H34Z"
        fill="url(#nexoraGoldComp)"
      />
      <path
        d="M94 24L98.5 31.5L106 36L98.5 40.5L94 48L89.5 40.5L82 36L89.5 31.5L94 24Z"
        fill="url(#nexoraGoldSoftComp)"
      />
      <circle cx="40.75" cy="24" r="3.5" fill="#FDE68A" />
    </svg>
  );
}
