import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { Spreadsheets } from '../src/data/Spreadsheets.js';

const read = (file) => readFileSync(file, 'utf8');

export function sheets() {
  const { window } = new JSDOM();
  return new Spreadsheets(new window.DOMParser());
}

export function browser(storage) {
  const { window } = new JSDOM(read('dist/index.html'), {
    url: 'https://pos.test/',
    runScripts: 'outside-only',
  });
  window.setTimeout = (fn, ms) => setTimeout(fn, ms).unref();
  window.clearTimeout = clearTimeout;
  // jsdom does not yet provide the native dialog methods or layout.
  window.HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
  // jsdom does not populate event.source for JSZip's postMessage scheduler.
  window.setImmediate = setImmediate;
  window.clearImmediate = clearImmediate;
  window.scrollTo = () => {};
  for (const [key, value] of Object.entries(storage || {})) window.localStorage.setItem(key, value);
  window.eval(read('dist/app.js'));
  return window;
}
