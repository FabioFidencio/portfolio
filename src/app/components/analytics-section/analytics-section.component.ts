import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/language.service';

type AnalyticsReport = {
  pageViews: number;
  totalClicks: number;
  resumeDownloadClicks: number;
  emailComposeClicks: number;
  sectionAccessCount: number;
  sectionAccesses: Record<string, number>;
  days: number;
  updatedAt: string;
};

type AnalyticsState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; report: AnalyticsReport };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isAnalyticsReport(value: unknown): value is AnalyticsReport {
  if (!isRecord(value)) {
    return false;
  }

  const {
    pageViews,
    totalClicks,
    resumeDownloadClicks,
    emailComposeClicks,
    sectionAccessCount,
    sectionAccesses,
    days,
    updatedAt,
  } = value;
  return (
    isCount(pageViews) &&
    isCount(totalClicks) &&
    isCount(resumeDownloadClicks) &&
    isCount(emailComposeClicks) &&
    isCount(sectionAccessCount) &&
    isRecord(sectionAccesses) &&
    Object.values(sectionAccesses).every(isCount) &&
    isCount(days) &&
    days > 0 &&
    typeof updatedAt === 'string' &&
    Number.isFinite(Date.parse(updatedAt))
  );
}

@Component({
  selector: 'app-analytics-section',
  templateUrl: './analytics-section.component.html',
})
export class AnalyticsSectionComponent {
  private readonly language = inject(LanguageService);
  private readonly analyticsState = signal<AnalyticsState>({ status: 'loading' });

  protected readonly state = this.analyticsState.asReadonly();
  protected readonly content = this.language.content;
  protected readonly numberFormat = computed(() => new Intl.NumberFormat(this.language.language()));
  protected readonly lede = computed(() => {
    const state = this.state();
    const days = state.status === 'ready' ? state.report.days : 30;
    const { lede, ledeSingleDay } = this.content().analytics;
    return days === 1 ? ledeSingleDay : lede.replace('{days}', this.numberFormat().format(days));
  });

  protected readonly sectionRows = computed(() => {
    const state = this.state();
    if (state.status !== 'ready') {
      return [];
    }

    const { analytics, nav, stack } = this.content();
    const labels = new Map<string, string>(nav.map(({ id, label }) => [id, label]));
    labels.set('home', analytics.sectionHome);
    labels.set('stack', stack.label);
    labels.set('contact', analytics.sectionContact);

    return Object.entries(state.report.sectionAccesses).map(([id, count]) => ({
      id,
      label: labels.get(id) ?? id,
      count,
    }));
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const controller = new AbortController();
      destroyRef.onDestroy(() => controller.abort());
      void this.loadAnalytics(controller.signal);
    });
  }

  private async loadAnalytics(signal: AbortSignal): Promise<void> {
    try {
      const response = await fetch('/api/analytics', {
        mode: 'same-origin',
        cache: 'no-cache',
        headers: { Accept: 'application/json' },
        signal,
      });
      const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      if (!response.ok || contentType !== 'application/json') {
        throw new Error('Expected a successful analytics JSON response.');
      }

      const report: unknown = await response.json();
      if (!isAnalyticsReport(report)) {
        throw new Error('Invalid analytics report.');
      }

      if (!signal.aborted) {
        this.analyticsState.set({ status: 'ready', report });
      }
    } catch {
      if (!signal.aborted) {
        this.analyticsState.set({ status: 'unavailable' });
      }
    }
  }
}
