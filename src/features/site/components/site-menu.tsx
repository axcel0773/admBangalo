"use client";

import { Menu, X } from "lucide-react";
import { useId, useState } from "react";

import type { SiteNavLink } from "./site-header";

/** Menu do celular: botão redondo de 46 px que abre a lista das seções. */
export function SiteMenu({ links }: { links: SiteNavLink[] }) {
  const [open, setOpen] = useState(false);
  const listId = useId();

  return (
    <div className="relative lg:hidden">
      <button
        type="button"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        className="border-site-line bg-site-paper text-site-ink flex size-[46px] items-center justify-center rounded-full border"
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </button>
      {open ? (
        <ul
          id={listId}
          className="border-site-line bg-site-paper shadow-site-bar absolute top-[54px] right-0 z-30 m-0 flex w-56 list-none flex-col rounded-2xl border p-2"
        >
          {links.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-site-ink hover:bg-site-sand flex min-h-11 items-center rounded-xl px-3 no-underline"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
