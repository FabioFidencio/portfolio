import { DOCUMENT } from '@angular/common';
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
  | { status: 'ready'; report: AnalyticsReport; demo: boolean };

// Illustrative figures for the ?demo=1 preview. Always labelled as sample data in the UI.
const DEMO_REPORT: Omit<AnalyticsReport, 'updatedAt'> = {
  pageViews: 1_284,
  totalClicks: 96,
  resumeDownloadClicks: 18,
  emailComposeClicks: 7,
  sectionAccessCount: 2_140,
  sectionAccesses: {
    home: 486,
    stack: 312,
    work: 421,
    skills: 168,
    engineering: 197,
    analytics: 143,
    design: 129,
    experience: 176,
    contact: 108,
  },
  days: 30,
};

function createDemoReport(): AnalyticsReport {
  return { ...DEMO_REPORT, updatedAt: new Date().toISOString() };
}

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
  private readonly document = inject(DOCUMENT);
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
    if (this.isDemoPreview()) {
      if (!signal.aborted) {
        this.analyticsState.set({ status: 'ready', report: createDemoReport(), demo: true });
      }
      return;
    }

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
        this.analyticsState.set({ status: 'ready', report, demo: false });
      }
    } catch {
      if (!signal.aborted) {
        this.analyticsState.set({ status: 'unavailable' });
      }
    }
  }

  private isDemoPreview(): boolean {
    const search = this.document.defaultView?.location.search;
    return !!search && new URLSearchParams(search).get('demo') === '1';
  }
}
