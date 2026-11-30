import { Component, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/language.service';

@Component({
  selector: 'app-contact-section',
  templateUrl: './contact-section.component.html',
})
export class ContactSectionComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly profile = this.languageService.profile;
  protected readonly copied = signal(false);
  protected readonly portfolioEmailHref = this.languageService.portfolioEmailHref;
  protected readonly portfolioMailtoHref = this.languageService.portfolioMailtoHref;

  protected async copyEmail(): Promise<void> {
    const email = this.profile().email;

    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const field = document.createElement('textarea');
      field.value = email;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      document.execCommand('copy');
      document.body.removeChild(field);
    }

    this.copied.set(true);
    window.setTimeout(() => this.copied.set(false), 2200);
  }
}
