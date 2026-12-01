'use strict';

(function () {
  const GP = window.GP;
  const input = document.getElementById('repoInput');
  const hint = document.getElementById('addHint');

  function updateHint() {
    const parsed = GP.parseRepoInput(input.value);
    if (!input.value.trim()) {
      hint.textContent = '支持粘贴完整链接，会自动去掉多余部分';
      hint.classList.remove('is-error');
      return;
    }
    if (parsed.ok) {
      hint.textContent = '将添加 ' + parsed.url;
      hint.classList.remove('is-error');
    } else {
      hint.textContent = '格式不对，应该是 作者/仓库，例如 microsoft/fluentui';
      hint.classList.add('is-error');
    }
  }

  input.addEventListener('input', function () {
    if (/^https?:\/\//i.test(input.value) || /^github\.com\//i.test(input.value)) {
      const parsed = GP.parseRepoInput(input.value);
      if (parsed.ok) input.value = parsed.id;
    }
    updateHint();
  });

  input.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') addRepo();
  });

  async function addRepo() {
    const parsed = GP.parseRepoInput(input.value);
    if (!parsed.ok) {
      hint.textContent = '格式不对，应该是 作者/仓库，例如 microsoft/fluentui';
      hint.classList.add('is-error');
      return;
    }
    GP.setBusy(true, '正在读取 ' + parsed.id);
    hint.textContent = '正在抓取 ' + parsed.id + ' 的 Star 与基础信息';
    hint.classList.remove('is-error');
    try {
      const result = await window.gp.addRepo(input.value);
      if (result.ok) {
        GP.state = result.state;
        input.value = '';
        hint.textContent = '已添加 ' + parsed.id + '，当前 ' + GP.formatFull(result.meta.stars) + ' stars';
        GP.setStatus('已添加 ' + parsed.id);
        GP.afterStateChange();
      } else {
        hint.textContent = '添加失败：' + result.error;
        hint.classList.add('is-error');
        GP.setStatus('添加失败');
      }
    } catch (err) {
      hint.textContent = '添加失败：' + err.message;
      hint.classList.add('is-error');
    } finally {
      GP.setBusy(false);
    }
  }

  document.getElementById('btnAdd').addEventListener('click', addRepo);

  function renderGrid() {
    const host = document.getElementById('repoGrid');
    const repos = GP.state.repos || [];
    if (!repos.length) {
      host.innerHTML =
        '<div class="empty"><div class="empty__title">还没有仓库</div>' +
        '在上面填一个 作者/仓库，Star 和贡献数据会自动开始记录</div>';
      return;
    }
    host.innerHTML = repos
      .slice()
      .sort(function (a, b) { return GP.starsOf(b.id) - GP.starsOf(a.id); })
      .map(function (repo) {
        const meta = GP.metaOf(repo.id) || {};
        const stars = GP.starsOf(repo.id);
        const delta = GP.latestDelta(repo.id);
        const series = GP.series(repo.id, 14).map(function (point) { return { value: point.value }; });
        return (
          '<article class="repo-card">' +
          '<div class="repo-card__head">' +
          '<div class="repo-card__avatar">' + String(meta.owner || repo.owner).slice(0, 2).toUpperCase() + '</div>' +
          '<div>' +
          '<div class="repo-card__title">' + (meta.repo || repo.repo) + '</div>' +
          '<div class="repo-card__owner">' + (meta.owner || repo.owner) + (meta.language ? ' · ' + meta.language : '') + '</div>' +
          '</div>' +
          '</div>' +
          '<p class="repo-card__desc">' + (GP.cleanText(meta.description) || '暂无描述') + '</p>' +
          '<div class="repo-card__stats">' +
          '<span class="repo-card__stat">★ <b>' + GP.formatFull(stars) + '</b></span>' +
          '<span class="repo-card__stat">Fork <b>' + GP.formatFull(meta.forks || 0) + '</b></span>' +
          '<span class="repo-card__stat">Issue <b>' + GP.formatFull(meta.issues || 0) + '</b></span>' +
          '</div>' +
          '<div class="repo-card__foot">' +
          '<div class="repo-card__trend">' +
          (delta === null
            ? '<span class="repo-card__trend--none">刚刚收录，明天起有走势</span>'
            : '近 14 天 <b class="' + (delta >= 0 ? 'is-up' : 'is-down') + '">' + (delta >= 0 ? '+' : '') + GP.formatFull(delta) + '</b>') +
          '</div>' +
          '<div class="repo-card__actions">' +
          '<button class="btn btn--ghost" data-act="open" data-id="' + repo.id + '">打开</button>' +
          '<button class="btn btn--ghost btn--danger" data-act="remove" data-id="' + repo.id + '">移除</button>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    Array.prototype.forEach.call(host.querySelectorAll('button[data-act]'), function (button) {
      button.addEventListener('click', function () {
        const id = button.dataset.id;
        if (button.dataset.act === 'open') {
          const meta = GP.metaOf(id);
          window.gp.open((meta && meta.htmlUrl) || 'https://github.com/' + id);
          return;
        }
        GP.removeRepo(id);
      });
    });
  }

  GP.views.repos = {
    render: function () {
      if (!GP.state) return;
      renderGrid();
      updateHint();
    },
    onEnter: function () {
      this.render();
      input.focus();
    },
  };
})();
