"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { type ReactNode, useRef } from "react";

gsap.registerPlugin(useGSAP);

/** Os blocos filhos entram com um deslocamento curto. Nunca passa de 300 ms. */
export function Entrada({ children, className }: { children: ReactNode; className?: string }) {
  const raiz = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(raiz.current!.children, {
          y: 8,
          opacity: 0,
          duration: 0.2,
          stagger: { amount: 0.1 },
          ease: "power2.out",
          clearProps: "all",
        });
      });
    },
    { scope: raiz },
  );
  return (
    <div ref={raiz} className={className}>
      {children}
    </div>
  );
}
