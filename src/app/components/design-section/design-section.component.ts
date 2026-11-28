import { Component, OnDestroy, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import type { SpecimenTab } from '../../portfolio.data';

@Component({
  selector: 'app-design-section',
  templateUrl: './design-section.component.html',
})
export class DesignSectionComponent implements OnDestroy {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly specimenTab = signal<SpecimenTab>('foundations');
  protected readonly dense = signal(false);
  protected readonly motionPlaying = signal(false);

  private motionTimer: number | undefined;

  ngOnDestroy(): void {
    this.clearMotionTimer();
  }

  protected setSpecimenTab(tab: SpecimenTab): void {
    this.specimenTab.set(tab);
  }

  protected toggleDensity(): void {
    const dense = !this.dense();
    this.dense.set(dense);
  }

  protected replayMotion(): void {
    this.clearMotionTimer();
    this.motionPlaying.set(false);
    window.setTimeout(() => this.motionPlaying.set(true), 20);
    this.motionTimer = window.setTimeout(() => this.motionPlaying.set(false), 1000);
  }

  private clearMotionTimer(): void {
    if (this.motionTimer !== undefined) {
      window.clearTimeout(this.motionTimer);
      this.motionTimer = undefined;
    }
  }
}
