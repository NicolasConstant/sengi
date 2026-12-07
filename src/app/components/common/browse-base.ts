import { Directive, OnInit, OnDestroy, output } from '@angular/core';

import { OpenThreadEvent } from '../../services/tools.service';

@Directive()
export abstract class BrowseBase implements OnInit, OnDestroy {

    readonly browseAccountEvent = output<string>();
    readonly browseHashtagEvent = output<string>();
    readonly browseThreadEvent = output<OpenThreadEvent>();

    abstract ngOnInit();
    abstract ngOnDestroy();
      
    browseAccount(accountName: string): void {
        this.browseAccountEvent.emit(accountName);
    }

    browseHashtag(hashtag: string): void {
        this.browseHashtagEvent.emit(hashtag);
    }

    browseThread(openThreadEvent: OpenThreadEvent): void {
        this.browseThreadEvent.emit(openThreadEvent);
    }
}