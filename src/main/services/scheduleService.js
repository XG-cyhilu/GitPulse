'use strict';

const store = require('./storeService');
const collector = require('./collectorService');

let timer = null;
let running = false;

function dueForRun() {
  const settings = store.settings();
  if (!settings.lastRunAt) return true;
  const hours = Number(settings.intervalHours) || 24;
  const last = new Date(settings.lastRunAt).getTime();
  if (Number.isNaN(last)) return true;
  return Date.now() - last >= hours * 3600 * 1000;
}

async function tick(onProgress) {
  if (running || !store.repos().length || !dueForRun()) return;
  running = true;
  try {
    await collector.refreshAll({ onProgress });
  } catch (err) {
    console.log('[scheduler]', err.message);
  } finally {
    running = false;
  }
}

function start(onProgress) {
  if (timer) clearInterval(timer);
  setTimeout(() => tick(onProgress), 1200);
  timer = setInterval(() => tick(onProgress), 60 * 1000);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { start, stop, tick, dueForRun };
