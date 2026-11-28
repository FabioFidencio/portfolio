import { Component, inject } from '@angular/core';
import { LanguageService } from '../../core/language.service';

@Component({
  selector: 'app-stack-strip',
  templateUrl: './stack-strip.component.html',
})
export class StackStripComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
}
