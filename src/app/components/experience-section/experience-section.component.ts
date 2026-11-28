import { Component, inject } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { gmailCompose } from '../../core/links';

@Component({
  selector: 'app-experience-section',
  templateUrl: './experience-section.component.html',
})
export class ExperienceSectionComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly profile = this.languageService.profile;
  protected readonly resume = this.languageService.resume;
  protected readonly gmail = (subject: string) => gmailCompose(this.profile().email, subject);
}
