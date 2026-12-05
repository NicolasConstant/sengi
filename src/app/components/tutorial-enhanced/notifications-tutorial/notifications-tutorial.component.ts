import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    standalone: false,
  selector: 'app-notifications-tutorial',
  templateUrl: './notifications-tutorial.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../tutorial-enhanced.component.scss']
})
export class NotificationsTutorialComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
