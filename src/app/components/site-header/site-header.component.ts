import { Component, HostListener, afterNextRender, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { SectionLinkDirective } from '../../core/section-link.directive';
import type { Language } from '../../portfolio.data';

@Component({
  selector: 'app-site-header',
  imports: [SectionLinkDirective],
  templateUrl: './site-header.component.html',
})
export class SiteHeaderComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly profile = this.languageService.profile;
  protected readonly resume = this.languageService.resume;
  protected readonly portfolioEmailHref = this.languageService.portfolioEmailHref;
  protected readonly navItems = this.languageService.navItems;
  protected readonly language = this.languageService.language;
  protected readonly languageOptions = this.languageService.languageOptions;

  protected readonly menuOpen = signal(false);
  protected readonly activeSection = signal('');
  protected readonly scrolled = signal(false);

  constructor() {
    afterNextRender(() => this.updateScrollState());
  }

  @HostListener('window:scroll', [])
  protected onWindowScroll(): void {
    this.updateScrollState();
  }

  protected setLanguage(language: Language): void {
    this.languageService.setLanguage(language);
    this.closeMenu();
  }

  protected toggleMenu(): void {
    this.menuOpen.update((isOpen) => !isOpen);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  private updateScrollState(): void {
    const scrollTop = window.scrollY;
    this.scrolled.set(scrollTop > 8);

    let current = '';
    for (const item of this.navItems()) {
      const section = document.getElementById(item.id);
      if (section && section.getBoundingClientRect().top <= 140) {
        current = item.id;
      }
    }
    this.activeSection.set(current);
  }
}
