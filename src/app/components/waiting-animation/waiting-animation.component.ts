import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    standalone: false,
  selector: 'app-waiting-animation',
  templateUrl: './waiting-animation.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./waiting-animation.component.scss']
})
export class WaitingAnimationComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
