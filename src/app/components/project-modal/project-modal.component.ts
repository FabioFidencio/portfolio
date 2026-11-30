import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { gmailCompose } from '../../core/links';
import type { Project } from '../../portfolio.data';

@Component({
  selector: 'app-project-modal',
  templateUrl: './project-modal.component.html',
})
export class ProjectModalComponent implements OnDestroy {
  private readonly languageService = inject(LanguageService);

  readonly project = input.required<Project>();
  readonly closed = output<void>();

  protected readonly content = this.languageService.content;
  protected readonly profile = this.languageService.profile;
  protected readonly projectEmailHref = computed(() =>
    gmailCompose(
      this.profile().email,
      `${this.content().modal.caseStudySubject} ${this.project().name}`,
    ),
  );

  private readonly dialogClose = viewChild<ElementRef<HTMLButtonElement>>('dialogClose');
  private readonly previouslyFocused =
    typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  constructor() {
    afterNextRender(() => {
      document.body.classList.add('modal-open');
      this.dialogClose()?.nativeElement.focus();
    });
  }

  ngOnDestroy(): void {
    document.body.classList.remove('modal-open');
    this.previouslyFocused?.focus();
  }

  @HostListener('document:keydown.escape')
  protected close(): void {
    this.closed.emit();
  }
}
