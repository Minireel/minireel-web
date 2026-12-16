// SPDX-License-Identifier: GPL-3.0-only
// Adapted from Amor5207/lvguo-core 3.3.5 web-ui/shared/core.js (LV.Danmaku).
// MiniReel owns read-only loading and component lifetime. Hover actions omitted.
  var EMOJI = {"微笑": 1, "偷笑": 2, "笑": 3, "什么": 4, "害羞": 5, "爱慕": 6, "飞吻": 7, "奸笑": 8, "尬笑": 9, "思考": 10, "撇嘴": 11, "做鬼脸": 12, "酷": 13, "翻白眼": 14, "惊呆": 15, "震惊": 16, "送心": 17, "委屈": 18, "快哭了": 19, "笑哭": 20, "哭": 21, "大笑": 22, "舔屏": 23, "怒": 24, "捂脸": 25, "吐": 26, "恐惧": 27, "抓狂": 28, "敬礼": 29, "石化": 30, "OK": 31, "赞": 32, "爱心": 33, "伤心": 34, "KISS": 35, "懂了": 36, "探究": 37, "重拳出击": 38, "吃瓜": 39, "盯": 40, "你细品": 41, "赶稿中": 42, "注意": 43, "饱了": 44, "码住": 45, "学会了": 46, "顶帖": 47, "求爆更": 48, "求关注": 49, "爽": 50, "鼓掌": 51, "没看够": 52, "送花": 53};
