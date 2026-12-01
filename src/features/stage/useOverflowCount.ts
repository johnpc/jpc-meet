import { useCallback, useEffect, useState, type RefObject } from "react";

/**
 * How many direct children of a scroll container are not fully visible.
 * Drives the "+N" chip on the filmstrip so hidden participants are never silent.
 */
export function countOverflow(el: HTMLElement, horizontal: boolean): number {
  const limit = horizontal ? el.scrollLeft + el.clientWidth : el.scrollTop + el.clientHeight;
  let hidden = 0;
  for (const child of Array.from(el.children) as HTMLElement[]) {
    const end = horizontal ? child.offsetLeft + child.offsetWidth : child.offsetTop + child.offsetHeight;
    if (end > limit + 1) hidden++;
  }
  return hidden;
}

export function useOverflowCount(ref: RefObject<HTMLElement>, horizontal: boolean, deps: unknown[]): number {
  const [count, setCount] = useState(0);
  const measure = useCallback(() => {
    if (ref.current) setCount(countOverflow(ref.current, horizontal));
  }, [ref, horizontal]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  return count;
}
