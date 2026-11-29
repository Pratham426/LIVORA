import Image from "next/image";
import { cn } from "@/lib/utils";

export interface LogoProps {
  size?: "sm" | "md" | "lg";
  priority?: boolean;
  className?: string;
}

const SIZES = {
  sm: { width: 64, height: 42 },
  md: { width: 96, height: 64 },
  lg: { width: 144, height: 96 },
};

export function Logo({
  size = "md",
  priority = false,
  className,
}: LogoProps) {
  const { width, height } = SIZES[size];

  return (
    <div className={cn("inline-flex items-center justify-center shrink-0", className)}>
      <Image
        src="/images/livora-logo.png"
        alt="LIVORA"
        width={width}
        height={height}
        priority={priority}
        className="object-contain max-h-full"
        style={{ width: "auto", height: "auto", maxHeight: height }}
      />
    </div>
  );
}
