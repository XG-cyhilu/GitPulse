'use strict';

(function () {
  const GP = window.GP;
  const tokenInput = document.getElementById('tokenInput');
  const intervalSelect = document.getElementById('intervalSelect');
  const proxyInput = document.getElementById('proxyInput');
  const apiInput = document.getElementById('apiInput');
  const htmlInput = document.getElementById('htmlInput');

  GP.views.settings = {
    keepStale: true,
    render: function () {
      if (!GP.state) return;
      const settings = GP.state.settings || {};
      tokenInput.value = settings.token || '';
      intervalSelect.value = String(settings.intervalHours || 24);
      proxyInput.value = settings.proxy || '';
      apiInput.value = settings.apiBase || 'https://api.github.com';
      htmlInput.value = settings.htmlBase || 'https://github.com';
      document.getElementById('lastRunText').textContent = '上次抓取：' + GP.formatDate(settings.lastRunAt);
      document.getElementById('dataPath').textContent = GP.state.dataPath || '--';
    },
    onEnter: function () { this.render(); },
  };

  document.getElementById('btnToken').addEventListener('click', async function () {
    GP.state = await window.gp.saveSettings({ token: tokenInput.value.trim() });
    GP.setStatus(tokenInput.value.trim() ? '令牌已保存' : '已清空令牌，回到匿名访问');
    GP.afterStateChange();
  });

  intervalSelect.addEventListener('change', async function () {
    GP.state = await window.gp.saveSettings({ intervalHours: Number(intervalSelect.value) || 24 });
    GP.setStatus('抓取间隔已改为 ' + intervalSelect.value + ' 小时');
    GP.afterStateChange();
  });

  document.getElementById('btnNetwork').addEventListener('click', async function () {
    GP.state = await window.gp.saveSettings({
      proxy: proxyInput.value.trim(),
      apiBase: apiInput.value.trim() || 'https://api.github.com',
      htmlBase: htmlInput.value.trim() || 'https://github.com',
    });
    GP.setStatus('网络设置已保存');
    GP.afterStateChange();
  });

  document.getElementById('btnRefresh2').addEventListener('click', function () {
    GP.refreshAll();
  });
})();
