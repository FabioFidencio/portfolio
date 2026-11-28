import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { GoogleAnalyticsService } from '@hakimio/ngx-google-analytics';
import { ga4MeasurementId } from './analytics.config';

const SECTION_DWELL_MS = 2_000;
const LINK_ARRIVAL_MS = 5_000;
const CLICK_SUMMARY_INTERVAL_MS = 15_000;
const VISIBLE_RATIO = 0.001;
const CONTROL_SELECTOR =
  'a[href], button, input[type="button"], input[type="submit"], input[type="reset"], input[type="image"], [role="button"], [role="link"]';

interface SectionExposure {
  visible: boolean;
  counted: boolean;
  timer?: number;
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(GoogleAnalyticsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly views = signal(0);
  private readonly clicks = signal(0);
  private readonly accesses = signal<Record<string, number>>({});
  private clicksSent = 0;

  readonly pageViews = this.views.asReadonly();
  readonly clickCount = this.clicks.asReadonly();
  readonly sectionAccesses = this.accesses.asReadonly();
  readonly sectionAccessCount = computed(() =>
    Object.values(this.sectionAccesses()).reduce((total, count) => total + count, 0),
  );

  start(): void {
    const window = this.document.defaultView;
    if (!window || this.pageViews()) return;

    // The published Google tag already sends the landing page view.
    this.views.set(1);

    const sections = new Map<string, SectionExposure>();
    const elements = this.document.querySelectorAll('main section[id]');
    for (const { id } of elements) {
      sections.set(id, { visible: false, counted: false });
    }

    let pendingLink: { id: string; expires: number } | undefined;
    const stopTimer = (state: SectionExposure) => {
      window.clearTimeout(state.timer);
      state.timer = undefined;
    };
    const startTimer = (id: string, state: SectionExposure) => {
      if (this.document.hidden || !state.visible || state.counted || state.timer !== undefined) {
        return;
      }
      const timer = window.setTimeout(() => {
        // Ignore a stale timer if the section left and re-entered before delivery.
        updateVisibility(observer.takeRecords());
        if (state.timer !== timer) return;
        state.timer = undefined;
        if (!state.visible || state.counted || this.document.hidden) return;
        state.counted = true;
        this.recordSection(id);
      }, SECTION_DWELL_MS);
      state.timer = timer;
    };
    const updateVisibility = (entries: IntersectionObserverEntry[]) => {
      for (const entry of entries) {
        const { id } = entry.target;
        const state = sections.get(id);
        if (!state) continue;

        const visible = entry.isIntersecting && entry.intersectionRatio >= VISIBLE_RATIO;
        if (visible === state.visible) continue;
        state.visible = visible;
        if (visible) {
          if (id === pendingLink?.id) {
            state.counted = window.performance.now() <= pendingLink.expires;
            pendingLink = undefined;
          }
          startTimer(id, state);
        } else {
          stopTimer(state);
          state.counted = false;
        }
      }
    };
    const observer = new IntersectionObserver(updateVisibility, { threshold: VISIBLE_RATIO });
    elements.forEach((element) => observer.observe(element));

    const listeners = new AbortController();
    this.document.addEventListener('click', (event) => {
      if (event.defaultPrevented || !(event.target instanceof Element)) return;
      const control = event.target.closest(CONTROL_SELECTOR);
      if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
      this.clicks.update((count) => count + 1);

      // Only same-document navigation qualifies as a section access.
      if (!(control instanceof HTMLAnchorElement) || control.hasAttribute('download') ||
          (control.target && control.target !== '_self') ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const target = new URL(control.href);
      const current = window.location;
      if (target.origin !== current.origin || target.pathname !== current.pathname ||
          target.search !== current.search) return;
      const id = target.hash.slice(1);
      const state = sections.get(id);
      if (!state) return;

      updateVisibility(observer.takeRecords());
      if (state.counted || (pendingLink?.id === id && window.performance.now() <= pendingLink.expires)) return;

      if (state.visible) {
        stopTimer(state);
        state.counted = true;
        pendingLink = undefined;
      } else {
        // Carry link credit into its viewport exposure so that the dwell isn't counted again.
        pendingLink = { id, expires: window.performance.now() + LINK_ARRIVAL_MS };
      }
      this.recordSection(id);
    }, { capture: true, signal: listeners.signal });

    this.document.addEventListener('visibilitychange', () => {
      if (this.document.hidden) {
        sections.forEach(stopTimer);
        this.flushClicks();
      } else {
        updateVisibility(observer.takeRecords());
        sections.forEach((state, id) => startTimer(id, state));
      }
    }, { signal: listeners.signal });
    window.addEventListener('pagehide', () => this.flushClicks(), { signal: listeners.signal });
    // Send batches during the visit so delivery does not rely on browser shutdown.
    const clickSummaryTimer = window.setInterval(() => this.flushClicks(), CLICK_SUMMARY_INTERVAL_MS);
    this.destroyRef.onDestroy(() => {
      window.clearInterval(clickSummaryTimer);
      observer.disconnect();
      listeners.abort();
      sections.forEach(stopTimer);
    });
  }

  private recordSection(id: string): void {
    this.accesses.update((counts) => ({ ...counts, [id]: (counts[id] ?? 0) + 1 }));
    this.analytics.event('portfolio_section_access', {
      options: { send_to: ga4MeasurementId, section_id: id },
    });
  }

  private flushClicks(): void {
    const total = this.clickCount();
    const count = total - this.clicksSent;
    if (!count) return;
    this.clicksSent = total;
    this.analytics.event('portfolio_click_summary', {
      options: { send_to: ga4MeasurementId, click_count: count },
    });
  }
}
