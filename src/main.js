import { App } from './App.js';
import { Store } from './domain/Store.js';
import { LocalStore } from './data/LocalStore.js';
import { Spreadsheets } from './data/Spreadsheets.js';
import { receiptStyles } from './ui/receiptStyles.js';
import { loadIcons } from './ui/icons.js';

function start() {
  let repository, store;
  try {
    repository = new LocalStore(window.localStorage);
    store = new Store(repository);
  } catch {
    document.querySelector('#app').innerHTML =
      '<main class="login"><div class="panel"><h1>Store unavailable</h1><p>Check that local storage is enabled and has enough space. Your existing records have been left untouched.</p></div></main>';
    return;
  }
  const style = document.createElement('style');
  style.textContent = receiptStyles;
  document.head.append(style);
  loadIcons(document);
  const app = new App(document, store, new Spreadsheets(new DOMParser()));
  app.start();
  window.addEventListener('storage', (event) => {
    if (repository.isStoreEvent(event)) window.location.reload();
  });
}

start();
