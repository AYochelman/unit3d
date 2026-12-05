"use client";
import { Component, type ReactNode } from "react";

/**
 * One bad row must not take the whole admin page down.
 *
 * Several admin lists render rows that anyone holding the public key can
 * write (orders, reviews, site events, the sweep heartbeat). The data is
 * parsed defensively before it gets here; this is the second line, so that
 * anything the parser missed costs one row and not the owner's whole screen.
 */
export default class RowBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (this.state.broken) {
      return this.props.fallback ?? (
        <div className="rounded-lg border border-ink-800 px-3 py-2 text-[12px] text-ink-500">שורה לא תקינה</div>
      );
    }
    return this.props.children;
  }
}
