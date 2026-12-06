import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";
import type { AuthConfig } from "./auth-client";

export function SignInPanel({
  config,
  language,
  signingIn,
  onGoogle,
  onDev,
  embedded = false,
}: {
  config: AuthConfig | null;
  language: Language;
  signingIn: boolean;
  onGoogle: () => Promise<void>;
  onDev: () => Promise<void>;
  embedded?: boolean;
}) {
  const th = language === "th";
  const t = words[language];
  const HeroHeading = embedded ? "h3" : "h1";
  const SignInHeading = embedded ? "h3" : "h2";

  if (!config?.googleEnabled && !config?.devLoginEnabled) {
    return (
      <Card className="mx-auto max-w-lg">
        <p className="text-muted-foreground">{t.setup}</p>
      </Card>
    );
  }

  const bullets = th
    ? [
        "รู้ทันทีว่าอาหารชิ้นไหนใกล้หมดอายุ (FEFO)",
        "ติดตามอุณหภูมิ กลิ่น และการปิดประตูแบบเรียลไทม์",
        "แจ้งเตือนผ่าน LINE ทั้งกลุ่มครอบครัวและส่วนตัว",
        "ใช้งานง่ายทั้งมือถือและคอมพิวเตอร์",
      ]
    : [
        "Spot expiring food at a glance with FEFO priority",
        "Live fridge temperature, VOC air quality, and door safety",
        "Instant family and personal LINE notifications",
        "Built for every family member on phone or desktop",
      ];

  const heroTitle = th ? (
    <>
      รู้ทันของในตู้เย็น <span className="whitespace-nowrap">ก่อนหมดอายุ</span>
    </>
  ) : (
    "Know what’s fresh before it spoils"
  );

  return (
    <div className="grid min-w-0 grid-cols-1 items-stretch gap-5 py-2 sm:py-6 md:grid-cols-[1.15fr_0.85fr] md:gap-6">
      <section className="flex min-w-0 flex-col justify-center gap-4 rounded-2xl border border-border bg-hero p-6 text-lime-foreground shadow-xs sm:p-8 md:p-10">
        <HeroHeading className="text-2xl leading-snug font-bold tracking-tight text-balance sm:text-3xl lg:text-4xl">
          {heroTitle}
        </HeroHeading>
        <p className="max-w-[44ch] text-base leading-relaxed opacity-90 sm:text-lg">
          {t.welcome}
        </p>
        <ul className="m-0 grid list-none gap-2.5 p-0 pt-1">
          {bullets.map((line) => (
            <li
              key={line}
              className="flex items-start gap-2.5 text-sm leading-relaxed font-medium sm:text-base"
            >
              <span
                className="mt-2 size-2 shrink-0 rounded-full bg-lime-foreground"
                aria-hidden="true"
              />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex min-w-0 flex-col justify-center gap-4 rounded-2xl border border-primary bg-primary p-6 text-primary-foreground shadow-sm sm:p-8 md:p-10">
        <SignInHeading className="text-xl leading-snug font-bold sm:text-2xl">
          {th ? "เข้าสู่ระบบเพื่อเริ่มต้น" : "Sign in to your fridge"}
        </SignInHeading>
        {config.googleEnabled && (
          <Button
            type="button"
            variant="hero"
            size="wrapLg"
            className="w-full"
            onClick={() => void onGoogle()}
            disabled={signingIn}
          >
            {signingIn ? t.loading : t.signIn}
          </Button>
        )}
        {config.devLoginEnabled && (
          <Button
            type="button"
            variant={config.googleEnabled ? "heroGhost" : "hero"}
            size="wrapLg"
            className="w-full"
            onClick={() => void onDev()}
            disabled={signingIn}
          >
            {signingIn ? t.loading : t.devSignIn}
          </Button>
        )}
        {config.googleEnabled && (
          <p className="text-sm leading-relaxed text-on-dark-accent">
            {th
              ? "ใช้บัญชี Google ของคุณเพื่อเข้าถึงตู้เย็นที่แชร์ร่วมกันในบ้าน"
              : "Use your Google account to view fridges shared with your household."}
          </p>
        )}
      </section>
    </div>
  );
}
