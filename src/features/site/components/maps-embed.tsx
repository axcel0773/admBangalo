"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";

/** Distância antes de a seção aparecer em que o mapa já começa a carregar. */
const PRELOAD_MARGIN = "300px";

/**
 * Mapa do Google só quando a seção entra na tela: o iframe pesa e traz cookies de terceiros.
 * Antes disso, um bloco de cor com o pino.
 */
export function MapsEmbed({
  src,
  title,
  className,
}: {
  src: string;
  title: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: PRELOAD_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      className={cn(
        "bg-site-map relative overflow-hidden rounded-[22px] lg:rounded-3xl",
        className,
      )}
    >
      {visible ? (
        <iframe
          title={title}
          src={src}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <MapPin className="fill-site-clay text-site-clay-ink size-9" strokeWidth={1.5} />
        </span>
      )}
    </div>
  );
}
