import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TuiRoot } from '@taiga-ui/core';
import { AivoraApiService } from './core/aivora-api.service';

@Component({
  selector: 'aivora-root',
  standalone: true,
  imports: [RouterOutlet, TuiRoot],
  template: `
    <tui-root>
      <router-outlet />
    </tui-root>
  `,
})
export class AppComponent implements OnInit {
  private readonly api = inject(AivoraApiService);

  ngOnInit(): void {
    void this.api.bootstrap();
  }
}
