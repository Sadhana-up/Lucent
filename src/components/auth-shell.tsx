import Link from "next/link";
import Image from "next/image";
import { FlaskConical, ShieldCheck, Truck } from "lucide-react";

interface AuthShellProps {
  asideHeadline: string;
  asideBody: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({
  asideHeadline,
  asideBody,
  title,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-card shadow-[0_12px_36px_-14px_rgba(26,29,33,0.1)] lg:grid lg:grid-cols-12">
        {/* Editorial Botanical Brand Panel */}
        <aside className="hidden bg-hero p-10 text-hero-foreground lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 self-start rounded-xl focus-visible:outline-white"
          >
            <Image
              src="/logo.jpeg"
              alt="Lucent"
              width={36}
              height={36}
              className="size-9 rounded-lg border border-white/20 object-cover"
            />
            <span className="font-editorial text-2xl font-semibold tracking-tight text-white">
              Lucent
            </span>
          </Link>

          <div className="space-y-4">
            <h2 className="font-editorial text-3xl font-semibold leading-[1.12] tracking-tight text-white">
              {asideHeadline}
            </h2>
            <p className="text-sm leading-relaxed text-white/85">
              {asideBody}
            </p>
          </div>

          <ul className="space-y-2.5 border-t border-white/15 pt-5 text-xs text-white/85">
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-4 shrink-0 text-white/90" aria-hidden="true" />
              Admin-verified botanical apothecaries
            </li>
            <li className="flex items-center gap-2">
              <FlaskConical className="size-4 shrink-0 text-white/90" aria-hidden="true" />
              Ingredient conflict & skin-profile matching
            </li>
            <li className="flex items-center gap-2">
              <Truck className="size-4 shrink-0 text-white/90" aria-hidden="true" />
              Cash on Delivery across Nepal
            </li>
          </ul>
        </aside>

        {/* Form Main Column */}
        <main
          id="main-content"
          className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7 lg:p-12"
        >
          <div className="mx-auto w-full max-w-md">
            <div className="mb-7 lg:hidden">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <Image
                  src="/logo.jpeg"
                  alt="Lucent"
                  width={34}
                  height={34}
                  className="size-8.5 rounded-lg border border-border object-cover"
                />
                <span className="font-editorial text-2xl font-semibold text-primary-deep">
                  Lucent
                </span>
              </Link>
            </div>

            <div className="mb-7">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-text-secondary leading-relaxed">
                {subtitle}
              </p>
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
