'use strict';

(function () {
  const GP = window.GP;

  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll('.nav__item'), function (item) {
      item.addEventListener('click', function () {
        GP.go(item.dataset.view);
        if (GP.views[item.dataset.view] && GP.views[item.dataset.view].onEnter) {
          GP.views[item.dataset.view].onEnter();
        }
      });
    });

    document.getElementById('btnRefresh').addEventListener('click', function () {
      GP.refreshAll();
    });

    if (window.gp && window.gp.onStateChanged) {
      window.gp.onStateChanged(function (payload) {
        if (!payload) return;
        GP.state = payload;
        GP.setStatus('后台抓取完成 · ' + GP.formatDate(payload.settings.lastRunAt));
        GP.afterStateChange();
        if (GP.views[GP.view] && GP.views[GP.view].onEnter) GP.views[GP.view].onEnter();
      });
    }

    if (window.gp && window.gp.onProgress) {
      window.gp.onProgress(function (payload) {
        if (!payload) return;
        if (payload.phase === 'start') {
          GP.setStatus('正在抓取 ' + payload.index + '/' + payload.total + '：' + payload.id);
        } else if (payload.phase === 'done') {
          GP.setStatus('抓取完成');
        }
      });
    }
  }

  async function boot() {
    bind();
    await GP.load();
    const settings = (GP.state && GP.state.settings) || {};
    GP.setStatus(
      (GP.state.repos || []).length
        ? '已加载 ' + GP.state.repos.length + ' 个仓库 · 上次抓取 ' + GP.formatDate(settings.lastRunAt)
        : '还没有仓库，先去「仓库」页添加'
    );
    GP.go('dashboard');
    GP.views.dashboard.render();
  }

  boot();
})();
