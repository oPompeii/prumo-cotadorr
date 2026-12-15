"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";

gsap.registerPlugin(useGSAP);

/**
 * O prumo pendurado: balança uma vez e assenta na vertical.
 * Sem JavaScript ou com movimento reduzido, já aparece parado no lugar.
 */
export function PrumoAnimado({ className = "" }: { className?: string }) {
  const raiz = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(raiz.current, { rotation: 14, duration: 3, ease: "elastic.out(1.1, 0.25)" });
      });
    },
    { scope: raiz },
  );

  return (
    <svg ref={raiz} viewBox="0 0 60 200" aria-hidden="true" className={`origin-top ${className}`}>
      <path d="M30 0V158" stroke="var(--color-noite-texto)" strokeWidth="2" />
      <circle cx="30" cy="4" r="4" fill="var(--color-latao)" />
      <path d="M30 198 12 166Q30 144 48 166Z" fill="var(--color-latao)" />
    </svg>
  );
}
