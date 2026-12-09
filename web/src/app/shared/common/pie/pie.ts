import { Component } from '@angular/core';

@Component({
  selector: 'mlt-pie',
  templateUrl: './pie.html',
  styleUrl: './pie.scss',
})
export class Pie {
  protected readonly ejercicio = new Date().getFullYear();
}
