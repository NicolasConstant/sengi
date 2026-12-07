import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-notifications-tutorial',
    templateUrl: './notifications-tutorial.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../tutorial-enhanced.component.scss']
})
export class NotificationsTutorialComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
