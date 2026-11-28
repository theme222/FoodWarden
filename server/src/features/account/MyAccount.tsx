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
    <div className="settings">
      <div className="page-head">
        <div className="page-head-copy">
          <h1>{t.title}</h1>
          <p className="sub">{t.description}</p>
        </div>
      </div>
      <ThemeLanguagePicker
        language={language}
        colorTheme={colorTheme}
        onLanguageChange={onLanguageChange}
        onColorThemeChange={onColorThemeChange}
      />
      <LineConnection language={language} />
      <NotificationPreferences language={language} />
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2>{words[language].apiReference}</h2>
          <p className="sub">
            {language === "th"
              ? "เอกสารสำหรับนักพัฒนาและเชื่อมต่ออุปกรณ์ IoT"
              : "Developer documentation and OpenAPI endpoints."}
          </p>
        </div>
        <a
          href="/api/reference"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <BookOpen size={16} aria-hidden="true" />
          {words[language].apiReference}
        </a>
      </Card>
    </div>
  );
}
