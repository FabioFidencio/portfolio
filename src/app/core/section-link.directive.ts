import { DOCUMENT } from '@angular/common';
import { Directive, computed, inject, input } from '@angular/core';

@Directive({
  selector: 'a[sectionLink]',
  host: { '[href]': 'href()' },
})
export class SectionLinkDirective {
  private readonly document = inject(DOCUMENT);
  readonly sectionLink = input.required<string>();

  protected readonly href = computed(() => {
    // A bare fragment resolves against <base href="/">, dropping the current path and query.
    const url = new URL(this.document.URL);
    url.hash = this.sectionLink();
    return url.href;
  });
}
