/* Auto-generated unified Dartify icon set */
import * as React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
}

function createIcon(displayName: string, children: React.ReactNode) {
  const Icon = React.forwardRef<SVGSVGElement, IconProps>(
    ({ size = 24, width, height, className, ...props }, ref) => (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={width ?? size}
        height={height ?? size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        {...props}
      >
        {children}
      </svg>
    )
  );
  Icon.displayName = displayName;
  return Icon;
}

export const AlertCircle = createIcon("AlertCircle", (
  <>
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="8" x2="12" y2="12"/>
    <line x1="12" y1="16" x2="12.01" y2="16"/>
  </>
));
export const ArrowLeft = createIcon("ArrowLeft", (
  <>
    <path d="M19 12H5M11 18l-6-6 6-6"/>
  </>
));
export const ArrowLeftRight = createIcon("ArrowLeftRight", (
  <>
    <path d="m16 3 4 4-4 4"/>
    <path d="M20 7H4"/>
    <path d="m8 21-4-4 4-4"/>
    <path d="M4 17h16"/>
  </>
));
export const ArrowRight = createIcon("ArrowRight", (
  <>
    <path d="M5 12h14M13 6l6 6-6 6"/>
  </>
));
export const Backspace = createIcon("Backspace", (
  <>
    <path d="M8 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-1.42-.59L2.83 13.7a2.5 2.5 0 0 1 0-3.41L6.58 5.59A2 2 0 0 1 8 5z"/>
    <line x1="12" y1="9.5" x2="17" y2="14.5"/>
    <line x1="17" y1="9.5" x2="12" y2="14.5"/>
  </>
));
export const Banknote = createIcon("Banknote", (
  <>
    <rect x="2" y="6" width="20" height="12" rx="2"/>
    <circle cx="12" cy="12" r="2.5"/>
    <line x1="6" y1="12" x2="6.01" y2="12"/>
    <line x1="18" y1="12" x2="18.01" y2="12"/>
  </>
));
export const Bell = createIcon("Bell", (
  <>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
  </>
));
export const BellRing = createIcon("BellRing", (
  <>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
    <path d="M4 2C2.8 3.7 2 5.7 2 8"/>
    <path d="M22 8c0-2.3-.8-4.3-2-6"/>
  </>
));
export const Building = createIcon("Building", (
  <>
    <rect x="4" y="3" width="16" height="18" rx="2"/>
    <path d="M10 21v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4"/>
    <line x1="8" y1="7" x2="9" y2="7"/>
    <line x1="15" y1="7" x2="16" y2="7"/>
    <line x1="8" y1="11" x2="9" y2="11"/>
    <line x1="15" y1="11" x2="16" y2="11"/>
  </>
));
export const Calendar = createIcon("Calendar", (
  <>
    <rect x="3" y="4" width="18" height="18" rx="2"/>
    <line x1="16" y1="2" x2="16" y2="6"/>
    <line x1="8" y1="2" x2="8" y2="6"/>
    <line x1="3" y1="10" x2="21" y2="10"/>
  </>
));
export const Cast = createIcon("Cast", (
  <>
    <path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/>
    <path d="M2 12a9 9 0 0 1 9 9"/>
    <path d="M2 16a5 5 0 0 1 5 5"/>
    <line x1="2" y1="20" x2="2.01" y2="20"/>
  </>
));
export const ChartBar = createIcon("ChartBar", (
  <>
    <line x1="18" y1="20" x2="18" y2="9"/>
    <line x1="12" y1="20" x2="12" y2="4"/>
    <line x1="6" y1="20" x2="6" y2="14"/>
  </>
));
export const Check = createIcon("Check", (
  <>
    <polyline points="4.5 12.5 9.5 17.5 19.5 7.5"/>
  </>
));
export const ChevronDown = createIcon("ChevronDown", (
  <>
    <polyline points="6 9 12 15 18 9"/>
  </>
));
export const ChevronLeft = createIcon("ChevronLeft", (
  <>
    <polyline points="15 18 9 12 15 6"/>
  </>
));
export const ChevronRight = createIcon("ChevronRight", (
  <>
    <polyline points="9 6 15 12 9 18"/>
  </>
));
export const ChevronUp = createIcon("ChevronUp", (
  <>
    <polyline points="18 15 12 9 6 15"/>
  </>
));
export const Clock = createIcon("Clock", (
  <>
    <circle cx="12" cy="12" r="10"/>
    <polyline points="12 6 12 12 16 14"/>
  </>
));
export const Copy = createIcon("Copy", (
  <>
    <rect x="8" y="8" width="13" height="13" rx="2"/>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
  </>
));
export const Crown = createIcon("Crown", (
  <>
    <path d="M3 19h18"/>
    <path d="m3 19 2-11 5 4 2-6 2 6 5-4 2 11H3z"/>
  </>
));
export const Dices = createIcon("Dices", (
  <>
    <rect x="3" y="3" width="18" height="18" rx="3"/>
    <circle cx="8" cy="8" r="1.25" fill="currentColor"/>
    <circle cx="16" cy="16" r="1.25" fill="currentColor"/>
    <circle cx="12" cy="12" r="1.25" fill="currentColor"/>
    <circle cx="16" cy="8" r="1.25" fill="currentColor"/>
    <circle cx="8" cy="16" r="1.25" fill="currentColor"/>
  </>
));
export const Download = createIcon("Download", (
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" y1="15" x2="12" y2="3"/>
  </>
));
export const ExternalLink = createIcon("ExternalLink", (
  <>
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
    <polyline points="15 3 21 3 21 9"/>
    <line x1="10" y1="14" x2="21" y2="3"/>
  </>
));
export const Eye = createIcon("Eye", (
  <>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/>
    <circle cx="12" cy="12" r="3"/>
  </>
));
export const EyeOff = createIcon("EyeOff", (
  <>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.4 0 10 7 10 7a13.16 13.16 0 0 1-3.6 4.67"/>
    <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.6 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>
    <line x1="3" y1="3" x2="21" y2="21"/>
  </>
));
export const Flame = createIcon("Flame", (
  <>
    <path d="M12 2c1.5 3 4 6 4 10a6 6 0 0 1-12 0c0-4 2.5-7 4-10 1 2 2.5 3 4 0z"/>
    <path d="M12 18a2 2 0 0 0 2-2c0-1.5-1-2.5-2-4-1 1.5-2 2.5-2 4a2 2 0 0 0 2 2z"/>
  </>
));
export const GitMerge = createIcon("GitMerge", (
  <>
    <circle cx="18" cy="18" r="3"/>
    <circle cx="6" cy="6" r="3"/>
    <path d="M6 9v12"/>
    <path d="M18 15a9 9 0 0 0-9-9"/>
  </>
));
export const Globe = createIcon("Globe", (
  <>
    <circle cx="12" cy="12" r="10"/>
    <line x1="2" y1="12" x2="22" y2="12"/>
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
  </>
));
export const Hash = createIcon("Hash", (
  <>
    <line x1="4" y1="9" x2="20" y2="9"/>
    <line x1="4" y1="15" x2="20" y2="15"/>
    <line x1="10" y1="3" x2="8" y2="21"/>
    <line x1="16" y1="3" x2="14" y2="21"/>
  </>
));
export const Image = createIcon("Image", (
  <>
    <rect x="3" y="3" width="18" height="18" rx="2"/>
    <circle cx="9" cy="9" r="2"/>
    <path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>
  </>
));
export const Info = createIcon("Info", (
  <>
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="16" x2="12" y2="12"/>
    <line x1="12" y1="8" x2="12.01" y2="8"/>
  </>
));
export const KeyRound = createIcon("KeyRound", (
  <>
    <path d="M2.5 18.5V21a1 1 0 0 0 1 1h3.5v-3h3v-3h2.5l1.6-1.6a6.5 6.5 0 1 0-4.2-4.2L2.5 14.6v3.9z"/>
    <circle cx="16.5" cy="7.5" r="1.5" fill="currentColor"/>
  </>
));
export const Laptop = createIcon("Laptop", (
  <>
    <path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>
  </>
));
export const Layers = createIcon("Layers", (
  <>
    <path d="m12 3 8 4-8 4-8-4 8-4z"/>
    <path d="m4 11 8 4 8-4"/>
    <path d="m4 16 8 4 8-4"/>
  </>
));
export const Lock = createIcon("Lock", (
  <>
    <rect x="4" y="11" width="16" height="10" rx="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    <circle cx="12" cy="16" r="1.5" fill="currentColor"/>
  </>
));
export const LogOut = createIcon("LogOut", (
  <>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
    <polyline points="16 17 21 12 16 7"/>
    <line x1="21" y1="12" x2="9" y2="12"/>
  </>
));
export const Mail = createIcon("Mail", (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2"/>
    <polyline points="3 5 12 13 21 5"/>
  </>
));
export const MapPin = createIcon("MapPin", (
  <>
    <path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0z"/>
    <circle cx="12" cy="10" r="3"/>
  </>
));
export const Maximize = createIcon("Maximize", (
  <>
    <polyline points="15 3 21 3 21 9"/>
    <polyline points="9 21 3 21 3 15"/>
    <polyline points="21 15 21 21 15 21"/>
    <polyline points="3 9 3 3 9 3"/>
  </>
));
export const Medal = createIcon("Medal", (
  <>
    <path d="m7.2 14.8 2.8-9.8L12 7.5l2-2.5 2.8 9.8"/>
    <circle cx="12" cy="16" r="5.5"/>
  </>
));
export const Menu = createIcon("Menu", (
  <>
    <line x1="4" y1="6" x2="20" y2="6"/>
    <line x1="4" y1="12" x2="20" y2="12"/>
    <line x1="4" y1="18" x2="20" y2="18"/>
  </>
));
export const Minimize = createIcon("Minimize", (
  <>
    <polyline points="4 14 10 14 10 20"/>
    <polyline points="20 10 14 10 14 4"/>
    <polyline points="14 20 14 14 20 14"/>
    <polyline points="10 4 10 10 4 10"/>
  </>
));
export const Minus = createIcon("Minus", (
  <>
    <line x1="5" y1="12" x2="19" y2="12"/>
  </>
));
export const Moon = createIcon("Moon", (
  <>
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>
  </>
));
export const MoreVertical = createIcon("MoreVertical", (
  <>
    <circle cx="12" cy="5" r="1.5" fill="currentColor"/>
    <circle cx="12" cy="12" r="1.5" fill="currentColor"/>
    <circle cx="12" cy="19" r="1.5" fill="currentColor"/>
  </>
));
export const Pause = createIcon("Pause", (
  <>
    <line x1="10" y1="4" x2="10" y2="20"/>
    <line x1="14" y1="4" x2="14" y2="20"/>
  </>
));
export const Pencil = createIcon("Pencil", (
  <>
    <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
    <path d="m15 5 4 4"/>
  </>
));
export const Phone = createIcon("Phone", (
  <>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.81.36 1.6.68 2.35a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.75.32 1.54.55 2.35.68a2 2 0 0 1 1.72 2.03z"/>
  </>
));
export const Play = createIcon("Play", (
  <>
    <polygon points="6 4 20 12 6 20 6 4"/>
  </>
));
export const Plus = createIcon("Plus", (
  <>
    <line x1="12" y1="5" x2="12" y2="19"/>
    <line x1="5" y1="12" x2="19" y2="12"/>
  </>
));
export const Qrcode = createIcon("Qrcode", (
  <>
    <rect x="3" y="3" width="7" height="7" rx="1.5"/>
    <rect x="14" y="3" width="7" height="7" rx="1.5"/>
    <rect x="3" y="14" width="7" height="7" rx="1.5"/>
    <path d="M14 14h3v3h-3z"/>
    <path d="M18 18h3v3h-3z"/>
    <line x1="14" y1="21" x2="15" y2="21"/>
    <line x1="21" y1="14" x2="21" y2="15"/>
  </>
));
export const Radio = createIcon("Radio", (
  <>
    <circle cx="12" cy="12" r="2" fill="currentColor"/>
    <path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>
  </>
));
export const RotateCcw = createIcon("RotateCcw", (
  <>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
    <path d="M3 3v5h5"/>
  </>
));
export const RotateCw = createIcon("RotateCw", (
  <>
    <path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/>
    <path d="M21 3v5h-5"/>
  </>
));
export const Search = createIcon("Search", (
  <>
    <circle cx="10.5" cy="10.5" r="6.5"/>
    <line x1="15.5" y1="15.5" x2="20.5" y2="20.5"/>
  </>
));
export const Share = createIcon("Share", (
  <>
    <circle cx="18" cy="5" r="2.5"/>
    <circle cx="6" cy="12" r="2.5"/>
    <circle cx="18" cy="19" r="2.5"/>
    <line x1="8.35" y1="10.82" x2="15.65" y2="6.18"/>
    <line x1="8.35" y1="13.18" x2="15.65" y2="17.82"/>
  </>
));
export const Shield = createIcon("Shield", (
  <>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </>
));
export const Sliders = createIcon("Sliders", (
  <>
    <line x1="4" y1="8" x2="20" y2="8"/>
    <line x1="8" y1="5" x2="8" y2="11"/>
    <line x1="4" y1="16" x2="20" y2="16"/>
    <line x1="16" y1="13" x2="16" y2="19"/>
  </>
));
export const Smartphone = createIcon("Smartphone", (
  <>
    <rect x="5" y="2" width="14" height="20" rx="2.5"/>
    <line x1="10" y1="5" x2="14" y2="5"/>
    <line x1="10" y1="18" x2="14" y2="18"/>
  </>
));
export const Sparkles = createIcon("Sparkles", (
  <>
    <path d="m12 3 1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3zM19 17l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z"/>
  </>
));
export const Spinner = createIcon("Spinner", (
  <>
    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
  </>
));
export const Sun = createIcon("Sun", (
  <>
    <circle cx="12" cy="12" r="4"/>
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
  </>
));
export const Swords = createIcon("Swords", (
  <>
    <path d="m14.5 17.5 3 3 3-3-3-3"/>
    <path d="m2 22 6.5-6.5"/>
    <path d="m9.5 12.5 9.5-9.5 2 2-9.5 9.5"/>
    <path d="m9.5 6.5-3-3-3 3 3 3"/>
    <path d="m22 2-6.5 6.5"/>
  </>
));
export const Tablet = createIcon("Tablet", (
  <>
    <rect x="4" y="2" width="16" height="20" rx="2"/>
    <line x1="12" y1="18" x2="12.01" y2="18"/>
  </>
));
export const Target = createIcon("Target", (
  <>
    <circle cx="12" cy="12" r="9.5"/>
    <circle cx="12" cy="12" r="5.5"/>
    <circle cx="12" cy="12" r="1.75" fill="currentColor"/>
  </>
));
export const Trash = createIcon("Trash", (
  <>
    <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
    <line x1="10" y1="11" x2="10" y2="17"/>
    <line x1="14" y1="11" x2="14" y2="17"/>
  </>
));
export const TrendingUp = createIcon("TrendingUp", (
  <>
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
    <polyline points="16 7 22 7 22 13"/>
  </>
));
export const Trophy = createIcon("Trophy", (
  <>
    <path d="M6 3h12v6a6 6 0 0 1-12 0V3z"/>
    <path d="M6 5H4a2 2 0 0 0-2 2v1a2 2 0 0 0 2 2h2"/>
    <path d="M18 5h2a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-2"/>
    <path d="M12 15v5"/>
    <path d="M8 20h8"/>
    <path d="M6 21h12"/>
  </>
));
export const Tv = createIcon("Tv", (
  <>
    <rect x="2" y="4" width="20" height="13" rx="2"/>
    <line x1="12" y1="17" x2="12" y2="21"/>
    <line x1="8" y1="21" x2="16" y2="21"/>
  </>
));
export const Type = createIcon("Type", (
  <>
    <polyline points="4 7 4 4 20 4 20 7"/>
    <line x1="12" y1="4" x2="12" y2="20"/>
    <line x1="8" y1="20" x2="16" y2="20"/>
  </>
));
export const Upload = createIcon("Upload", (
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="17 8 12 3 7 8"/>
    <line x1="12" y1="3" x2="12" y2="15"/>
  </>
));
export const User = createIcon("User", (
  <>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
    <circle cx="12" cy="7" r="4"/>
  </>
));
export const UserCheck = createIcon("UserCheck", (
  <>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <polyline points="16 11 18 13 22 9"/>
  </>
));
export const UserPlus = createIcon("UserPlus", (
  <>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <line x1="19" y1="8" x2="19" y2="14"/>
    <line x1="16" y1="11" x2="22" y2="11"/>
  </>
));
export const UserX = createIcon("UserX", (
  <>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <line x1="17" y1="11" x2="22" y2="16"/>
    <line x1="22" y1="11" x2="17" y2="16"/>
  </>
));
export const Users = createIcon("Users", (
  <>
    <circle cx="9" cy="7" r="3.5"/>
    <path d="M2 21v-2a6 6 0 0 1 12 0v2"/>
    <path d="M16 3.13a3.5 3.5 0 0 1 0 6.74"/>
    <path d="M17 14a5 5 0 0 1 5 5v2"/>
  </>
));
export const Vibrate = createIcon("Vibrate", (
  <>
    <path d="m2 8 2 2-2 2 2 2-2 2"/>
    <path d="m22 8-2 2 2 2-2 2 2 2"/>
    <rect x="8" y="5" width="8" height="14" rx="1.5"/>
  </>
));
export const Volume2 = createIcon("Volume2", (
  <>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
  </>
));
export const Wifi = createIcon("Wifi", (
  <>
    <path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>
  </>
));
export const WifiOff = createIcon("WifiOff", (
  <>
    <line x1="2" y1="2" x2="22" y2="22"/>
    <path d="M8.5 16.5a5 5 0 0 1 7 0"/>
    <path d="M2 8.82a15 15 0 0 1 4.17-2.65"/>
    <path d="M10.66 5c4.01-.36 8.14.9 11.34 3.82"/>
    <path d="M16.85 11.25a10 10 0 0 1 2.22 1.3"/>
    <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
    <line x1="12" y1="20" x2="12.01" y2="20"/>
  </>
));
export const X = createIcon("X", (
  <>
    <line x1="6" y1="6" x2="18" y2="18"/>
    <line x1="18" y1="6" x2="6" y2="18"/>
  </>
));

// Canonical compatibility aliases and design-system mappings
export const Building2 = Building;
export const ImageIcon = Image;
export const QrCode = Qrcode;
export const Share2 = Share;
export const Loader2 = Spinner;
export const Trash2 = Trash;
export const Delete = Backspace;
export const Edit3 = Pencil;

export const CheckCircle2 = Check;
export const CheckSquare = Check;
export const CheckIcon = Check;
export const ShieldCheck = Check;
export const Save = Check;
export const MailCheck = Mail;

export const Settings = Sliders;
export const Settings2 = Sliders;
export const ArrowDownUp = Sliders;

export const BarChart2 = ChartBar;
export const BarChart3 = ChartBar;

export const Award = Trophy;

export const ChevronRightIcon = ChevronRight;
export const XIcon = X;
export const Ban = X;

export const AlertTriangle = AlertCircle;
export const ShieldAlert = AlertCircle;

export const LayoutGrid = Layers;
export const LayoutDashboard = Layers;
export const ClipboardList = Layers;
export const FileText = Layers;
export const Text = Type;

export const ListPlus = Plus;

export const History = Clock;
export const Zap = Flame;
export const Maximize2 = Maximize;
export const Minimize2 = Minimize;
export const Undo2 = RotateCcw;
