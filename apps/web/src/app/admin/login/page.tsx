"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AtSign, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ErrorBanner } from "@/components/ui/StateViews";
import { adminService } from "@/services/admin.service";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};

    if (username.trim().length < 3) {
      errors.username = "Le pseudo doit contenir au moins 3 caractères.";
    }
    if (password.length < 6) {
      errors.password = "Le mot de passe doit contenir au moins 6 caractères.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await adminService.login(username, password);
      router.push("/admin");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Identifiants invalides."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-card border border-subtle p-6 sm:p-8 shadow-card space-y-6 animate-slide-up">
        <div className="flex flex-col items-center text-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/honk-logo.svg"
            alt="Logo HONKS"
            className="h-16 w-16 rounded-2xl object-contain shadow-glow-yellow"
          />
          <div>
            <div className="inline-flex items-center gap-2">
              <h1 className="font-display font-extrabold text-3xl tracking-tight text-text-primary">
                HONKS
              </h1>
              <span className="px-2.5 py-0.5 rounded-lg bg-brand-yellow text-canvas font-mono text-xs font-bold uppercase">
                ADMIN
              </span>
            </div>
            <p className="text-sm text-text-secondary mt-1">
              Console d&apos;administration de la plateforme.
            </p>
          </div>
        </div>

        {formError && <ErrorBanner message={formError} />}

        <form onSubmit={onFormSubmit} className="space-y-4" noValidate>
          <Input
            id="admin-username"
            label="Identifiant Admin"
            type="text"
            placeholder="admin"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            error={fieldErrors.username}
            leftIcon={<AtSign className="h-4 w-4" />}
            autoComplete="username"
          />

          <Input
            id="admin-password"
            label="Mot de passe"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            leftIcon={<Lock className="h-4 w-4" />}
            autoComplete="current-password"
          />

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Accéder au back-office
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
