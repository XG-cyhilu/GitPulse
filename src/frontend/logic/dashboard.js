'use strict';

(function () {
  const GP = window.GP;

  function label(dateText) {
    return dateText.slice(5).replace('-', '/');
  }

  function renderKpi() {
    const totals = GP.totals();
    const cards = [
      { label: '追踪仓库', value: totals.repos, delta: totals.repos ? '按 Star 排序' : '还没有仓库', up: false },
      { label: 'Star 总数', value: GP.formatNumber(totals.stars), delta: GP.formatFull(totals.stars) + ' 个', up: false },
      { label: '今日新增', value: '+' + totals.today, delta: totals.today > 0 ? '还在涨' : '今天没有变化', up: totals.today > 0 },
      { label: '近 7 天新增', value: '+' + totals.week, delta: '基于每日快照', up: totals.week > 0 },
    ];
    document.getElementById('kpiRow').innerHTML = cards
      .map(function (card) {
        return (
          '<div class="kpi__card">' +
          '<div class="kpi__label">' + card.label + '</div>' +
          '<div class="kpi__value">' + card.value + '</div>' +
          '<div class="kpi__delta ' + (card.up ? 'kpi__delta--up' : 'kpi__delta--flat') + '">' + card.delta + '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderChart() {
    const host = document.getElementById('starChart');
    const series = GP.totalSeries(30).map(function (point) {
      return { value: point.value, label: label(point.date) };
    });
    document.getElementById('chartSub').textContent = series.length
      ? '近 30 天，共 ' + series.length + ' 个数据点'
      : '还没有快照，添加仓库后开始记录';
    host.innerHTML = window.Charts.areaChart(series, {
      width: Math.max(520, host.clientWidth || 880),
      height: series.length > 1 ? 278 : 186,
      formatValue: GP.formatNumber,
    });
    host.style.height = (series.length > 1 ? 278 : 186) + 'px';
  }

  function renderRank() {
    const host = document.getElementById('rankList');
    const repos = (GP.state.repos || []).slice().sort(function (a, b) {
      return GP.starsOf(b.id) - GP.starsOf(a.id);
    });
    if (!repos.length) {
      host.innerHTML =
        '<div class="empty"><div class="empty__title">还没有追踪任何仓库</div>' +
        '去「仓库」页填一个 作者/仓库，比如 microsoft/fluentui</div>';
      return;
    }
    host.innerHTML = repos
      .map(function (repo, index) {
        const meta = GP.metaOf(repo.id) || {};
        const stars = GP.starsOf(repo.id);
        const delta = GP.latestDelta(repo.id);
        const series = GP.series(repo.id, 14).map(function (point) { return { value: point.value }; });
        return (
          '<div class="rank__row" data-id="' + repo.id + '">' +
          '<span class="rank__index">' + (index + 1) + '</span>' +
          '<div class="rank__avatar">' + String(meta.owner || repo.owner).slice(0, 2).toUpperCase() + '</div>' +
          '<div class="rank__name">' +
          '<div class="rank__repo">' + repo.id + '</div>' +
          '<div class="rank__desc">' + (GP.cleanText(meta.description) || '暂无描述') + '</div>' +
          '</div>' +
          '<div class="rank__stars">★ ' + GP.formatFull(stars) + '</div>' +
          '<div class="rank__delta">' + (delta === null ? '--' : (delta >= 0 ? '+' : '') + delta) + '</div>' +
          '<div class="rank__spark">' +
          (series.length > 1 ? window.Charts.sparkline(series, 96, 28) : '<span class="rank__spark--none">待积累</span>') +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    Array.prototype.forEach.call(host.querySelectorAll('.rank__row'), function (row) {
      row.addEventListener('click', function () {
        const meta = GP.metaOf(row.dataset.id);
        if (meta && meta.htmlUrl) window.gp.open(meta.htmlUrl);
      });
    });
  }

  GP.views.dashboard = {
    render: function () {
      if (!GP.state) return;
      const repos = GP.state.repos || [];
      const settings = GP.state.settings || {};
      document.getElementById('dashSub').textContent = repos.length
        ? '共 ' + repos.length + ' 个仓库，上次抓取 ' + GP.formatDate(settings.lastRunAt)
        : '先添加一个仓库，数据从今天开始记录';
      renderKpi();
      renderChart();
      renderRank();
    },
    onEnter: function () { this.render(); },
  };

  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (GP.view === 'dashboard') renderChart();
    }, 300);
  });
})();
