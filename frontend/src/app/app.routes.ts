import { Routes } from '@angular/router';
import { LandingPageComponent } from './pages/landing-page/landing-page';
import { DemoPageComponent } from './pages/demo-page/demo-page';
import { NotFoundComponent } from './pages/not-found/not-found';

export const routes: Routes = [
  { path: '', component: LandingPageComponent },
  { path: 'demo', component: DemoPageComponent },
  { path: '**', component: NotFoundComponent },
];
