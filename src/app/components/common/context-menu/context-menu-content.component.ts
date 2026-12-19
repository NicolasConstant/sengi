import { Component, Input, OnDestroy, ChangeDetectionStrategy, output, OnInit } from '@angular/core';
import { NgClass, NgTemplateOutlet } from '@angular/common';
import { Subscription } from 'rxjs';

import { ContextMenuItemDirective } from './context-menu-item.directive';

@Component({
    selector: 'app-context-menu-content',
    styles: [
        `
            .passive {
                display: block;
                padding: 3px 20px;
                clear: both;
                font-weight: normal;
                white-space: nowrap;
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:click)': 'closeMenu($event)',
        '(document:contextmenu)': 'closeMenu($event)',
        '(window:keydown.Escape)': 'onEscape($event)',
    },
    template: `
        <div class="dropdown open show ngx-contextmenu" [ngClass]="menuClass" tabindex="0">
            <ul #menu class="dropdown-menu show" style="position: static; float: none;" tabindex="0">
                @for (menuItem of menuItems; track menuItem) {
                    <li
                        [class.disabled]="!isMenuItemEnabled(menuItem)"
                        [class.divider]="isMenuItemDivider(menuItem)"
                        [attr.role]="isMenuItemDivider(menuItem) ? 'separator' : undefined"
                    >
                        @if (!isMenuItemDivider(menuItem) && !isMenuItemPassive(menuItem)) {
                            <a
                                href
                                [class.active]="menuItem.isActive && isMenuItemEnabled(menuItem)"
                                (click)="onMenuItemSelect(menuItem, $event)"
                            >
                                <ng-template
                                    [ngTemplateOutlet]="menuItem.template"
                                    [ngTemplateOutletContext]="{ $implicit: item }"
                                ></ng-template>
                            </a>
                        }
                        @if (!isMenuItemDivider(menuItem) && isMenuItemPassive(menuItem)) {
                            <span (click)="stopEvent($event)" (contextmenu)="stopEvent($event)" role="presentation" class="passive">
                                <ng-template
                                    [ngTemplateOutlet]="menuItem.template"
                                    [ngTemplateOutletContext]="{ $implicit: item }"
                                ></ng-template>
                            </span>
                        }
                    </li>
                }
            </ul>
        </div>
    `,
    imports: [NgClass, NgTemplateOutlet],
})
export class ContextMenuContentComponent implements OnDestroy, OnInit {
    @Input() public menuItems: ContextMenuItemDirective[];
    @Input() public item: any;
    @Input() public event: MouseEvent;
    @Input() public menuClass: string;

    public readonly execute = output<any>();
    public readonly closeAllMenus = output<any>();

    private subscription = new Subscription();

    ngOnInit(): void {
        this.menuItems.forEach((menuItem) => {
            menuItem.currentItem = this.item;
            this.subscription.add(
                menuItem.execute.subscribe((event) => {
                    this.execute.emit({ event: event.event, item: event.item, menuItem });
                }),
            );
        });
    }

    ngOnDestroy(): void {
        this.subscription.unsubscribe();
    }

    public isMenuItemEnabled(menuItem: ContextMenuItemDirective): boolean {
        return menuItem && menuItem.evaluate(menuItem.enabled());
    }

    public isMenuItemDivider(menuItem: ContextMenuItemDirective): boolean {
        return menuItem && menuItem.evaluate(menuItem.divider());
    }

    public isMenuItemPassive(menuItem: ContextMenuItemDirective): boolean {
        return menuItem && menuItem.evaluate(menuItem.passive());
    }

    public stopEvent($event: Event): void {
        $event.stopPropagation();
    }

    public onMenuItemSelect(menuItem: ContextMenuItemDirective, event: Event): void {
        event.preventDefault();
        event.stopPropagation();
        menuItem.triggerExecute(this.item, event);
    }

    public closeMenu(event: MouseEvent): void {
        if (event.type === 'click' && event.button === 2) {
            return;
        }
        this.closeAllMenus.emit({ event });
    }

    public onEscape(event: KeyboardEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.closeAllMenus.emit({ event });
    }
}
