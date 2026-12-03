import type { Language, Sample } from "@/lib/types";
import type { ChartSeriesConfig } from "./chart-helpers";
import { SensorPlot } from "./SensorPlot";

export function ChartPlotPanel({
  series,
  points,
  language,
  axisTime,
}: {
  series: ChartSeriesConfig[];
  points: Sample[];
  language: Language;
  axisTime: Intl.DateTimeFormat;
}) {
  const th = language === "th";
  return (
    <section
      className="grid min-w-0 grid-cols-1 gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xs sm:p-5"
      aria-label={th ? "ค่าจากเซนเซอร์" : "Sensor values"}
    >
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:auto-cols-[minmax(0,1fr)] lg:grid-flow-col lg:gap-5 [&>*+*]:border-t [&>*+*]:border-border [&>*+*]:pt-4 lg:[&>*+*]:border-t-0 lg:[&>*+*]:border-l lg:[&>*+*]:pt-0 lg:[&>*+*]:pl-5">
        {series.map((item) => (
          <SensorPlot
            key={item.key}
            series={item}
            points={points}
            language={language}
            axisTime={axisTime}
            height={series.length > 1 ? 185 : 240}
          />
        ))}
      </div>
    </section>
  );
}
