import { useSyncExternalStore } from 'react';

/** Minimal external store so session logic stays framework-free (unit-testable) while React screens subscribe to it. */
export class Store<S> {
  protected state: S;
  private listeners = new Set<() => void>();
  constructor(initial: S) { this.state = initial; }
  getState = (): S => this.state;
  subscribe = (l: () => void): (() => void) => { this.listeners.add(l); return () => { this.listeners.delete(l); }; };
  protected set(patch: Partial<S> | ((s: S) => Partial<S>)) {
    this.state = { ...this.state, ...(typeof patch === 'function' ? patch(this.state) : patch) };
    this.listeners.forEach((l) => l());
  }
}
export function useStore<S>(store: Store<S>): S { return useSyncExternalStore(store.subscribe, store.getState, store.getState); }
