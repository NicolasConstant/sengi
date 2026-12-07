import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-waiting-animation',
    templateUrl: './waiting-animation.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./waiting-animation.component.scss']
})
export class WaitingAnimationComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
