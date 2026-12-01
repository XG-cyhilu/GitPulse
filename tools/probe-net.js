'use strict';

const { app, session, net } = require('electron');

app.whenReady().then(async () => {
  console.log('session.fetch type:', typeof session.defaultSession.fetch);

  try {
    const res = await net.fetch('https://github.com/users/microsoft/contributions', {
      headers: { 'User-Agent': 'Mozilla/5.0 GitPulse' },
    });
    console.log('net.fetch default session:', res.status, (await res.text()).length);
  } catch (err) {
    console.log('net.fetch default ERR:', err.message);
  }

  const direct = session.fromPartition('gp-direct');
  await direct.setProxy({ proxyRules: 'direct' });
  try {
    if (typeof direct.fetch === 'function') {
      const res2 = await direct.fetch('https://github.com/users/microsoft/contributions', {
        headers: { 'User-Agent': 'Mozilla/5.0 GitPulse' },
      });
      console.log('session.fetch direct:', res2.status, (await res2.text()).length);
    } else {
      console.log('no session.fetch api');
    }
  } catch (err) {
    console.log('direct ERR:', err.message);
  }

  app.quit();
});
