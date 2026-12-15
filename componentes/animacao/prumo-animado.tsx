"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";

gsap.registerPlugin(useGSAP);

/**
 * O prumo pendurado no topo: balança uma vez e assenta na vertical.
 * Sem JavaScript ou com movimento reduzido, já aparece parado no lugar.
 */
export function PrumoAnimado({
  altura,
  className = "",
}: {
  /** Altura do fio, em qualquer unidade de CSS. */
  altura: string;
  className?: string;
}) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(raiz.current, {
          rotation: 9,
          duration: 4.5,
          ease: "elastic.out(1.1, 0.22)",
        });
      });
    },
    { scope: raiz },
  );

  return (
    <div
      ref={raiz}
      aria-hidden="true"
      className={`flex origin-top flex-col items-center ${className}`}
    >
      <span className="block w-[3px] bg-latao" style={{ height: altura }} />
      <svg viewBox="4 24 24 40" className="-mt-px w-16">
        <path d="M12 24h8v5h-8z" fill="var(--color-latao)" />
        <path d="M6 31h20v11L16 63 6 42z" fill="currentColor" />
        <path d="M16 31h10v11L16 63z" fill="#000" opacity=".16" />
      </svg>
    </div>
  );
}
