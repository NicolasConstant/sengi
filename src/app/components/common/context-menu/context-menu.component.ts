import { Component, ContentChildren, EventEmitter, Input, OnDestroy, Output, QueryList, ChangeDetectionStrategy } from '@angular/core';
import { Subscription } from 'rxjs';

import { ContextMenuItemDirective } from './context-menu-item.directive';
import { ContextMenuService, ContextMenuShowEvent } from './context-menu.service';

@Component({
    standalone: false,
    selector: 'context-menu',
    changeDetection: ChangeDetectionStrategy.Eager,
    template: ' '
})
export class ContextMenuComponent implements OnDestroy {
    @Input() public menuClass = '';
    @Input() public disabled = false;

    @Output() public close = new EventEmitter<any>();
    @Output() public open = new EventEmitter<any>();

    @ContentChildren(ContextMenuItemDirective) public menuItems: QueryList<ContextMenuItemDirective>;

    private subscription = new Subscription();

    constructor(private contextMenuService: ContextMenuService) {
        this.subscription.add(contextMenuService.show.subscribe(menuEvent => {
            this.onMenuEvent(menuEvent);
        }));
    }

    ngOnDestroy(): void {
        this.subscription.unsubscribe();
    }

    public onMenuEvent(menuEvent: ContextMenuShowEvent): void {
        if (this.disabled) {
            return;
        }

        const { contextMenu, event, item } = menuEvent;
        if (contextMenu && contextMenu !== this) {
            return;
        }

        const visibleMenuItems = this.menuItems.filter(menuItem => this.isMenuItemVisible(menuItem));
        this.contextMenuService.openContextMenu({
            contextMenu: this,
            event: event,
            item: item,
            menuItems: visibleMenuItems,
            menuClass: this.menuClass
        });

        this.open.next(menuEvent);
    }

    public closeAll(): void {
        this.contextMenuService.closeAllContextMenus({ eventType: 'cancel' });
    }

    private isMenuItemVisible(menuItem: ContextMenuItemDirective): boolean {
        return menuItem.evaluate(menuItem.visible);
    }
}
