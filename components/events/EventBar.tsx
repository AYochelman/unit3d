"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { Countdown, useNow, usePhase } from "@/components/bf/BlackFridayBar";
import { useCurrentEvent } from "@/lib/use-events";

const HIDDEN_ON = ["/admin"];

/**
 * The strip above the header for the holiday or event that is on (lib/events.ts),
 * in that event's colours. Unlike the Black Friday strip, a tap goes to the
 * event's page of products. Black Friday keeps its own strip while it runs.
 */
export default function EventBar() {
  const cur = useCurrentEvent();
  const now = useNow();
  const bf = usePhase(now);
  const path = usePathname() ?? "";
  if (!cur || now == null || (bf && bf !== "over") || HIDDEN_ON.some((p) => path.startsWith(p))) return null;
  const { event: e, phase } = cur;
  return (
    <Link
      href={`/event/${e.id}`}
      className="relative z-40 block w-full overflow-hidden border-b"
      style={{ background: e.colors.bg, color: e.colors.fg, borderColor: `${e.colors.accent}55` }}
    >
      <span className="bf-bar-shine" style={{ ["--shine" as string]: e.colors.accent }} aria-hidden />
      <span className="relative mx-auto flex max-w-7xl items-center justify-center gap-2 sm:gap-3 px-4 h-10 text-[13px] sm:text-sm">
        {/* "23 בפברואר · יום מגיני המולדת": on a phone only the part before the
            dot, so the strip stays one line; the event page shows it in full. */}
        <span className="font-black whitespace-nowrap" style={{ color: e.colors.accent }}>
          {e.name.split(" · ")[0]}
          {e.name.includes(" · ") && <span className="hidden sm:inline"> · {e.name.split(" · ").slice(1).join(" · ")}</span>}
        </span>
        <span className="hidden sm:inline opacity-80">{e.line}</span>
        <span className="opacity-60">·</span>
        <span className="opacity-80 whitespace-nowrap">{phase === "live" ? "נגמר בעוד" : "מתחיל בעוד"}</span>
        <Countdown to={phase === "live" ? e.end : e.start} now={now} className="font-bold whitespace-nowrap" />
        <Icon name="arrowLeft" size={14} className="opacity-70" />
      </span>
    </Link>
  );
}
