import Link from "next/link";
import Image from "next/image";

export default function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12 sm:py-16">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header with Official Logo */}
        <div className="text-center space-y-3">
          <Link href="/" className="inline-flex flex-col items-center gap-1 group">
            <div className="relative h-12 w-40 overflow-hidden transition-transform duration-200 group-hover:scale-[1.03]">
              <Image
                src="/jyomera-logo-light.svg"
                alt="JYOMERA Official Logo"
                fill
                sizes="160px"
                priority
                className="object-contain"
              />
            </div>
            <span className="text-[9px] uppercase tracking-[0.24em] font-bold text-fc-accent">
              Couture Apparel &amp; Imperial Jewels
            </span>
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-fc-text">
            {title}
          </h1>
          {subtitle && <p className="text-xs text-fc-text-dim max-w-xs mx-auto leading-relaxed">{subtitle}</p>}
        </div>

        {/* Card Container */}
        <div className="rounded-2xl border border-fc-border bg-white p-6 sm:p-8 shadow-md">
          {children}
        </div>
      </div>
    </div>
  );
}
