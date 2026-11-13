import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface DartifyLogoProps {
  size?: number;
  className?: string;
  priority?: boolean;
  forceDark?: boolean;
}

export function DartifyLogo({
  size = 32,
  className,
  priority = true,
  forceDark = false,
}: DartifyLogoProps) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl",
        className
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src="/logo-dark.png"
        alt="Dartify"
        width={size}
        height={size}
        priority={priority}
        className={cn(forceDark ? "block" : "hidden dark:block", "object-contain")}
      />
      <Image
        src="/logo-light.png"
        alt="Dartify"
        width={size}
        height={size}
        priority={priority}
        className={cn(forceDark ? "hidden" : "block dark:hidden", "object-contain")}
      />
    </span>
  );
}
