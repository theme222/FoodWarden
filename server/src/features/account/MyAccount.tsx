import { BookOpen } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { LineConnection } from "@/features/line/LineConnection";
import { words } from "@/i18n/words";
import type { ColorTheme, Language } from "@/lib/types";
import { NotificationPreferences } from "./NotificationPreferences";
import { ThemeLanguagePicker } from "./ThemeLanguagePicker";

const copy = {
  th: {
    title: "ของฉัน",
    description: "LINE และการแจ้งเตือนเฉพาะคุณ การเปลี่ยนที่นี่ไม่กระทบคนอื่นในบ้าน",
  },
  en: {
    title: "Me",
    description:
      "Your LINE and notification preferences. Changes here do not affect anyone else.",
  },
};

export function MyAccount({
  language,
  colorTheme = "green",
  onLanguageChange,
  onColorThemeChange,
}: {
  language: Language;
  colorTheme?: ColorTheme;
  onLanguageChange?: (next: Language) => void;
  onColorThemeChange?: (next: ColorTheme) => void;
}) {
  const t = copy[language];
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {t.title}
        </h1>
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          {t.description}
        </p>
      </div>
      <ThemeLanguagePicker
        language={language}
        colorTheme={colorTheme}
        onLanguageChange={onLanguageChange}
        onColorThemeChange={onColorThemeChange}
      />
      <LineConnection language={language} />
      <NotificationPreferences language={language} />
      <Card
        size="sm"
        className="flex-row flex-wrap items-center justify-between"
      >
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-base font-bold text-foreground">
            {words[language].apiReference}
          </h2>
          <p className="m-0 mt-0.5 text-sm text-muted-foreground">
            {language === "th"
              ? "เอกสารสำหรับนักพัฒนาและเชื่อมต่ออุปกรณ์ IoT"
              : "Developer documentation and OpenAPI endpoints."}
          </p>
        </div>
        <a
          href="/api/reference"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <BookOpen size={16} aria-hidden="true" />
          {words[language].apiReference}
        </a>
      </Card>
    </div>
  );
}
