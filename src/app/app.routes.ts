import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/timer/timer-page/timer-page').then((m) => m.TimerPage),
  },
  { path: '**', redirectTo: '' },
];
