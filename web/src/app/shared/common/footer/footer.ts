import { Component } from '@angular/core';

@Component({
  selector: 'mlt-footer',
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  protected readonly ejercicio = new Date().getFullYear();
}
