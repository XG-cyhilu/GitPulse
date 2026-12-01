'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  repos: [],
  snapshots: {},
  metas: {},
  contributions: {},
  settings: {
    token: '',
    apiBase: 'https://api.github.com',
    htmlBase: 'https://github.com',
    proxy: '',
    intervalHours: 24,
    activeLogin: '',
    lastRunAt: '',
  },
};

class Store {
  constructor() {
    this.file = '';
    this.data = JSON.parse(JSON.stringify(DEFAULTS));
  }

  init(file) {
    this.file = file;
    if (fs.existsSync(file)) {
      try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
        this.data = {
          repos: raw.repos || [],
          snapshots: raw.snapshots || {},
          metas: raw.metas || {},
          contributions: raw.contributions || {},
          settings: Object.assign({}, DEFAULTS.settings, raw.settings || {}),
        };
      } catch (err) {
        this.data = JSON.parse(JSON.stringify(DEFAULTS));
      }
    } else {
      this.save();
    }
  }

  save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8');
  }

  repos() {
    return this.data.repos;
  }

  addRepo(owner, repo) {
    const id = owner + '/' + repo;
    if (this.data.repos.some((item) => item.id === id)) return false;
    this.data.repos.push({ id, owner, repo, addedAt: new Date().toISOString() });
    this.save();
    return true;
  }

  removeRepo(id) {
    this.data.repos = this.data.repos.filter((item) => item.id !== id);
    delete this.data.snapshots[id];
    delete this.data.metas[id];
    this.save();
  }

  setMeta(id, meta) {
    this.data.metas[id] = Object.assign({}, meta, { fetchedAt: new Date().toISOString() });
    this.save();
  }

  meta(id) {
    return this.data.metas[id] || null;
  }

  recordSnapshot(id, point) {
    if (!this.data.snapshots[id]) this.data.snapshots[id] = [];
    const list = this.data.snapshots[id];
    const existing = list.find((item) => item.date === point.date);
    if (existing) {
      if (typeof point.stars === 'number') existing.stars = point.stars;
      if (typeof point.forks === 'number') existing.forks = point.forks;
      if (typeof point.issues === 'number') existing.issues = point.issues;
    } else {
      list.push({
        date: point.date,
        stars: typeof point.stars === 'number' ? point.stars : null,
        forks: typeof point.forks === 'number' ? point.forks : null,
        issues: typeof point.issues === 'number' ? point.issues : null,
      });
    }
    list.sort((a, b) => a.date.localeCompare(b.date));
    this.save();
  }

  snapshots(id) {
    return this.data.snapshots[id] || [];
  }

  snapshotsAll() {
    return this.data.snapshots;
  }

  setContributions(login, payload) {
    this.data.contributions[login] = Object.assign({}, payload, {
      fetchedAt: new Date().toISOString(),
    });
    this.save();
  }

  contributions(login) {
    return this.data.contributions[login] || null;
  }

  settings() {
    return this.data.settings;
  }

  updateSettings(patch) {
    Object.assign(this.data.settings, patch || {});
    this.save();
    return this.data.settings;
  }
}

module.exports = new Store();


