import { Component, signal } from '@angular/core';
import { LayoutShellComponent } from './components/layout-shell/layout-shell';

@Component({
  imports: [LayoutShellComponent],
  selector: 'app-root',
  styleUrl: './app.scss',
  template: `
    <app-layout-shell>
      <h1 class="visually-hidden">{{ title() }}</h1>
    </app-layout-shell>
  `,
})
export class App {
  protected readonly title = signal('java-spring-angular');
}
