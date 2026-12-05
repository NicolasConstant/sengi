import { Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, ChangeDetectionStrategy } from '@angular/core';
import { Subscription } from 'rxjs';

import { ContextMenuItemDirective } from './context-menu-item.directive';

@Component({
    standalone: false,
    selector: 'context-menu-content',
    styles: [`
        .passive {
            display: block;
            padding: 3px 20px;
            clear: both;
            font-weight: normal;
            white-space: nowrap;
        }
    `],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
        <div class="dropdown open show ngx-contextmenu" [ngClass]="menuClass" tabindex="0">
            <ul #menu class="dropdown-menu show" style="position: static; float: none;" tabindex="0">
                <li *ngFor="let menuItem of menuItems"
                    [class.disabled]="!isMenuItemEnabled(menuItem)"
                    [class.divider]="isMenuItemDivider(menuItem)"
                    [attr.role]="isMenuItemDivider(menuItem) ? 'separator' : undefined">
                    <a *ngIf="!isMenuItemDivider(menuItem) && !isMenuItemPassive(menuItem)" href
                        [class.active]="menuItem.isActive && isMenuItemEnabled(menuItem)"
                        (click)="onMenuItemSelect(menuItem, $event)">
                        <ng-template [ngTemplateOutlet]="menuItem.template" [ngTemplateOutletContext]="{ $implicit: item }"></ng-template>
                    </a>

                    <span (click)="stopEvent($event)" (contextmenu)="stopEvent($event)" class="passive"
                        *ngIf="!isMenuItemDivider(menuItem) && isMenuItemPassive(menuItem)">
                        <ng-template [ngTemplateOutlet]="menuItem.template" [ngTemplateOutletContext]="{ $implicit: item }"></ng-template>
                    </span>
                </li>
            </ul>
        </div>
    `
})
export class ContextMenuContentComponent implements OnDestroy {
    @Input() public menuItems: ContextMenuItemDirective[];
    @Input() public item: any;
    @Input() public event: MouseEvent;
    @Input() public menuClass: string;

    @Output() public execute = new EventEmitter<any>();
    @Output() public closeAllMenus = new EventEmitter<any>();

    private subscription = new Subscription();

    ngOnInit(): void {
        this.menuItems.forEach(menuItem => {
            menuItem.currentItem = this.item;
            this.subscription.add(menuItem.execute.subscribe(event => {
                this.execute.emit({ event: event.event, item: event.item, menuItem });
            }));
        });
    }

    ngOnDestroy(): void {
        this.subscription.unsubscribe();
    }

    public isMenuItemEnabled(menuItem: ContextMenuItemDirective): boolean {
        return menuItem && menuItem.evaluate(menuItem.enabled);
    }

    public isMenuItemDivider(menuItem: ContextMenuItemDirective): boolean {
        return menuItem && menuItem.evaluate(menuItem.divider);
    }

    public isMenuItemPassive(menuItem: ContextMenuItemDirective): boolean {
        return menuItem && menuItem.evaluate(menuItem.passive);
    }

    public stopEvent($event: Event): void {
        $event.stopPropagation();
    }

    public onMenuItemSelect(menuItem: ContextMenuItemDirective, event: Event): void {
        event.preventDefault();
        event.stopPropagation();
        menuItem.triggerExecute(this.item, event);
    }

    @HostListener('document:click', ['$event'])
    @HostListener('document:contextmenu', ['$event'])
    public closeMenu(event: MouseEvent): void {
        if (event.type === 'click' && event.button === 2) {
            return;
        }
        this.closeAllMenus.emit({ event });
    }

    @HostListener('window:keydown.Escape', ['$event'])
    public onEscape(event: KeyboardEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.closeAllMenus.emit({ event });
    }
}
