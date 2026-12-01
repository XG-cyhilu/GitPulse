'use strict';

const github = require('./githubService');
const store = require('./storeService');

function today() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function collectRepo(id, token, options) {
  const opts = options || {};
  const settings = store.settings();
  const ctx = { apiBase: settings.apiBase, htmlBase: settings.htmlBase };
  const parts = id.split('/');
  const owner = parts[0];
  const repo = parts[1];

  const meta = await github.fetchRepo(owner, repo, token, ctx);

  if (!store.snapshots(id).length && !opts.skipBackfill) {
    try {
      const history = await github.backfillStars(owner, repo, token, 6, ctx);
      history.forEach((point) => store.recordSnapshot(id, point));
    } catch (err) {
      if (/限流/.test(err.message)) throw err;
    }
  }

  store.recordSnapshot(id, {
    date: today(),
    stars: meta.stars,
    forks: meta.forks,
    issues: meta.issues,
  });
  store.setMeta(id, meta);

  return meta;
}

async function refreshAll(options) {
  const opts = options || {};
  const token = store.settings().token;
  const repos = store.repos();
  const results = [];

  for (let index = 0; index < repos.length; index += 1) {
    const item = repos[index];
    if (opts.onProgress) {
      opts.onProgress({ index: index + 1, total: repos.length, id: item.id, phase: 'start' });
    }
    try {
      const meta = await collectRepo(item.id, token, opts);
      results.push({ id: item.id, ok: true, meta });
    } catch (err) {
      results.push({ id: item.id, ok: false, error: err.message });
    }
    if (index < repos.length - 1) await sleep(260);
  }

  store.updateSettings({ lastRunAt: new Date().toISOString() });
  if (opts.onProgress) opts.onProgress({ phase: 'done', results });

  return { ranAt: new Date().toISOString(), results };
}

async function addRepo(owner, repo, token) {
  const id = owner + '/' + repo;
  store.addRepo(owner, repo);
  const meta = await collectRepo(id, token, {});
  return meta;
}

module.exports = { collectRepo, refreshAll, addRepo, today };

