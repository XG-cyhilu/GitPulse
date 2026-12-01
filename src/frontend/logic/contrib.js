'use strict';

(function () {
  const GP = window.GP;
  const loginInput = document.getElementById('loginInput');
  const ownerList = document.getElementById('ownerList');
  const heatHost = document.getElementById('heatmap');
  let current = '';

  function isoDate(date) {
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 10);
  }

  function fillOwners() {
    const users = GP.contribUsers();
    ownerList.innerHTML = users
      .map(function (login) { return '<option value="' + login + '"></option>'; })
      .join('');
    const settings = GP.state.settings || {};
    if (!loginInput.value) {
      loginInput.value = settings.activeLogin || current || '';
    }
  }

  function renderHeatmap(data) {
    const days = (data && data.days) || {};
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 364);
    start.setDate(start.getDate() - start.getDay());

    const columns = [];
    const cursor = new Date(start);
    while (cursor <= today) {
      const column = [];
      for (let index = 0; index < 7; index += 1) {
        if (cursor > today) {
          column.push(null);
        } else {
          const key = isoDate(cursor);
          column.push({ date: key, level: days[key] || 0 });
        }
        cursor.setDate(cursor.getDate() + 1);
      }
      columns.push(column);
    }

    const columnsHtml = columns
      .map(function (column) {
        const first = column.find(function (cell) { return cell && cell.date.slice(8) === '01'; });
        const label = first ? Number(first.date.slice(5, 7)) + '月' : '';
        const cellsHtml = column
          .map(function (cell) {
            if (!cell) return '<div class="heatmap__cell" style="background:transparent"></div>';
            return (
              '<div class="heatmap__cell lv' + cell.level + '" title="' + cell.date +
              ' · 等级 ' + cell.level + '"></div>'
            );
          })
          .join('');
        return '<div class="heatmap__col"><div class="heatmap__label">' + label + '</div>' + cellsHtml + '</div>';
      })
      .join('');

    heatHost.innerHTML = columnsHtml;
  }

  function renderKpi(data) {
    const days = (data && data.days) || {};
    const keys = Object.keys(days).sort();
    const active = keys.filter(function (key) { return days[key] > 0; }).length;

    let best = 0;
    let run = 0;
    keys.forEach(function (key) {
      if (days[key] > 0) {
        run += 1;
        best = Math.max(best, run);
      } else {
        run = 0;
      }
    });

    const cards = [
      {
        label: '过去一年贡献',
        value: data && data.total !== null && data.total !== undefined ? GP.formatFull(data.total) : '--',
        note: '来自 GitHub 贡献日历',
      },
      { label: '有贡献的天数', value: active, note: '等级大于 0 的日期' },
      { label: '最长连续', value: best + ' 天', note: '连续有提交的区间' },
    ];
    document.getElementById('contribKpi').innerHTML = cards
      .map(function (card) {
        return (
          '<div class="kpi__card">' +
          '<div class="kpi__label">' + card.label + '</div>' +
          '<div class="kpi__value">' + card.value + '</div>' +
          '<div class="kpi__delta kpi__delta--flat">' + card.note + '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  async function load(login, force) {
    const name = String(login || '').trim();
    if (!name) {
      heatHost.innerHTML =
        '<div class="empty"><div class="empty__title">填一个 GitHub 用户名</div>' +
        '个人账号才有贡献日历，组织账号（比如 microsoft）没有</div>';
      document.getElementById('contribKpi').innerHTML = '';
      document.getElementById('contribMeta').textContent = '未加载';
      return;
    }
    GP.setBusy(true, '正在获取 ' + name + ' 的贡献日历');
    try {
      const result = await window.gp.contributions({ login: name, force: Boolean(force) });
      if (!result.ok) {
        heatHost.innerHTML =
          '<div class="empty"><div class="empty__title">抓取失败</div>' + result.error + '</div>';
        document.getElementById('contribMeta').textContent = '抓取失败';
        document.getElementById('contribSub').textContent = name + ' 的贡献日历不可用';
        return;
      }
      current = name;
      renderHeatmap(result.data);
      renderKpi(result.data);
      document.getElementById('contribMeta').textContent =
        (result.cached ? '本地缓存' : '刚刚抓取') + ' · ' + GP.formatDate(result.data.fetchedAt);
      document.getElementById('contribSub').textContent = name + ' 过去一年的贡献热力图';
      if (GP.view === 'contrib') GP.setStatus('已加载 ' + name + ' 的贡献');
    } catch (err) {
      heatHost.innerHTML = '<div class="empty"><div class="empty__title">出错了</div>' + err.message + '</div>';
    } finally {
      GP.setBusy(false);
    }
  }

  GP.views.contrib = {
    render: function () {
      if (!GP.state) return;
      fillOwners();
      const settings = GP.state.settings || {};
      const login = settings.activeLogin || loginInput.value;
      if (login) load(login, false);
    },
    onEnter: function () {
      this.render();
      loginInput.focus();
    },
  };

  document.getElementById('btnContrib').addEventListener('click', function () {
    load(loginInput.value, true);
  });

  loginInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') load(loginInput.value, true);
  });
})();