export function Danmaku(layer) {
    var items = [], next = 0, lanes = [], live = [], pool = [], playing = false, lastEmitMs = 0;
    var rafId = 0, lastTs = 0, W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cfg = { on: true, op: 0.85, speed: 1, size: 1, area: 1, density: 'normal', dedup: true };
    var recentDedup = new Map();
    var DM_DENSITY = {
      sparse: { maxLive: 16, minIntervalMs: 180, gapPx: 68, allowStack: false },
      normal: { maxLive: 48, minIntervalMs: 0, gapPx: 36, allowStack: false },
      dense: { maxLive: 90, minIntervalMs: 0, gapPx: 20, allowStack: false },
      unlimited: { maxLive: 220, minIntervalMs: 0, gapPx: 10, allowStack: true }
    };

    // 复用单层 Canvas、文本宽度 LRU 缓存与离屏位图缓存（上限 240 条）
    layer.innerHTML = '';
    var canvas = document.createElement('canvas');
    canvas.className = 'dm-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    layer.appendChild(canvas);
    var ctx = canvas.getContext('2d', { alpha: true });

    var scratchCanvas = document.createElement('canvas');
    var mctx = scratchCanvas.getContext('2d');
    var textWCache = new Map();
    var bmpCache = new Map();
    var emojiImgs = Object.create(null);
    var prevMaxY = 0;

    function syncSize() {
      W = layer.clientWidth || 0;
      H = layer.clientHeight || 0;
      dpr = Math.min(window.devicePixelRatio || 1, W > 1440 ? 1.25 : 1.5);
      if (W > 0 && H > 0) {
        var pw = Math.max(1, Math.round(W * dpr));
        var ph = Math.max(1, Math.round(H * dpr));
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        prevMaxY = H;
        if (live.length && cfg.on) renderFrame(0);
      }
    }
    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(layer);
    function measureStr(str, font) {
      var key = font + '|' + str;
      var hit = textWCache.get(key);
      if (hit !== undefined) {
        textWCache.delete(key);
        textWCache.set(key, hit);
        return hit;
      }
      if (!mctx) return str.length * 14;
      mctx.font = font;
      var w = mctx.measureText(str).width;
      if (textWCache.size >= 500) textWCache.delete(textWCache.keys().next().value);
      textWCache.set(key, w);
      return w;
    }

    function parseSegments(text) {
      var segs = [], re = /\[([^\[\]\r\n]{1,8})\]/g, last = 0, m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) segs.push({ t: 0, s: text.slice(last, m.index) });
        var name = m[1], n = EMOJI[name];
        if (typeof n === "number") segs.push({ t: 1, name: name, src: '/lvguo-emoji/e' + n + '.webp' });
        else segs.push({ t: 0, s: m[0] });
        last = m.index + m[0].length;
      }
      if (last < text.length) segs.push({ t: 0, s: text.slice(last) });
      return segs;
    }

    function getEmojiImg(name, src) {
      var rec = emojiImgs[name];
      if (!rec) {
        var img = new Image();
        rec = { img: img, ready: false };
        emojiImgs[name] = rec;
        img.onload = function () {
          rec.ready = true;
          bmpCache.clear();
          for (var i = 0; i < live.length; i++) live[i].dirty = true;
        };
        img.src = src;
      }
      return rec;
    }

    function buildBitmap(it, fontPx) {
      var cacheKey = fontPx + '|' + (it.color || '#FFFFFF') + '|' + (it.isMine ? 1 : 0) + '|' + (it.liked ? 1 : 0) + '|' + it.text;
      var hit = bmpCache.get(cacheKey);
      if (hit) {
        bmpCache.delete(cacheKey);
        bmpCache.set(cacheKey, hit);
        return hit;
      }

      var font = '700 ' + fontPx + 'px system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
      var segs = parseSegments(it.text || '');
      var emoSize = Math.round(fontPx * 1.18), emoPad = 2, padX = 6, padY = 4;
      var contentW = 0;
      for (var i = 0; i < segs.length; i++) {
        if (segs[i].t === 0) {
          segs[i].w = measureStr(segs[i].s, font);
          contentW += segs[i].w;
        } else {
          segs[i].imgRec = getEmojiImg(segs[i].name, segs[i].src);
          segs[i].w = emoSize + emoPad * 2;
          contentW += segs[i].w;
        }
      }
      var likedBadgeW = it.liked ? Math.round(fontPx * 0.95) : 0;
      var logW = Math.max(20, Math.ceil(contentW + likedBadgeW + padX * 2));
      var logH = Math.ceil(fontPx * 1.45 + padY * 2);

      var off = document.createElement('canvas');
      off.width = Math.max(1, Math.ceil(logW * dpr));
      off.height = Math.max(1, Math.ceil(logH * dpr));
      var oc = off.getContext('2d');
      oc.setTransform(dpr, 0, 0, dpr, 0, 0);
      oc.font = font;
      oc.textBaseline = 'middle';
      oc.lineJoin = 'round';
      oc.miterLimit = 2;
      oc.lineWidth = Math.max(2.6, fontPx * 0.14);
      oc.strokeStyle = 'rgba(0,0,0,0.85)';
      oc.fillStyle = (it.color && it.color !== '#FFFFFF') ? it.color : '#FFFFFF';

      var cx = padX, cy = logH / 2;
      for (var j = 0; j < segs.length; j++) {
        var sg = segs[j];
        if (sg.t === 0) {
          oc.strokeText(sg.s, cx, cy);
          oc.fillText(sg.s, cx, cy);
          cx += sg.w;
        } else {
          if (sg.imgRec && sg.imgRec.ready) {
            oc.drawImage(sg.imgRec.img, cx + emoPad, cy - emoSize / 2, emoSize, emoSize);
          }
          cx += sg.w;
        }
      }

      if (it.liked) {
        oc.save();
        oc.font = '700 ' + Math.round(fontPx * 0.72) + 'px system-ui,-apple-system,"PingFang SC",sans-serif';
        oc.fillStyle = '#ff5a6e';
        oc.strokeStyle = 'rgba(0,0,0,0.8)';
        oc.lineWidth = 2;
        oc.strokeText('♥', cx + 4, cy);
        oc.fillText('♥', cx + 4, cy);
        oc.restore();
      }

      if (it.isMine) {
        oc.strokeStyle = 'rgba(124,242,156,0.9)';
        oc.lineWidth = 2;
        oc.beginPath();
        oc.moveTo(padX, cy + fontPx * 0.56);
        oc.lineTo(padX + contentW, cy + fontPx * 0.56);
        oc.stroke();
      }

      var bmp = { off: off, logW: logW, logH: logH };
      if (bmpCache.size >= 240) bmpCache.delete(bmpCache.keys().next().value);
      bmpCache.set(cacheKey, bmp);
      return bmp;
    }
    function stopLoop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      lastTs = 0;
    }

    function renderFrame(dt) {
      if (!ctx || W <= 0 || H <= 0) return;
      var clearH = prevMaxY > 0 ? Math.min(H, Math.ceil(prevMaxY + 12)) : H;
      ctx.clearRect(0, 0, W, clearH);
      var curMaxY = 0;
      for (var i = live.length - 1; i >= 0; i--) {
        var r = live[i];
        if (!r.hovered && dt > 0) r.x -= r.spd * dt;
        if (r.x + r.w < 0) {
          if (lanes[r.lane] === r) lanes[r.lane] = null;
          r.it = null;
          r.bmp = null;
          pool.push(r);
          live.splice(i, 1);
          continue;
        }
        if (r.dirty) {
          r.bmp = buildBitmap(r.it, Math.round(20 * cfg.size));
          r.w = r.bmp.logW;
          r.h = r.bmp.logH;
          r.dirty = false;
        }
        if (r.y + r.h > curMaxY) curMaxY = r.y + r.h;
        if (r.bmp) ctx.drawImage(r.bmp.off, r.x | 0, r.y | 0, r.bmp.logW, r.bmp.logH);
      }
      prevMaxY = curMaxY;
    }

    function loop(ts) {
      if (!playing || !cfg.on || document.hidden || !live.length) {
        rafId = 0; lastTs = 0; return;
      }
      var dt = lastTs ? Math.min(64, Math.max(0, ts - lastTs)) : 0;
      lastTs = ts;
      renderFrame(dt);
      if (live.length && playing && cfg.on && !document.hidden) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = 0; lastTs = 0;
      }
    }

    function ensureLoop() {
      if (!rafId && playing && cfg.on && !document.hidden && live.length > 0) {
        lastTs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    const visibility = () => {
      if (document.hidden) stopLoop();
      else { ensureLoop(); if (!playing && cfg.on && live.length) renderFrame(0); }
    };
    document.addEventListener('visibilitychange', visibility);
    this.destroy = () => {
      clearLive();
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      canvas.remove();
    };
    this.config = (c) => {
      var prevSize = cfg.size;
      Object.assign(cfg, c);
      if (!DM_DENSITY[cfg.density]) cfg.density = 'normal';
      layer.style.opacity = cfg.on ? cfg.op : 0;
      layer.style.visibility = cfg.on ? 'visible' : 'hidden';
      if (cfg.size !== prevSize) {
        for (var i = 0; i < live.length; i++) live[i].dirty = true;
      }
      if (!cfg.on) clearLive();
      else { ensureLoop(); if (!playing) renderFrame(0); }
    };

    function clearLive() {
      stopLoop();
      recentDedup.clear();
      for (var i = 0; i < live.length; i++) {
        live[i].it = null; live[i].bmp = null; pool.push(live[i]);
      }
      live.length = 0;
      lanes.length = 0;
      if (ctx && W > 0 && H > 0) ctx.clearRect(0, 0, W, H);
      prevMaxY = 0;
    }

    function normalizeItem(x, i, total, d) {
      var hasOffset = typeof x.offsetMs === 'number' && x.offsetMs >= 0;
      return {
        id: x.id ? String(x.id) : '',
        t: hasOffset ? x.offsetMs / 1000 : (i + 0.5) * d / Math.max(1, total) * 0.96,
        offsetMs: hasOffset ? x.offsetMs : Math.round(((i + 0.5) * d / Math.max(1, total) * 0.96) * 1000),
        text: x.text || '',
        likes: Math.max(0, Number(x.likes) || 0),
        liked: !!x.liked,
        isMine: !!x.isMine,
        color: x.color || '#FFFFFF',
        avatar: x.avatar || '',
        native: hasOffset || !!x.id
      };
    }

    this.load = function (list, duration) {
      items = []; next = 0; clearLive();
      list = (list || []).filter((x) => x.text && x.text.length <= 100);
      var d = Math.max(30, duration || 120);
      items = list.map((x, i) => normalizeItem(x, i, list.length, d)).sort((a, b) => a.t - b.t);
    };
    this.seek = function (t, forceClear) {
      var prev = next > 0 && items[next - 1] ? items[next - 1].t : 0;
      next = items.findIndex((x) => x.t >= t);
      if (next < 0) next = items.length;
      if (forceClear || Math.abs(t - prev) > 2.5) clearLive();
    };
    this.setPlaying = function (p) {
      playing = !!p;
      if (playing) ensureLoop();
      else { stopLoop(); if (live.length && cfg.on) renderFrame(0); }
    };
    this.tick = function (t) {
      if (!cfg.on || !playing) return;
      while (next < items.length && items[next].t <= t) {
        if (t - items[next].t < 10) emit(items[next]);
        next++;
      }
    };

    function laneCanFit(tail, spd, gapPx) {
      if (!tail || !tail.it) return true;
      if (tail.hovered && tail.x + tail.w > 0) return false;
      var right = tail.x + tail.w;
      if (right + gapPx > W) return false;
      if (spd > tail.spd) {
        var tCatch = (W - right - gapPx) / Math.max(0.001, spd - tail.spd);
        var tExit = right / Math.max(0.001, tail.spd);
        if (tCatch < tExit) return false;
      }
      return true;
    }

    function emit(it, force) {
      if (W <= 0 || H <= 0) syncSize();
      if (W <= 0 || H <= 0) return;
      var preset = DM_DENSITY[cfg.density] || DM_DENSITY.normal;
      var now = performance.now();
      if (!force && !it.isMine && cfg.dedup) {
        var norm = String(it.text || '').trim().toLowerCase().replace(/\s+/g, '');
        if (norm) {
          var lastSeen = recentDedup.get(norm);
          if (lastSeen && now - lastSeen < 12000) return;
          for (var li = 0; li < live.length; li++) {
            var ltxt = live[li].it && String(live[li].it.text || '').trim().toLowerCase().replace(/\s+/g, '');
            if (ltxt === norm) return;
          }
          if (recentDedup.size >= 300) {
            recentDedup.forEach(function (ts, k) { if (now - ts >= 12000) recentDedup.delete(k); });
            if (recentDedup.size >= 300) recentDedup.clear();
          }
          recentDedup.set(norm, now);
        }
      }
      if (!force && live.length >= preset.maxLive) return;
      if (!force && preset.minIntervalMs > 0 && lastEmitMs > 0 && now - lastEmitMs < preset.minIntervalMs) return;

      var fontPx = Math.round(20 * cfg.size);
      var bmp = buildBitmap(it, fontPx);
      var w = bmp.logW, h = bmp.logH;
      var lh = Math.max(h + 2, Math.round(34 * cfg.size));
      var n = Math.max(1, Math.floor((H * (cfg.area || 1)) / lh));
      if (lanes.length > n) lanes.length = n;

      var dist = W + w;
      var dur = 8200 / Math.max(0.4, cfg.speed);
      var spd = dist / dur;

      // 自顶向下顺序扫描轨道，匹配 B 站齐头并进的排布节奏
      var chosen = -1;
      for (var idx = 0; idx < n; idx++) {
        if (laneCanFit(lanes[idx], spd, preset.gapPx)) {
          chosen = idx;
          break;
        }
      }
      if (chosen < 0) {
        if (!force && !preset.allowStack) return;
        var minRight = Infinity;
        for (var k = 0; k < n; k++) {
          var tail = lanes[k];
          var r = tail && tail.it ? (tail.x + tail.w) : -Infinity;
          if (r < minRight) { minRight = r; chosen = k; }
        }
        if (chosen < 0) chosen = 0;
      }

      lastEmitMs = now;
      var rec = pool.pop() || {};
      rec.it = it;
      rec.bmp = bmp;
      rec.x = W;
      rec.y = chosen * lh + 6;
      rec.w = w;
      rec.h = h;
      rec.spd = spd;
      rec.lane = chosen;
      rec.hovered = false;
      rec.dirty = false;
      lanes[chosen] = rec;
      live.push(rec);
      ensureLoop();
      if (!playing && force) renderFrame(0);
    }

}
