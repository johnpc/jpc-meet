import { afterEach, beforeEach } from "vitest";

/**
 * Minimal ResizeObserver stand-in for jsdom. Tests fire `FakeResizeObserver.fireAll()`
 * after assigning `clientWidth`/`clientHeight` on the observed element.
 */
export class FakeResizeObserver implements ResizeObserver {
  static instances: FakeResizeObserver[] = [];
  readonly observed: Element[] = [];
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(target: Element): void {
    this.observed.push(target);
  }

  unobserve(target: Element): void {
    const idx = this.observed.indexOf(target);
    if (idx >= 0) this.observed.splice(idx, 1);
  }

  disconnect(): void {
    this.disconnected = true;
    this.observed.length = 0;
  }

  fire(): void {
    this.callback([], this);
  }

  static fireAll(): void {
    FakeResizeObserver.instances.forEach((o) => o.fire());
  }
}

/** Installs the fake for every test in the calling file. */
export function installFakeResizeObserver(): void {
  beforeEach(() => {
    FakeResizeObserver.instances = [];
    Object.defineProperty(globalThis, "ResizeObserver", { value: FakeResizeObserver, configurable: true, writable: true });
  });
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "ResizeObserver");
  });
}

/** Gives a jsdom element a measurable content box. */
export function setClientSize(el: Element, width: number, height: number): void {
  Object.defineProperty(el, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(el, "clientHeight", { value: height, configurable: true });
}
