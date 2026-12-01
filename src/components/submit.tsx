"use client";
import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { btnClass } from "./ui";

export function Submit({ children, variant = "primary", size = "md", className = "", ...p }: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" | "lg" }) {
  const { pending } = useFormStatus();
  return (
    <button {...p} type="submit" disabled={pending || p.disabled} className={btnClass(variant, size, className)}>
      {pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  );
}
