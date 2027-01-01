"use client";
import { useLayoutEffect, useState, type RefObject } from "react";

/** The width of an element in pixels, kept up to date. */
export function useWidth(ref: RefObject<HTMLElement | null>, first: number): number {
  const [width, setWidth] = useState(first);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || first));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref, first]);
  return width;
}
