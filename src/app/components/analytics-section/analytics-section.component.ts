import { Component, computed, inject } from '@angular/core';
import { AnalyticsService } from '../../core/analytics.service';
import { LanguageService } from '../../core/language.service';

@Component({
  selector: 'app-analytics-section',
  templateUrl: './analytics-section.component.html',
})
export class AnalyticsSectionComponent {
  protected readonly analytics = inject(AnalyticsService);
  protected readonly content = inject(LanguageService).content;

  protected readonly sectionRows = computed(() => {
    const { analytics, nav, stack } = this.content();
    const labels = new Map<string, string>(nav.map(({ id, label }) => [id, label]));
    labels.set('home', analytics.sectionHome);
    labels.set('stack', stack.label);
    labels.set('contact', analytics.sectionContact);

    return Object.entries(this.analytics.sectionAccesses()).map(([id, count]) => ({
      id,
      label: labels.get(id) ?? id,
      count,
    }));
  });
}
