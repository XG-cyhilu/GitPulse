'use strict';

const { app } = require('electron');
const path = require('path');
const store = require('../src/main/services/storeService');
const collector = require('../src/main/services/collectorService');

const REPOS = [
  ['microsoft', 'fluentui'],
  ['tailwindlabs', 'tailwindcss'],
  ['vercel', 'next.js'],
];

app.setPath('userData', path.join(app.getPath('appData'), 'gitpulse'));

app.whenReady().then(async () => {
  store.init(path.join(app.getPath('userData'), 'gitpulse-store.json'));
  for (const item of REPOS) {
    try {
      if (store.repos().some((repo) => repo.id === item[0] + '/' + item[1])) {
        console.log('skip', item.join('/'));
        continue;
      }
      const meta = await collector.addRepo(item[0], item[1], '');
      console.log('added', meta.id, meta.stars);
    } catch (err) {
      console.log('fail', item.join('/'), err.message);
    }
  }
  app.quit();
});
