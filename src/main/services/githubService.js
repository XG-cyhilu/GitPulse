'use strict';

const { net } = require('electron');

const API = 'https://api.github.com';
const UA = 'GitPulse/0.1 (+https://github.com)';

function httpFetch(url, init) {
  if (net && typeof net.fetch === 'function') return net.fetch(url, init);
  return fetch(url, init);
}

function buildHeaders(token, extra) {
  const headers = {
    'User-Agent': UA,
    Accept: 'application/vnd.github+json',
  };
  if (token) headers.Authorization = 'Bearer ' + token;
  return Object.assign(headers, extra || {});
}

async function request(url, token, extra) {
  const res = await httpFetch(url, { headers: buildHeaders(token, extra) });
  if (res.status === 403 || res.status === 429) {
    const reset = res.headers.get('x-ratelimit-reset');
    const hint = reset
      ? '（配额重置 ' + new Date(Number(reset) * 1000).toLocaleTimeString('zh-CN') + '）'
      : '';
    throw new Error('GitHub 接口被限流' + hint + '，未登录时每小时只有 60 次，建议在设置里填 Token');
  }
  if (res.status === 404) throw new Error('仓库或用户不存在');
  if (!res.ok) throw new Error('GitHub 返回 HTTP ' + res.status);
  return res;
}

async function fetchRepo(owner, repo, token, opts) {
  const base = (opts && opts.apiBase) || API;
  const res = await request(base + '/repos/' + owner + '/' + repo, token);
  const data = await res.json();
  return {
    id: data.full_name,
    owner: data.owner.login,
    repo: data.name,
    stars: data.stargazers_count,
    forks: data.forks_count,
    issues: data.open_issues_count,
    watchers: data.subscribers_count,
    description: data.description || '',
    language: data.language || '',
    htmlUrl: data.html_url,
    avatar: data.owner.avatar_url,
    pushedAt: data.pushed_at,
    createdAt: data.created_at,
  };
}

async function backfillStars(owner, repo, token, maxPages, opts) {
  if (!token) return [];
  const base = (opts && opts.apiBase) || API;
  const limit = maxPages || 6;
  const accept = 'application/vnd.github.starfox-preview+json';
  const dates = [];
  let page = 1;
  let url = base + '/repos/' + owner + '/' + repo + '/stargazers?per_page=100&page=1';

  while (page <= limit) {
    const res = await request(url, token, { Accept: accept });
    const list = await res.json();
    if (!Array.isArray(list) || !list.length) break;
    const hasTimeline = list.some((item) => item.starred_at);
    if (!hasTimeline) return [];
    list.forEach((item) => {
      if (item.starred_at) dates.push(item.starred_at.slice(0, 10));
    });
    const link = res.headers.get('link') || '';
    const nextMatch = /<([^>]+)>;\s*rel="next"/.exec(link);
    if (!nextMatch) break;
    url = nextMatch[1];
    page += 1;
  }

  if (!dates.length) return [];

  const perDay = {};
  dates.forEach((date) => {
    perDay[date] = (perDay[date] || 0) + 1;
  });

  const result = [];
  let running = 0;
  Object.keys(perDay).sort().forEach((date) => {
    running += perDay[date];
    result.push({ date, stars: running });
  });

  return result;
}

async function fetchContributions(login, opts) {
  const base = (opts && opts.htmlBase) || 'https://github.com';
  const url = base + '/users/' + encodeURIComponent(login) + '/contributions';
  const res = await httpFetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) GitPulse/0.1',
      Accept: 'text/html',
    },
  });
  if (res.status === 404) throw new Error('这个账号没有公开贡献日历，组织账号（如 microsoft）和个人小号都查不到，换成个人用户名试试');
  if (!res.ok) throw new Error('贡献页获取失败 HTTP ' + res.status);

  const html = await res.text();
  const days = {};
  const cellRe = /<td[^>]*class="[^"]*ContributionCalendar-day[^"]*"[^>]*>/g;
  let match;
  while ((match = cellRe.exec(html))) {
    const tag = match[0];
    const dateMatch = /data-date="([0-9]{4}-[0-9]{2}-[0-9]{2})"/.exec(tag);
    const levelMatch = /data-level="([0-4])"/.exec(tag);
    if (dateMatch && levelMatch) days[dateMatch[1]] = Number(levelMatch[1]);
  }

  const totalMatch = /([0-9,]+)\s+contributions?\s+in\s+the\s+last\s+year/i.exec(html);
  const total = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : null;

  return { login, days, total, fetchedAt: new Date().toISOString() };
}

module.exports = { fetchRepo, backfillStars, fetchContributions };




