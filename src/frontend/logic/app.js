'use strict';

(function () {
  const GP = {
    state: null,
    view: 'dashboard',
    views: {},
    busy: false,
  };

  GP.todayStr = function () {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 10);
  };

  GP.formatNumber = function (value) {
    const num = Number(value || 0);
    if (num >= 1000000) return (num / 1000000).toFixed(num >= 10000000 ? 0 : 1) + 'm';
    if (num >= 1000) return (num / 1000).toFixed(num >= 10000 ? 0 : 1) + 'k';
    return String(num);
  };

  GP.formatFull = function (value) {
    return Number(value || 0).toLocaleString('zh-CN');
  };

  // GitHub 很多仓库描述里带 :shortcode: 形式的 emoji 标记，展示时清掉
  GP.cleanText = function (text) {
    if (!text) return '';
    return String(text)
      .replace(/:[a-z0-9_+\-]+:/gi, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  };

  GP.formatDate = function (text) {
    if (!text) return '--';
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) return text;
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  GP.snapshotsOf = function (id) {
    return (GP.state && GP.state.snapshots && GP.state.snapshots[id]) || [];
  };

  GP.metaOf = function (id) {
    return (GP.state && GP.state.metas && GP.state.metas[id]) || null;
  };

  GP.starsOf = function (id) {
    const meta = GP.metaOf(id);
    if (meta && typeof meta.stars === 'number') return meta.stars;
    const snaps = GP.snapshotsOf(id);
    for (let index = snaps.length - 1; index >= 0; index -= 1) {
      if (typeof snaps[index].stars === 'number') return snaps[index].stars;
    }
    return 0;
  };

  GP.deltaOf = function (id, days) {
    const snaps = GP.snapshotsOf(id).filter(function (point) {
      return typeof point.stars === 'number';
    });
    if (snaps.length < 2) return null;
    const last = snaps[snaps.length - 1];
    let compare = null;
    for (let index = snaps.length - 1; index >= 0; index -= 1) {
      const diff = (new Date(last.date) - new Date(snaps[index].date)) / 86400000;
      if (diff >= days - 0.5) {
        compare = snaps[index];
        break;
      }
    }
    if (!compare) compare = snaps[0];
    return last.stars - compare.stars;
  };

  GP.latestDelta = function (id) {
    const snaps = GP.snapshotsOf(id).filter(function (point) {
      return typeof point.stars === 'number';
    });
    if (snaps.length < 2) return null;
    return snaps[snaps.length - 1].stars - snaps[snaps.length - 2].stars;
  };

  GP.series = function (id, days) {
    const limit = days || 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - limit + 1);
    const from = cutoff.toISOString().slice(0, 10);
    return GP.snapshotsOf(id)
      .filter(function (point) {
        return typeof point.stars === 'number' && point.date >= from;
      })
      .map(function (point) {
        return { date: point.date, value: point.stars };
      });
  };

  GP.totalSeries = function (days) {
    const limit = days || 30;
    const map = new Map();
    (GP.state.repos || []).forEach(function (repo) {
      const snaps = GP.snapshotsOf(repo.id).filter(function (point) {
        return typeof point.stars === 'number';
      });
      snaps.forEach(function (point) {
        map.set(point.date, (map.get(point.date) || 0) + point.stars);
      });
    });
    const all = Array.from(map.entries()).sort(function (a, b) {
      return a[0].localeCompare(b[0]);
    });
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - limit + 1);
    const from = cutoff.toISOString().slice(0, 10);
    return all
      .filter(function (entry) { return entry[0] >= from; })
      .map(function (entry) {
        return { date: entry[0], value: entry[1] };
      });
  };

  GP.totals = function () {
    const repos = (GP.state && GP.state.repos) || [];
    let stars = 0;
    let forks = 0;
    let issues = 0;
    let todayDelta = 0;
    let weekDelta = 0;
    repos.forEach(function (repo) {
      const meta = GP.metaOf(repo.id);
      stars += GP.starsOf(repo.id);
      forks += (meta && meta.forks) || 0;
      issues += (meta && meta.issues) || 0;
      const today = GP.latestDelta(repo.id);
      if (typeof today === 'number' && today > 0) todayDelta += today;
      const week = GP.deltaOf(repo.id, 7);
      if (typeof week === 'number' && week > 0) weekDelta += week;
    });
    return { stars: stars, forks: forks, issues: issues, repos: repos.length, today: todayDelta, week: weekDelta };
  };

  GP.contribUsers = function () {
    const map = new Map();
    (GP.state.repos || []).forEach(function (repo) {
      const meta = GP.metaOf(repo.id);
      const login = (meta && meta.owner) || repo.owner;
      if (login) map.set(login.toLowerCase(), meta && meta.avatar ? meta.avatar : '');
    });
    return Array.from(map.keys()).sort();
  };

  GP.parseRepoInput = function (raw) {
    let text = String(raw || '').trim();
    if (!text) return { ok: false, reason: 'empty' };
    const origin = text;
    text = text.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/^github\.com\//i, '');
    text = text.split('?')[0].split('#')[0].replace(/\/+$/, '').replace(/\.git$/i, '');
    const match = /^([A-Za-z0-9-_.]+)\/([A-Za-z0-9-_.]+)$/.exec(text);
    if (!match) return { ok: false, reason: 'format', origin: origin };
    return { ok: true, owner: match[1], repo: match[2], id: match[1] + '/' + match[2], url: 'https://github.com/' + match[1] + '/' + match[2] };
  };

  GP.setStatus = function (text) {
    const node = document.getElementById('statusText');
    if (node) node.textContent = text;
  };

  GP.setBusy = function (busy, text) {
    GP.busy = busy;
    const buttons = document.querySelectorAll('#btnRefresh, #btnAdd, #btnContrib, #btnRefresh2');
    Array.prototype.forEach.call(buttons, function (button) {
      button.disabled = busy;
    });
    if (text) GP.setStatus(text);
  };

  GP.load = async function () {
    GP.state = await window.gp.state();
    GP.afterStateChange();
  };

  GP.afterStateChange = function () {
    document.getElementById('navRepoCount').textContent = (GP.state.repos || []).length;
    const foot = document.getElementById('navFoot');
    const settings = GP.state.settings || {};
    foot.innerHTML =
      '<div>上次抓取：' + GP.formatDate(settings.lastRunAt) + '</div>' +
      '<div>本地快照：' + Object.keys(GP.state.snapshots || {}).length + ' 个仓库</div>';
    Object.keys(GP.views).forEach(function (key) {
      if (GP.views[key] && GP.views[key].keepStale !== true) {
        GP.views[key].render();
      }
    });
  };

  GP.go = function (view) {
    GP.view = view;
    Array.prototype.forEach.call(document.querySelectorAll('.nav__item'), function (item) {
      item.classList.toggle('is-active', item.dataset.view === view);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.view'), function (section) {
      section.classList.toggle('is-active', section.id === 'view-' + view);
    });
    if (GP.views[view] && GP.views[view].onEnter) GP.views[view].onEnter();
  };

  GP.refreshAll = async function () {
    if (GP.busy || !GP.state.repos.length) return;
    GP.setBusy(true, '正在抓取 GitHub 数据');
    try {
      const result = await window.gp.refresh();
      if (result.ok) {
        GP.state = result.state;
        const bad = (result.report.results || []).filter(function (item) { return !item.ok; });
        GP.setStatus(bad.length ? '完成，' + bad.length + ' 个仓库失败：' + bad[0].error : '已更新 ' + GP.formatDate(result.report.ranAt));
        GP.afterStateChange();
      } else {
        GP.setStatus('抓取失败：' + result.error);
      }
    } catch (err) {
      GP.setStatus('抓取失败：' + err.message);
    } finally {
      GP.setBusy(false);
    }
  };

  GP.removeRepo = async function (id) {
    const result = await window.gp.removeRepo(id);
    GP.state = result;
    GP.setStatus('已移除 ' + id);
    GP.afterStateChange();
    GP.go(GP.view);
  };

  window.GP = GP;
})();
