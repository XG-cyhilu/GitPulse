'use strict';

(function () {
  function normalize(points) {
    return (points || []).filter(function (point) {
      return point && typeof point.value === 'number' && isFinite(point.value);
    });
  }

  function pathFor(points, width, height, padding) {
    const pad = padding || 3;
    const values = points.map(function (point) { return point.value; });
    let min = Math.min.apply(null, values);
    let max = Math.max.apply(null, values);
    if (max === min) {
      max = min + 1;
      min = min - 1;
    }
    const innerW = width - pad * 2;
    const innerH = height - pad * 2;
    const stepX = points.length > 1 ? innerW / (points.length - 1) : 0;
    const coords = points.map(function (point, index) {
      const x = pad + stepX * index;
      const y = pad + innerH - ((point.value - min) / (max - min)) * innerH;
      return { x: x, y: y };
    });
    const line = coords
      .map(function (point, index) {
        return (index === 0 ? 'M' : 'L') + point.x.toFixed(2) + ' ' + point.y.toFixed(2);
      })
      .join(' ');
    return { line: line, coords: coords, min: min, max: max, pad: pad, innerH: innerH };
  }

  function sparkline(points, width, height) {
    const list = normalize(points);
    const w = width || 96;
    const h = height || 28;
    if (list.length < 2) {
      return '<svg width="' + w + '" height="' + h + '"><line x1="0" y1="' + (h / 2) +
        '" x2="' + w + '" y2="' + (h / 2) + '" stroke="#d8d8d8" stroke-width="1.5"/></svg>';
    }
    const geo = pathFor(list, w, h, 3);
    const last = geo.coords[geo.coords.length - 1];
    const first = geo.coords[0];
    const area = geo.line +
      ' L' + last.x.toFixed(2) + ' ' + h + ' L' + first.x.toFixed(2) + ' ' + h + ' Z';
    return (
      '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<defs><linearGradient id="sg' + Math.random().toString(36).slice(2, 7) + '"></linearGradient></defs>' +
      '<path d="' + area + '" fill="rgba(15,108,189,0.12)" stroke="none"/>' +
      '<path d="' + geo.line + '" fill="none" stroke="#0f6cbd" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="' + last.x.toFixed(2) + '" cy="' + last.y.toFixed(2) + '" r="2.6" fill="#0f6cbd"/>' +
      '</svg>'
    );
  }

  function areaChart(points, options) {
    const opts = options || {};
    const width = opts.width || 900;
    const height = opts.height || 260;
    const list = normalize(points);
    if (!list.length) {
      return '<div class="empty"><div class="empty__title">还没有历史数据</div>添加仓库后会自动开始记录每天的快照</div>';
    }
    const padL = 52;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const values = list.map(function (point) { return point.value; });
    let min = Math.min.apply(null, values);
    let max = Math.max.apply(null, values);
    if (max === min) {
      max = min + Math.max(2, Math.round(min * 0.02));
      min = Math.max(0, min - Math.max(2, Math.round(min * 0.02)));
    }
    const span = max - min;
    max = max + span * 0.12;
    min = Math.max(0, min - span * 0.08);
    const stepX = list.length > 1 ? chartW / (list.length - 1) : 0;
    const toY = function (value) {
      return padT + chartH - ((value - min) / (max - min)) * chartH;
    };
    const coords = list.map(function (point, index) {
      return { x: padL + stepX * index, y: toY(point.value) };
    });
    let renderCoords = coords;
    let dashed = false;
    if (renderCoords.length === 1) {
      renderCoords = [
        { x: padL, y: coords[0].y },
        { x: width - padR, y: coords[0].y },
      ];
      dashed = true;
    }
    const line = renderCoords
      .map(function (point, index) {
        return (index === 0 ? 'M' : 'L') + point.x.toFixed(1) + ' ' + point.y.toFixed(1);
      })
      .join(' ');
    const areaPath =
      line + ' L' + renderCoords[renderCoords.length - 1].x.toFixed(1) + ' ' + (padT + chartH) +
      ' L' + renderCoords[0].x.toFixed(1) + ' ' + (padT + chartH) + ' Z';

    const ticks = 4;
    let grid = '';
    for (let index = 0; index <= ticks; index += 1) {
      const value = min + ((max - min) * index) / ticks;
      const y = toY(value).toFixed(1);
      grid +=
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (width - padR) + '" y2="' + y +
        '" stroke="#eeeeee" stroke-width="1"/>' +
        '<text x="' + (padL - 10) + '" y="' + (Number(y) + 4) +
        '" text-anchor="end" font-size="11" fill="#8a8a8a">' + opts.formatValue(value) + '</text>';
    }

    const labels = [];
    const labelCount = Math.min(6, list.length);
    for (let index = 0; index < labelCount; index += 1) {
      const pointIndex = Math.round((list.length - 1) * (index / Math.max(1, labelCount - 1)));
      const point = coords[pointIndex];
      labels.push(
        '<text x="' + point.x.toFixed(1) + '" y="' + (height - 8) +
        '" text-anchor="middle" font-size="11" fill="#8a8a8a">' + list[pointIndex].label + '</text>'
      );
    }

    const dots = renderCoords
      .map(function (point, index) {
        if (index !== renderCoords.length - 1 && index !== 0) return '';
        return '<circle cx="' + point.x.toFixed(1) + '" cy="' + point.y.toFixed(1) +
          '" r="3" fill="#ffffff" stroke="#0f6cbd" stroke-width="2"/>';
      })
      .join('');

    const lastValue = '<text x="' + (width - padR) + '" y="' + (padT + 14) +
      '" text-anchor="end" font-size="12" fill="#1b1b1f" font-weight="600">' +
      opts.formatValue(list[list.length - 1].value) + '</text>';

    return (
      '<svg viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="none" width="100%" height="100%">' +
      '<defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#0f6cbd" stop-opacity="0.22"/>' +
      '<stop offset="100%" stop-color="#0f6cbd" stop-opacity="0.02"/>' +
      '</linearGradient></defs>' +
      grid +
      (dashed ? '' : '<path d="' + areaPath + '" fill="url(#areaFill)" stroke="none"/>') +
      '<path d="' + line + '" fill="none" stroke="#0f6cbd" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"' +
      (dashed ? ' stroke-dasharray="6 6"' : '') + '/>' +
      dots + labels + lastValue +
      '</svg>'
    );
  }

  window.Charts = { sparkline: sparkline, areaChart: areaChart };
})();
