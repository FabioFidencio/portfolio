import { Component, inject } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { gmailCompose } from '../../core/links';
import { SectionLinkDirective } from '../../core/section-link.directive';

@Component({
  selector: 'app-site-footer',
  imports: [SectionLinkDirective],
  templateUrl: './site-footer.component.html',
})
export class SiteFooterComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly profile = this.languageService.profile;
  protected readonly navItems = this.languageService.navItems;
  protected readonly currentYear = new Date().getFullYear();
  protected readonly gmail = (subject: string) => gmailCompose(this.profile().email, subject);
}
