"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "ghost" | "danger" | "active";
  size?: "sm" | "md" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "ghost", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors duration-100 select-none cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border-strong",
          "disabled:pointer-events-none disabled:opacity-40",
          variant === "default" &&
            "bg-accent text-accent-fg hover:opacity-90 border border-transparent",
          variant === "secondary" &&
            "bg-elevated text-fg-primary border border-border-subtle hover:bg-hover hover:border-border-strong",
          variant === "ghost" &&
            "text-fg-secondary hover:text-fg-primary hover:bg-hover border border-transparent",
          variant === "active" &&
            "bg-elevated text-fg-primary border border-border-strong",
          variant === "danger" &&
            "text-[var(--timer-danger)] hover:bg-[var(--timer-danger)]/10 border border-transparent hover:border-[var(--timer-danger)]/30",
          size === "sm" && "h-7 px-2 text-xs",
          size === "md" && "h-8 px-3 text-xs",
          size === "icon" && "h-8 w-8 p-0",
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
