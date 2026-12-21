const DB_KEY = 'counterpoint.store.v1';
const USER_KEY = 'counterpoint.profile';

export class LocalStore {
  #storage;
  #saved;

  constructor(storage) {
    this.#storage = storage;
    this.#saved = storage.getItem(DB_KEY);
  }

  load() {
    return this.#saved === null ? null : JSON.parse(this.#saved);
  }

  save(data) {
    // An older tab must not overwrite a more recent sale.
    if (this.#storage.getItem(DB_KEY) !== this.#saved)
      throw Error('Store data changed in another tab. Reload this page before saving.');
    const text = JSON.stringify(data);
    this.#storage.setItem(DB_KEY, text);
    this.#saved = text;
  }

  get profile() {
    return this.#storage.getItem(USER_KEY) ?? 'admin';
  }

  set profile(id) {
    this.#storage.setItem(USER_KEY, id);
  }

  isStoreEvent(event) {
    return event.storageArea === this.#storage && [DB_KEY, USER_KEY, null].includes(event.key);
  }
}
