import { getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';

/**
 * The Angular CLI unit-test builder initializes the TestBed with strict template
 * checks (errorOnUnknownElements / errorOnUnknownProperties). This legacy test
 * suite was written against the historical lenient behavior of the Angular 7
 * test environment, so re-initialize the TestBed with those checks disabled.
 */
const testBed = getTestBed();
testBed.resetTestEnvironment();
testBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
    errorOnUnknownElements: false,
    errorOnUnknownProperties: false
});


