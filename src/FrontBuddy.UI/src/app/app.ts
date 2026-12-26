import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from 'primeng/toast';

/** Root: routed pages plus one toast host, so notices also show outside the shell (FR-023). */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toast],
  template: `
    <router-outlet />
    <p-toast position="bottom-right" />
  `,
})
export class App {}
