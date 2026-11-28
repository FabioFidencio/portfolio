import { Component, computed, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import type { Feature, FeatureId } from '../../portfolio.data';

@Component({
  selector: 'app-engineering-section',
  templateUrl: './engineering-section.component.html',
})
export class EngineeringSectionComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly features = computed(() => this.content().engineering.features);
  protected readonly selectedFeatureId = signal<FeatureId>('signals');
  protected readonly selectedFeature = computed(
    () =>
      this.features().find((feature) => feature.id === this.selectedFeatureId()) ??
      this.features()[0],
  );

  protected selectFeature(feature: Feature): void {
    this.selectedFeatureId.set(feature.id);
  }
}
