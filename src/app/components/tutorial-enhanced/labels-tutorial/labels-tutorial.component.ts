import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    standalone: false,
  selector: 'app-labels-tutorial',
  templateUrl: './labels-tutorial.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../tutorial-enhanced.component.scss', 'labels-tutorial.component.scss']
})
export class LabelsTutorialComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
