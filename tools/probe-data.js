'use strict';

const { app } = require('electron');
const github = require('../src/main/services/githubService');

app.whenReady().then(async () => {
  try {
    const meta = await github.fetchRepo('microsoft', 'fluentui', '');
    console.log('repo', meta.id, meta.stars, meta.forks, meta.language);

    const history = await github.backfillStars('microsoft', 'fluentui', '', 3);
    console.log('backfill points', history.length, history.slice(-3));

    const contrib = await github.fetchContributions('torvalds');
    const keys = Object.keys(contrib.days);
    console.log('contrib days', keys.length, 'total', contrib.total, 'sample', keys.slice(-3).map((k) => k + ':' + contrib.days[k]));
  } catch (err) {
    console.log('ERR', err.message);
  }
  app.quit();
});
