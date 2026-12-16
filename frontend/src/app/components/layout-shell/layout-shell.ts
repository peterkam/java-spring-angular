import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MenubarModule } from 'primeng/menubar';

interface MenuItem {
  label: string;
  routerLink: string;
  icon?: string;
}

@Component({
  selector: 'app-layout-shell',
  imports: [MenubarModule, RouterOutlet],
  templateUrl: './layout-shell.html',
  styleUrl: './layout-shell.scss',
})
export class LayoutShellComponent {
  readonly items: MenuItem[] = [
    { label: 'Home', routerLink: '/', icon: 'pi pi-home' },
    { label: 'Demo', routerLink: '/demo', icon: 'pi pi-search' },
  ];
}
