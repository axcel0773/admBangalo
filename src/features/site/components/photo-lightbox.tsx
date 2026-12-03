"use client";

import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

import { swipeStep, wrapIndex } from "../domain/lightbox";

/** O que a galeria precisa de cada foto (poucos campos: vão para o navegador). */
export interface LightboxPhoto {
  url: string;
  alt: string;
  caption: string | null;
}

interface PhotoLightboxProps {
  /** Nome do bangalô (ou "Por dentro dos bangalôs"), no topo. */
  title: string;
  photos: LightboxPhoto[];
  startIndex: number;
  onClose: () => void;
}

const navButton =
  "flex shrink-0 items-center justify-center rounded-full text-site-sand transition-[background-color,border-color,transform] duration-200 hover:bg-white/10 hover:border-site-sand active:scale-95 focus-visible:outline-site-peach";

/**
 * Galeria em tela cheia. Usa <dialog> com showModal(): o Esc fecha sozinho, o foco fica preso
 * dentro e volta ao botão que abriu. ← e → trocam de foto (o diálogo só existe aberto);
 * no celular, deslizar com o dedo também troca. A rolagem da página fica travada.
 */
export function PhotoLightbox({ title, photos, startIndex, onClose }: PhotoLightboxProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const swipeStart = useRef<number | null>(null);
  const [index, setIndex] = useState(() => wrapIndex(startIndex, photos.length));

  const total = photos.length;
  const current = photos[index];

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // Só a foto atual é mostrada; as vizinhas são baixadas antes, para a troca ser instantânea.
  useEffect(() => {
    for (const step of [-1, 1]) {
      const neighbor = photos[wrapIndex(index + step, total)];
      if (neighbor) new window.Image().src = neighbor.url;
    }
    thumbs.current[index]?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [index, photos, total]);

  if (!current) return null;

  const go = (step: number) => setIndex((value) => wrapIndex(value + step, total));

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (swipeStart.current === null) return;
    const step = swipeStep(event.clientX - swipeStart.current);
    swipeStart.current = null;
    if (step !== 0) go(step);
  }

  return (
    <dialog
      ref={dialog}
      aria-label={`Fotos: ${title}`}
      onClose={onClose}
      onKeyDown={onKeyDown}
      className="bg-site-void text-site-sand motion-safe:animate-fade backdrop:motion-safe:animate-fade fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 p-0 backdrop:bg-black"
    >
      <div className="flex h-full flex-col gap-3 pt-3.5 pb-5 lg:gap-[18px] lg:px-10 lg:pt-6 lg:pb-7">
        <div className="flex items-center justify-between px-4 lg:px-0">
          <div className="flex flex-col lg:flex-row lg:items-baseline lg:gap-4">
            <span className="font-display text-[20px] lg:text-[26px]">{title}</span>
            <span aria-live="polite" className="text-site-night-text text-[13px] lg:text-[15px]">
              {index + 1} / {total}
            </span>
          </div>
          <button
            type="button"
            aria-label="Fechar galeria"
            onClick={() => dialog.current?.close()}
            className={cn(navButton, "border-site-night-line size-[46px] border lg:size-12")}
          >
            <X className="size-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center lg:gap-6">
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => go(-1)}
            className={cn(
              navButton,
              "bg-site-void/60 lg:border-site-night-line absolute top-1/2 left-2.5 z-10 size-11 -translate-y-1/2 lg:static lg:size-14 lg:translate-y-0 lg:border lg:bg-transparent",
            )}
          >
            <ChevronLeft className="size-[22px]" strokeWidth={2} aria-hidden="true" />
          </button>
          <div
            className="relative h-full min-w-0 flex-1 touch-pan-y select-none"
            onPointerDown={(event) => {
              swipeStart.current = event.clientX;
            }}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              swipeStart.current = null;
            }}
          >
            <Image
              key={current.url}
              src={current.url}
              alt={current.alt}
              fill
              sizes="100vw"
              priority
              unoptimized
              draggable={false}
              // A chave muda a cada foto: a nova entra com um fade curto.
              className="motion-safe:animate-fade object-contain lg:rounded-[14px]"
            />
          </div>
          <button
            type="button"
            aria-label="Próxima foto"
            onClick={() => go(1)}
            className={cn(
              navButton,
              "bg-site-void/60 lg:border-site-night-line absolute top-1/2 right-2.5 z-10 size-11 -translate-y-1/2 lg:static lg:size-14 lg:translate-y-0 lg:border lg:bg-transparent",
            )}
          >
            <ChevronRight className="size-[22px]" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-0.5 px-4 lg:px-0">
          {current.caption ? (
            <span className="text-[16px] lg:text-[16px]">{current.caption}</span>
          ) : null}
          <span className="text-site-night-text text-[12px] lg:hidden">
            Deslize para o lado ou use as setas
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto px-4 pb-1 lg:justify-center lg:gap-2.5 lg:px-0">
          {photos.map((photo, position) => (
            <button
              key={photo.url}
              ref={(node) => {
                thumbs.current[position] = node;
              }}
              type="button"
              aria-label={`Ver foto ${position + 1}: ${photo.caption ?? photo.alt}`}
              aria-current={position === index ? "true" : undefined}
              onClick={() => setIndex(position)}
              className={cn(
                "relative size-14 shrink-0 overflow-hidden rounded-xl border-2 transition-[opacity,border-color] duration-200 lg:h-16 lg:w-24",
                position === index
                  ? "border-site-peach opacity-100"
                  : "border-transparent opacity-55 hover:opacity-90",
              )}
            >
              <Image
                src={photo.url}
                alt=""
                fill
                sizes="96px"
                unoptimized
                className="object-cover"
              />
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}

interface LightboxTriggerProps {
  title: string;
  photos: LightboxPhoto[];
  /** Foto em que a galeria abre. */
  index?: number;
  /** Ícone de ampliar no canto, ao passar o mouse (nas fotos; não no "Ver as N fotos"). */
  zoomHint?: boolean;
  className?: string;
  "aria-label"?: string;
  children: ReactNode;
}

/**
 * Botão que abre a galeria em tela cheia. A galeria só existe na página enquanto está aberta,
 * e o foco volta para este botão quando ela fecha.
 */
export function LightboxTrigger({
  title,
  photos,
  index = 0,
  zoomHint = false,
  className,
  children,
  ...rest
}: LightboxTriggerProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  if (photos.length === 0) return <>{children}</>;

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-label={rest["aria-label"]}
        onClick={() => setOpen(true)}
        className={cn(zoomHint && "group/foto relative", className)}
      >
        {children}
        {zoomHint ? (
          <span
            aria-hidden="true"
            className="bg-site-ink/70 text-site-sand pointer-events-none absolute top-2.5 right-2.5 flex size-9 scale-90 items-center justify-center rounded-full opacity-0 transition-[opacity,transform] duration-200 group-hover/foto:scale-100 group-hover/foto:opacity-100 group-focus-visible/foto:scale-100 group-focus-visible/foto:opacity-100"
          >
            <Maximize2 className="size-4" strokeWidth={2} aria-hidden="true" />
          </span>
        ) : null}
      </button>
      {open ? (
        <PhotoLightbox
          title={title}
          photos={photos}
          startIndex={index}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}
