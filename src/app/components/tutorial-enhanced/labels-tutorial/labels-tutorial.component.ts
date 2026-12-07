import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-labels-tutorial',
    templateUrl: './labels-tutorial.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../tutorial-enhanced.component.scss', 'labels-tutorial.component.scss']
})
export class LabelsTutorialComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
