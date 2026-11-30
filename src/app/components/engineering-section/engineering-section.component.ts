import { Component, inject } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { SectionLinkDirective } from '../../core/section-link.directive';

@Component({
  selector: 'app-engineering-section',
  imports: [SectionLinkDirective],
  templateUrl: './engineering-section.component.html',
})
export class EngineeringSectionComponent {
  protected readonly content = inject(LanguageService).content;
}
