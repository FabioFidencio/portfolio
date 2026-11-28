import { Component, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { SectionLinkDirective } from '../../core/section-link.directive';
import * as portfolio from '../../portfolio.data';

@Component({
  selector: 'app-hero-section',
  imports: [SectionLinkDirective],
  templateUrl: './hero-section.component.html',
})
export class HeroSectionComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly profile = this.languageService.profile;
  protected readonly chartBars = portfolio.chartBars;
  protected readonly photoFailed = signal(false);

  protected onPhotoError(): void {
    if (this.photoFailed()) {
      return;
    }

    this.photoFailed.set(true);
  }
}
