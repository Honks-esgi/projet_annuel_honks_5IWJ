"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  containerClassName?: string;
}

export function Input({
  label,
  error,
  leftIcon,
  rightIcon,
  type = "text",
  className,
  containerClassName,
  id,
  ...props
}: InputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const resolvedType = isPassword && showPassword ? "text" : type;

  return (
    <div className={cn("flex flex-col gap-1.5 w-full", containerClassName)}>
      {label && (
        <label
          htmlFor={id}
          className="font-mono text-xs uppercase tracking-wider text-text-secondary"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="absolute left-3.5 text-text-muted pointer-events-none flex items-center">
            {leftIcon}
          </span>
        )}
        <input
          id={id}
          type={resolvedType}
          className={cn(
            "w-full h-12 rounded-xl bg-surface border text-sm text-text-primary placeholder:text-text-muted transition-all duration-200 focus:outline-none",
            error
              ? "border-status-danger focus:border-status-danger"
              : "border-subtle focus:border-brand-yellow",
            leftIcon ? "pl-11" : "pl-4",
            isPassword || rightIcon ? "pr-11" : "pr-4",
            className
          )}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={
              showPassword
                ? "Masquer le mot de passe"
                : "Afficher le mot de passe"
            }
            className="absolute right-3.5 text-text-muted hover:text-text-primary transition-all duration-200 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        ) : (
          rightIcon && (
            <span className="absolute right-3.5 text-text-muted flex items-center">
              {rightIcon}
            </span>
          )
        )}
      </div>
      {error && (
        <p className="text-xs text-status-danger font-medium animate-fade-in">
          {error}
        </p>
      )}
    </div>
  );
}
