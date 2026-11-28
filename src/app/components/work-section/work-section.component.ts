import { Component, computed, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import type { Project } from '../../portfolio.data';
import { ProjectModalComponent } from '../project-modal/project-modal.component';

@Component({
  selector: 'app-work-section',
  imports: [ProjectModalComponent],
  templateUrl: './work-section.component.html',
})
export class WorkSectionComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly content = this.languageService.content;
  protected readonly projects = computed(() => this.content().projects);
  protected readonly featuredProject = computed(() => this.projects()[0]);
  protected readonly secondaryProjects = computed(() => this.projects().slice(1));
  protected readonly selectedProjectId = signal<string | null>(null);
  protected readonly selectedProject = computed(() => {
    const id = this.selectedProjectId();
    return id ? (this.projects().find((project) => project.id === id) ?? null) : null;
  });

  protected openProject(project: Project): void {
    this.selectedProjectId.set(project.id);
  }

  protected closeProject(): void {
    this.selectedProjectId.set(null);
  }
}
