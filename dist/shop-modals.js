import {
  HERBARIUM_SAMPLES,
  PLACES_22,
  CITY_MEMORIES,
  LAB_SLUG_ALIAS,
  esc,
  clamp,
  archive,
  imgSrc,
  ensureSfx,
  getSolarTerm,
  WEATHER_MODES,
  resolveEffectiveWeather,
  getChineseShichen,
  getSavedWeatherMode,
  saveWeatherMode,
  updateSolarTermHUD,
  playCityAmbiencePreview,
  getDailyNote,
  saveDailyNote,
  playChimeSound,
  playWoodTapSound,
  playWaterSplashSound,
  createRealmSoundscape,
  getSealsMap,
  togglePoemSeal,
  getAnnotationsMap,
  addPoemAnnotation,
  getRiverWishes,
  addRiverWish,
  deleteRiverWish,
  replaceRiverWishes,
  getCustomPhotos,
  addCustomPhotos,
  deleteCustomPhoto,
  getAllPoems,
  getCustomPoems,
  addCustomPoem,
  deleteCustomPoem,
  hydrateLiveFeed,
  buildLiveFeedPayload
} from './shop-data.js';
import {
  getCloudEndpoint,
  setCloudEndpoint,
  getGitHubPublishConfig,
  saveGitHubPublishConfig,
  submitWishToCloud,
  testCloudEndpoint,
  buildSharedLanternUrl,
  publishFeedToGitHub,
  exportFeedSnapshot,
  parseImportedFeedJson
} from './cloud-sync.js';
import { getExhibitById } from './room-act.js';

export function createShopModals(ctx) {
  const {
    state,
    onUpdateBookMoyan,
    onTriggerSealStamp,
    onTriggerSingularityPulse,
    onSetSingularityDoppler,
    onSpawnWishLantern,
    onFocusExhibit,
    onSelectCity,
    onSelectAtlasRegion,
    onCustomPhotosChanged,
    onWeatherChanged
  } = ctx;

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function showToast(msg, ms = 2600) {
    const el = document.getElementById('cinema-toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  /* ---------- Accessible Modal Focus Trap ---------- */
  const focusStack = [];
  function openModalFocus(modalEl) {
    focusStack.push(document.activeElement);
    const first = modalEl?.querySelector('button:not([hidden]):not([disabled]), input:not([disabled]), select:not([disabled]), a[href]');
    if (first) setTimeout(() => first.focus(), 20);
  }
  function closeModalFocus() {
    const prev = focusStack.pop();
    if (prev && typeof prev.focus === 'function') prev.focus();
  }

  /* ---------- Fullscreen Darkroom Contact-Sheet Photography Viewer ---------- */
  function getAllWorks() {
    const baseWorks = archive().works || [];
    const customPhotos = getCustomPhotos();
    if (!customPhotos.length) return baseWorks;
    const customWork = {
      id: 'MY',
      slug: 'user-uploads',
      title: '自摄暗房',
      en: 'PERSONAL DARKROOM',
      year: `${customPhotos.length} 张底片`,
      medium: '本地冲洗底片 · 实时投影至 3D 灯箱',
      cover: customPhotos[0].thumbUrl || customPhotos[0].mainUrl,
      intro: '你亲手放入暗房显影盘的底片，同时投影到书桌左侧的复古胶片灯箱上（本地浏览器持久保存）。',
      _customPhotos: customPhotos
    };
    return [customWork, ...baseWorks];
  }

  async function handleDarkroomUploadFiles(fileList, autoOpenDarkroom = false) {
    const res = await addCustomPhotos(fileList);
    if (!res.added) {
      showToast('未检测到可用的图片文件');
      return;
    }
    playChimeSound();
    state.selectedWorkSlug = 'user-uploads';
    onCustomPhotosChanged?.(res.photos);
    showToast(`已冲洗 ${res.added} 张照片并投影至 3D 灯箱 ✨`);
    if (autoOpenDarkroom) {
      openDarkroomViewer('user-uploads', 0);
    } else if (!document.getElementById('darkroom-modal')?.hidden) {
      state.darkroomWorkSlug = 'user-uploads';
      state.darkroomPhotoIdx = 0;
      renderDarkroomViewer();
    }
    renderExhibitDeck(true);
  }

  function getWorkPhotos(work) {
    if (work?._customPhotos) {
      return work._customPhotos.map((p, idx) => ({
        key: p.id,
        id: p.id,
        isCustom: true,
        src: p.mainUrl,
        thumb: p.thumbUrl || p.mainUrl,
        cap: p.cap || p.title || `自摄底片 · No.${idx + 1}`,
        alt: p.title || p.cap || '自摄暗房底片',
        credit: p.date ? `冲洗于 ${p.date}` : '本地显影底片'
      }));
    }
    const keys = work?.photos || [];
    return keys.map((k, idx) => {
      const meta = archive().images[k] || {};
      const capText = Array.isArray(work.captions)
        ? work.captions[idx]
        : (work.captions && work.captions[k]);
      return {
        key: k,
        src: imgSrc(k, 1600),
        thumb: imgSrc(k, 640),
        cap: capText || meta.alt || `${work.title} · No.${idx + 1}`,
        alt: meta.alt || '',
        credit: meta.credit || ''
      };
    });
  }

  function applyDarkroomTransform() {
    const imgWrap = document.getElementById('dr-img-wrap');
    if (!imgWrap) return;
    const maxPanX = Math.round(imgWrap.clientWidth * 0.42);
    const maxPanY = Math.round(imgWrap.clientHeight * 0.42);
    state.darkroomPanX = state.darkroomZoomed ? clamp(state.darkroomPanX, -maxPanX, maxPanX) : 0;
    state.darkroomPanY = state.darkroomZoomed ? clamp(state.darkroomPanY, -maxPanY, maxPanY) : 0;
    imgWrap.style.setProperty('--pan-x', `${Math.round(state.darkroomPanX)}px`);
    imgWrap.style.setProperty('--pan-y', `${Math.round(state.darkroomPanY)}px`);
    imgWrap.style.setProperty('--dr-scale', state.darkroomZoomed ? '1.8' : '1');
  }

  function renderDarkroomViewer() {
    const modal = document.getElementById('darkroom-modal');
    const tabsEl = document.getElementById('dr-tabs');
    const mainImg = document.getElementById('dr-main-img');
    const counterEl = document.getElementById('dr-counter');
    const capMain = document.getElementById('dr-caption-main');
    const capCredit = document.getElementById('dr-caption-credit');
    const stripEl = document.getElementById('dr-filmstrip');
    const introTitle = document.getElementById('dr-intro-title');
    const introMeta = document.getElementById('dr-intro-meta');
    const introText = document.getElementById('dr-intro-text');
    const imgWrap = document.getElementById('dr-img-wrap');
    const loadingEl = document.getElementById('dr-loading');
    const zoomBtn = document.getElementById('dr-zoom-btn');
    if (!modal || !tabsEl || !mainImg) return;

    const works = getAllWorks();
    const activeWork = works.find((w) => w.slug === state.darkroomWorkSlug) || works[0];
    if (!activeWork) return;
    state.darkroomWorkSlug = activeWork.slug;
    state.selectedWorkSlug = activeWork.slug;

    const photos = getWorkPhotos(activeWork);
    state.darkroomPhotoIdx = clamp(state.darkroomPhotoIdx, 0, Math.max(0, photos.length - 1));
    const cur = photos[state.darkroomPhotoIdx];

    tabsEl.innerHTML = works.map((w) => `
      <button type="button" class="dr-tab${w.slug === activeWork.slug ? ' is-active' : ''}" data-dr-work="${esc(w.slug)}" role="tab" aria-selected="${w.slug === activeWork.slug}">
        <span class="dr-tab-id">${esc(w.id)}</span>
        <span>${esc(w.title)}</span>
      </button>
    `).join('') + `
      <button type="button" class="dr-tab dr-upload-btn" id="dr-upload-trigger" title="上传个人照片到暗房与 3D 灯箱">+ 上传底片</button>
      <input type="file" id="dr-upload-input" accept="image/*" multiple hidden />
    `;

    tabsEl.querySelectorAll('[data-dr-work]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.darkroomWorkSlug = btn.dataset.drWork;
        state.darkroomPhotoIdx = 0;
        state.darkroomZoomed = false;
        state.darkroomPanX = 0;
        state.darkroomPanY = 0;
        playWoodTapSound();
        renderDarkroomViewer();
      });
    });
    const drUploadInput = tabsEl.querySelector('#dr-upload-input');
    tabsEl.querySelector('#dr-upload-trigger')?.addEventListener('click', () => drUploadInput?.click());
    drUploadInput?.addEventListener('change', (e) => {
      if (e.target.files?.length) handleDarkroomUploadFiles(e.target.files, false);
      e.target.value = '';
    });

    if (cur) {
      const token = ++state.darkroomLoadingToken;
      mainImg.alt = cur.alt || cur.cap;
      capMain.textContent = cur.cap;
      capCredit.innerHTML = cur.isCustom
        ? `${esc(cur.credit || '')} <button type="button" class="dr-delete-btn" id="dr-delete-custom-btn">删除此张</button>`
        : esc(cur.credit ? `摄影致谢：${cur.credit}` : `${activeWork.medium || ''}`);
      capCredit.querySelector('#dr-delete-custom-btn')?.addEventListener('click', () => {
        const nextPhotos = deleteCustomPhoto(cur.id);
        playWoodTapSound();
        onCustomPhotosChanged?.(nextPhotos);
        showToast('已从自摄暗房移出此张底片');
        if (!nextPhotos.length) {
          state.darkroomWorkSlug = 'still-water';
          state.selectedWorkSlug = 'still-water';
        }
        renderDarkroomViewer();
        renderExhibitDeck(true);
      });
      if (mainImg.dataset.loadedSrc === cur.src) {
        if (imgWrap) imgWrap.classList.remove('is-loading');
        if (loadingEl) loadingEl.hidden = true;
        if (mainImg.getAttribute('src') !== cur.src) mainImg.src = cur.src;
      } else {
        if (mainImg.getAttribute('src') !== cur.thumb) mainImg.src = cur.thumb;
        if (imgWrap) imgWrap.classList.add('is-loading');
        if (loadingEl) loadingEl.hidden = false;
        const hi = new Image();
        hi.onload = () => {
          if (token !== state.darkroomLoadingToken) return;
          mainImg.src = cur.src;
          mainImg.dataset.loadedSrc = cur.src;
          if (imgWrap) imgWrap.classList.remove('is-loading');
          if (loadingEl) loadingEl.hidden = true;
        };
        hi.onerror = () => {
          if (token !== state.darkroomLoadingToken) return;
          if (imgWrap) imgWrap.classList.remove('is-loading');
          if (loadingEl) loadingEl.hidden = true;
        };
        hi.src = cur.src;
      }
    }
    counterEl.textContent = `${String(state.darkroomPhotoIdx + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;

    if (imgWrap) imgWrap.classList.toggle('is-zoomed', state.darkroomZoomed);
    if (zoomBtn) zoomBtn.setAttribute('aria-pressed', String(state.darkroomZoomed));
    applyDarkroomTransform();

    const introStr = Array.isArray(activeWork.intro) ? activeWork.intro.join('\n') : (activeWork.intro || '');
    if (introMeta) introMeta.textContent = `${activeWork.id} · ${activeWork.en || ''} · ${activeWork.year || ''}`;
    if (introTitle) introTitle.textContent = activeWork.title;
    if (introText) introText.textContent = introStr;

    stripEl.innerHTML = photos.map((p, idx) => `
      <button type="button" class="dr-thumb-btn${idx === state.darkroomPhotoIdx ? ' is-active' : ''}" data-dr-idx="${idx}" title="${esc(p.cap)}">
        <img src="${esc(p.thumb)}" alt="${esc(p.cap)}" />
      </button>
    `).join('');
    stripEl.querySelectorAll('[data-dr-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.darkroomPhotoIdx = Number(btn.dataset.drIdx);
        state.darkroomZoomed = false;
        state.darkroomPanX = 0;
        state.darkroomPanY = 0;
        playWoodTapSound();
        renderDarkroomViewer();
      });
    });
  }

  function openDarkroomViewer(workSlug, photoIdx = 0) {
    const modal = document.getElementById('darkroom-modal');
    if (!modal) return;
    playChimeSound();
    state.darkroomWorkSlug = workSlug || state.selectedWorkSlug || 'still-water';
    state.darkroomPhotoIdx = photoIdx;
    state.darkroomZoomed = false;
    state.darkroomPanX = 0;
    state.darkroomPanY = 0;
    state.darkroomIntroOpen = false;
    const drawer = document.getElementById('dr-intro-drawer');
    const introBtn = document.getElementById('dr-intro-toggle');
    if (drawer) drawer.hidden = true;
    if (introBtn) introBtn.setAttribute('aria-expanded', 'false');
    renderDarkroomViewer();
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    openModalFocus(modal);
  }

  function closeDarkroomViewer() {
    const modal = document.getElementById('darkroom-modal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    state.darkroomZoomed = false;
    state.darkroomPanX = 0;
    state.darkroomPanY = 0;
    closeModalFocus();
  }

  function stepDarkroomPhoto(delta) {
    const works = getAllWorks();
    const activeWork = works.find((w) => w.slug === state.darkroomWorkSlug) || works[0];
    const photos = getWorkPhotos(activeWork);
    if (!photos.length) return;
    const n = photos.length;
    state.darkroomPhotoIdx = (state.darkroomPhotoIdx + delta + n) % n;
    state.darkroomZoomed = false;
    state.darkroomPanX = 0;
    state.darkroomPanY = 0;
    playWoodTapSound();
    renderDarkroomViewer();
  }

  /* ---------- Dossier Reading Overlay (Poetry / Labs / About) ---------- */
  function openDossier(kicker, titleText, html, actionOpts = null) {
    const modal = document.getElementById('dossier-modal');
    const kickerEl = document.getElementById('dossier-kicker');
    const titleEl = document.getElementById('dossier-title');
    const bodyEl = document.getElementById('dossier-body');
    const flyBtn = document.getElementById('dossier-fly-btn');
    if (!modal || !bodyEl) return;

    kickerEl.textContent = kicker;
    titleEl.textContent = titleText;
    bodyEl.innerHTML = html;

    if (actionOpts) {
      flyBtn.hidden = false;
      flyBtn.textContent = actionOpts.label;
      flyBtn.onclick = () => {
        closeDossier();
        if (actionOpts.exhibitId) onFocusExhibit?.(actionOpts.exhibitId);
        if (actionOpts.cityName) onSelectCity?.(actionOpts.cityName);
      };
    } else {
      flyBtn.hidden = true;
      flyBtn.onclick = null;
    }

    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    openModalFocus(modal);
  }

  function closeDossier() {
    const modal = document.getElementById('dossier-modal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    closeModalFocus();
  }

  function openPoemDossier(slug) {
    const notes = getAllPoems();
    const p = notes.find((x) => x.slug === slug) || notes[0];
    if (!p) return;
    state.selectedPoemSlug = p.slug;
    onUpdateBookMoyan?.();
    const annos = getAnnotationsMap()[p.slug] || {};
    const linesHtml = p.body
      .flatMap((stanza) => stanza.split('\n'))
      .map((line, idx) => {
        const note = annos[idx];
        return `<button type="button" class="poem-stanza-line" data-line-idx="${idx}" title="点击添加或修改朱砂批注"><span>${esc(line)}</span>${note ? `<span class="poem-note-badge">${esc(note)}</span>` : ''}</button>`;
      })
      .join('');

    const html = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <span style="color:var(--gold-brass);font-family:var(--font-mono);font-size:12px;">${esc(p.id)} · ${esc(p.date || '')}${p.place ? ` · ${esc(p.place)}` : ''} · 点击任意诗行可写朱砂眉批</span>
        <select id="dossier-poem-picker" aria-label="选择诗作" style="background:rgba(255,255,255,0.06);border:1px solid var(--border-gold);border-radius:8px;padding:4px 8px;color:var(--ink-ivory);">
          ${notes.map((n) => `<option value="${esc(n.slug)}"${n.slug === p.slug ? ' selected' : ''} style="background:#0b121d;color:#f3e6cf;">${esc(n.id)} · ${esc(n.title)}</option>`).join('')}
        </select>
      </div>
      <div class="poem-sheet-xuan">
        ${linesHtml}
      </div>
    `;

    const actionOpts = p.place ? { label: `前往沙盘 · ${p.place} ↗`, exhibitId: 'atlas', cityName: p.place } : null;
    openDossier('《墨盐》全本互动诗卷', p.title, html, actionOpts);

    document.getElementById('dossier-poem-picker')?.addEventListener('change', (e) => {
      openPoemDossier(e.target.value);
      renderExhibitDeck(true);
    });
    document.querySelectorAll('#dossier-body [data-line-idx]').forEach((lineEl) => {
      lineEl.addEventListener('click', () => {
        const idx = Number(lineEl.dataset.lineIdx);
        document.querySelectorAll('#dossier-body .poem-anno-editor').forEach((ed) => ed.remove());
        const ed = document.createElement('form');
        ed.className = 'poem-anno-editor';
        ed.innerHTML = `
          <input type="text" maxlength="64" placeholder="写下一句朱砂眉批…" value="${esc(annos[idx] || '')}" aria-label="朱砂批注内容" />
          <button type="submit" class="hud-btn hud-btn-primary">保存批注</button>
          ${annos[idx] ? '<button type="button" class="hud-btn" data-clear-anno>清除</button>' : ''}
          <button type="button" class="hud-btn" data-cancel-anno>取消</button>
        `;
        lineEl.after(ed);
        const inp = ed.querySelector('input');
        inp?.focus();
        inp?.select();
        ed.addEventListener('submit', (ev) => {
          ev.preventDefault();
          addPoemAnnotation(p.slug, idx, (inp?.value || '').trim());
          playWoodTapSound();
          showToast('朱砂眉批已保存 ✨');
          openPoemDossier(p.slug);
        });
        ed.querySelector('[data-clear-anno]')?.addEventListener('click', () => {
          addPoemAnnotation(p.slug, idx, '');
          playWoodTapSound();
          openPoemDossier(p.slug);
        });
        ed.querySelector('[data-cancel-anno]')?.addEventListener('click', () => {
          ed.remove();
          lineEl.focus();
        });
        inp?.addEventListener('keydown', (ke) => {
          if (ke.key === 'Escape') {
            ke.stopPropagation();
            ed.remove();
            lineEl.focus();
          }
        });
      });
    });
  }

  function getLabSchematicSvg(slug) {
    if (slug === 'rongrong') {
      return `<svg class="lab-schematic-svg" viewBox="0 0 420 110" aria-label="L-004 共鸣回路示意图"><rect x="8" y="8" width="404" height="94" rx="6" fill="none" stroke="currentColor" stroke-opacity="0.25"/><path d="M26 55 C85 18, 130 92, 190 55 C240 22, 295 88, 394 55" fill="none" stroke="#5fe2cc" stroke-width="2"/><circle cx="210" cy="55" r="22" fill="none" stroke="currentColor" stroke-dasharray="4 4"/><circle cx="210" cy="55" r="7" fill="currentColor"/><text x="20" y="26" fill="currentColor" font-size="10" opacity="0.8">FIG.01 · DIALOGUE &amp; MEMORY KERNEL</text></svg>`;
    }
    if (slug === 'machine-herbarium') {
      return `<svg class="lab-schematic-svg" viewBox="0 0 420 110" aria-label="L-002 机器植物志感知矩阵"><rect x="8" y="8" width="404" height="94" rx="6" fill="none" stroke="currentColor" stroke-opacity="0.25"/><g stroke="#5fe2cc" fill="none" stroke-width="1.5"><rect x="44" y="28" width="60" height="62" rx="4"/><rect x="134" y="28" width="60" height="62" rx="4"/><rect x="224" y="28" width="60" height="62" rx="4"/><rect x="314" y="28" width="60" height="62" rx="4"/><path d="M74 78 V40 M60 54 L74 44 L88 54 M164 78 V40 M148 56 Q164 38 180 56 M254 78 V40 M344 78 V40"/></g><text x="20" y="22" fill="currentColor" font-size="10" opacity="0.8">FIG.02 · 4-CHANNEL CYANOTYPE SENSOR ARRAY</text></svg>`;
    }
    return `<svg class="lab-schematic-svg" viewBox="0 0 420 110" aria-label="L-003 地形声场等高线"><rect x="8" y="8" width="404" height="94" rx="6" fill="none" stroke="currentColor" stroke-opacity="0.25"/><g fill="none" stroke="currentColor" stroke-opacity="0.65"><ellipse cx="210" cy="58" rx="140" ry="30"/><ellipse cx="210" cy="58" rx="95" ry="20" stroke="#5fe2cc"/><ellipse cx="210" cy="58" rx="46" ry="10"/></g><circle cx="210" cy="58" r="4" fill="#d44d38"/><text x="20" y="24" fill="currentColor" font-size="10" opacity="0.8">FIG.03 · TOPOGRAPHIC ACOUSTIC CONTOUR</text></svg>`;
  }

  function openLabDossier(slug) {
    const mapped = LAB_SLUG_ALIAS[slug] || slug;
    const lab = (archive().labs || []).find((l) => l.slug === mapped) || archive().labs[0];
    if (!lab) return;
    playChimeSound();
    const sampleCards = HERBARIUM_SAMPLES.map((s) => `
      <div style="padding:12px;border-radius:10px;border:1px solid rgba(95,226,204,0.28);background:rgba(95,226,204,0.05);">
        <div style="color:var(--jade-glow);font-family:var(--font-mono);font-size:11px;">${esc(s.latin)}</div>
        <strong style="font-size:15px;">${esc(s.tag)}</strong> · <span style="font-size:12px;color:var(--ink-muted);">${esc(s.place)}</span>
        <p style="margin:6px 0;font-size:13px;">${esc(s.note)}</p>
        <div style="font-style:italic;color:#d6fff6;">「${esc(s.verse)}」</div>
      </div>
    `).join('');

    const asList = (v) => (Array.isArray(v) ? v : v ? [String(v)] : []);
    const html = `
      <p style="color:var(--jade-glow);font-family:var(--font-mono);font-size:12px;">${esc(lab.en || '')} · 状态：${esc(lab.status || '')}</p>
      <div class="lab-schematic-box">${getLabSchematicSvg(lab.slug)}</div>
      ${asList(lab.intro).map((t) => `<p>${esc(t)}</p>`).join('')}
      ${asList(lab.record).map((t) => `<p style="color:var(--ink-muted);">${esc(t)}</p>`).join('')}
      <h4 style="margin:18px 0 10px;color:var(--gold-brass);">月下玻璃标本匣 · 四件植物切片</h4>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
        ${sampleCards}
      </div>
    `;
    openDossier(`${lab.id} · 月下实验桌档案`, lab.title, html, { label: '→ 前往中央青绿山河沙盘', exhibitId: 'atlas' });
  }

  function openAboutDossier() {
    const html = `
      <div class="chronicle-stats" role="list" aria-label="杂货铺历次营建总览">
        <div class="chronicle-stat" role="listitem">
          <strong>59 次</strong>
          <span>累计营建与修缮</span>
        </div>
        <div class="chronicle-stat" role="listitem">
          <strong>5 纪</strong>
          <span>历经大版本演进</span>
        </div>
        <div class="chronicle-stat" role="listitem">
          <strong>一海四境</strong>
          <span>花海与奇珍屋现存景致</span>
        </div>
      </div>

      <p>欢迎光临《清舟的杂货铺》。这间小铺子从最初的一方微光起步，前后历经 <strong>59 次大大小小的修缮、翻建与打磨</strong>，才长成如今暮色向日葵花海与黄铜罗盘奇珍屋相映的模样。</p>

      <ul>
        <li><strong>序幕 · 暮色星野向日葵花海</strong>：无尽暮色山脊与微星河下，随五只引路萤火虫推门摇铃步入木屋。</li>
        <li><strong>境一 · 文房</strong>：可分合胡桃木主桌，陈设复古胶片暗箱（支持自摄底片冲洗投影）、宣纸《墨盐》诗卷与寿山石印、掀盖植物标本匣。</li>
        <li><strong>境二 · 山河</strong>：拨动黄铜罗盘，桌面滑开升起宋元青绿微缩舆图，缀以南海诸岛鎏金附框与廿二城行迹金弧。</li>
        <li><strong>境三 · 奇点</strong>：全屋暗入观星夜幕并旋开星象天窗，屋中悬停炽金旋转的掌中奇点，可投入一缕星尘观其流光。</li>
        <li><strong>境四 · 夜河</strong>：后墙雕花木格窗向两侧滑入暗槽，展现窗外明月涟漪、乌篷灯舟、暖光纸窗、朱红绸灯与檐下黑猫，可写下寄语放漂莲花河灯并生成来客笺。</li>
      </ul>

      <h3 class="chronicle-heading">铺子修缮纪事（历次大改概况 · 共 57 次）</h3>
      <ol class="chronicle-list">
        <li class="chronicle-item">
          <div class="chronicle-item-head">
            <strong class="chronicle-era">第一纪 · 星河初开</strong>
            <span class="chronicle-badge">17 次修缮</span>
          </div>
          <p>小铺初成，陆续添置星海、诗卷、胶片暗房、山河足迹与江南河灯雏形。</p>
        </li>
        <li class="chronicle-item">
          <div class="chronicle-item-head">
            <strong class="chronicle-era">第二纪 · 小行星与五境长卷</strong>
            <span class="chronicle-badge">11 次修缮</span>
          </div>
          <p>将散落栏目合一，尝试小行星开场、连续游历长卷、全屏暗房观片台与二十四节气抬头。</p>
        </li>
        <li class="chronicle-item">
          <div class="chronicle-item-head">
            <strong class="chronicle-era">第三纪 · 向日葵暮海与推门入屋</strong>
            <span class="chronicle-badge">13 次修缮</span>
          </div>
          <p>种下整片黄昏向日葵海与青藤木屋，打磨萤火虫引路、推门入室与案头器物的温润氛围。</p>
        </li>
        <li class="chronicle-item">
          <div class="chronicle-item-head">
            <strong class="chronicle-era">第四纪 · 黄铜罗盘变形奇珍屋</strong>
            <span class="chronicle-badge">6 次修缮</span>
          </div>
          <p>重构可分合胡桃木主桌与一屋四境机关，落成文房、青绿山河、掌中奇点与开窗夜河，并添入摇铃、黑猫与双端适配。</p>
        </li>
        <li class="chronicle-item">
          <div class="chronicle-item-head">
            <strong class="chronicle-era">第五纪 · 光影质感与细节终雕</strong>
            <span class="chronicle-badge">12 次修缮</span>
          </div>
          <p>重铸掌中黑洞与全屋光线引力弯曲、细雕莲花河灯与绕舟水路、补全南海诸岛鎏金附框；随后进一步充实了随节气变幻的时令天象、案头今日纸签、廿二城与暗房诗卷的记忆联结、远客带灯赴约、掌柜私房随手上新与轻云端同步，以及更丰盈立体的五境空间声景、来客纪念笺与本卷店志。</p>
        </li>
      </ol>

      <p style="color:var(--ink-muted);">快捷键提示：在奇珍屋中按 <code>1 / 2 / 3 / 4</code> 或轻点罗盘中心铜盘，即可依序游历四境。原版独立平面档案完整保留于 <a href="./archive.html" style="color:var(--gold-brass);">./archive.html</a>。</p>
      <div class="chronicle-owner-bar">
        <span class="keepsake-hint">店主入口 · 可随时添写新诗、整理河灯并一键发布至全网</span>
        <button type="button" class="hud-btn" id="btn-open-owner-studio">掌柜私房 · 上新与同步 ⚙</button>
      </div>
    `;
    openDossier('COLOPHON · 向日葵花海与罗盘奇珍屋', '关于清舟的杂货铺 · 店志纪事', html);
    document.getElementById('btn-open-owner-studio')?.addEventListener('click', () => openOwnerStudioModal('content'));
  }

  /* ---------- 「清舟来客笺」Offscreen Xuan-Paper Card Generator ---------- */
  function wrapCanvasText(ctx, text, maxWidth) {
    const lines = [];
    for (const para of String(text || '').split('\n')) {
      let cur = '';
      for (const ch of para) {
        const test = cur + ch;
        if (ctx.measureText(test).width > maxWidth && cur) {
          lines.push(cur);
          cur = ch;
        } else {
          cur = test;
        }
      }
      if (cur || !para) lines.push(cur);
    }
    return lines;
  }

  function renderKeepsakeCardDataUrl({ kind, title, bodyLines, metaLine, sealed = true }) {
    const W = 900;
    const H = 1500;
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d');
    if (!ctx) return '';

    // 1. Warm Xuan parchment gradient + subtle paper fiber specks
    const bg = ctx.createRadialGradient(W * 0.45, H * 0.34, 80, W * 0.5, H * 0.5, H * 0.72);
    bg.addColorStop(0, '#f7f0df');
    bg.addColorStop(0.55, '#f0e4cc');
    bg.addColorStop(1, '#e3d0ae');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    let s = 20261207;
    const rnd = () => { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 1600; i++) {
      const fx = rnd() * W;
      const fy = rnd() * H;
      const alpha = 0.025 + rnd() * 0.045;
      ctx.fillStyle = rnd() > 0.35 ? `rgba(122, 86, 46, ${alpha})` : `rgba(218, 174, 92, ${alpha * 1.4})`;
      ctx.fillRect(fx, fy, 1 + rnd() * 3, 1 + rnd() * 1.6);
    }

    // 2. Outer double hairline gilt-vermilion border & corners
    ctx.strokeStyle = 'rgba(138, 92, 42, 0.58)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.strokeStyle = 'rgba(182, 54, 42, 0.44)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(54, 54, W - 108, H - 108);

    const drawCorner = (cx, cy, dx, dy) => {
      ctx.strokeStyle = 'rgba(138, 92, 42, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * 30);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * 30, cy);
      ctx.stroke();
    };
    drawCorner(64, 64, 1, 1);
    drawCorner(W - 64, 64, -1, 1);
    drawCorner(64, H - 64, 1, -1);
    drawCorner(W - 64, H - 64, -1, -1);

    // 3. Header: Shop Mark + Solar Term + Date
    const term = getSolarTerm();
    const now = new Date();
    const dateStr = `${now.getFullYear()}年${String(now.getMonth() + 1).padStart(2, '0')}月${String(now.getDate()).padStart(2, '0')}日`;

    ctx.fillStyle = '#9c3227';
    ctx.fillRect(92, 102, 58, 58);
    ctx.strokeStyle = '#d4a762';
    ctx.lineWidth = 2;
    ctx.strokeRect(96, 106, 50, 50);
    ctx.fillStyle = '#f8efd9';
    ctx.font = 'bold 30px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('舟', 121, 132);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#241812';
    ctx.font = 'bold 28px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText('清舟的杂货铺 · 来客笺', 170, 120);
    ctx.fillStyle = '#7b5836';
    ctx.font = '20px "Noto Serif SC", serif';
    ctx.fillText(`${term.name} · ${term.mood} · ${dateStr}`, 170, 152);

    ctx.strokeStyle = 'rgba(138, 92, 42, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(92, 192);
    ctx.lineTo(W - 92, 192);
    ctx.stroke();

    // 4. Centerpiece Illustration Vignette
    const vx = 92, vy = 226, vw = W - 184, vh = 370;
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(vx, vy, vw, vh, 14);
    else ctx.rect(vx, vy, vw, vh);
    ctx.clip();

    if (kind === 'river') {
      const sky = ctx.createLinearGradient(vx, vy, vx, vy + vh);
      sky.addColorStop(0, '#0c162b');
      sky.addColorStop(0.58, '#162844');
      sky.addColorStop(1, '#09111f');
      ctx.fillStyle = sky;
      ctx.fillRect(vx, vy, vw, vh);

      const moonGrad = ctx.createRadialGradient(vx + vw * 0.72, vy + 94, 4, vx + vw * 0.72, vy + 94, 90);
      moonGrad.addColorStop(0, 'rgba(255, 246, 224, 0.96)');
      moonGrad.addColorStop(0.28, 'rgba(186, 214, 248, 0.42)');
      moonGrad.addColorStop(1, 'rgba(186, 214, 248, 0.0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(vx, vy, vw, vh);
      ctx.fillStyle = '#f8f2e4';
      ctx.beginPath();
      ctx.arc(vx + vw * 0.72, vy + 94, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1c2436';
      ctx.beginPath();
      ctx.moveTo(vx, vy + 240);
      ctx.quadraticCurveTo(vx + vw * 0.5, vy + 145, vx + vw, vy + 240);
      ctx.lineTo(vx + vw, vy + 258);
      ctx.lineTo(vx, vy + 258);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111d32';
      ctx.beginPath();
      ctx.arc(vx + vw * 0.5, vy + 258, 72, Math.PI, 0);
      ctx.fill();

      const waterGrad = ctx.createLinearGradient(vx, vy + 242, vx, vy + vh);
      waterGrad.addColorStop(0, '#0e1b2f');
      waterGrad.addColorStop(1, '#060c18');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(vx, vy + 242, vw, vh - 242);

      const lx = vx + vw * 0.44, ly = vy + 308;
      const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 92);
      glow.addColorStop(0, 'rgba(255, 198, 96, 0.75)');
      glow.addColorStop(0.5, 'rgba(255, 134, 48, 0.24)');
      glow.addColorStop(1, 'rgba(255, 134, 48, 0.0)');
      ctx.fillStyle = glow;
      ctx.fillRect(vx, vy + 242, vw, vh - 242);

      ctx.fillStyle = '#ffe5cc';
      for (const ang of [-0.55, -0.25, 0, 0.25, 0.55]) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, -14, 9, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#ffd16e';
      ctx.beginPath();
      ctx.arc(lx, ly - 16, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 206, 128, 0.35)';
      ctx.lineWidth = 1.6;
      for (const ry of [324, 338, 352]) {
        const halfW = (368 - ry) * 1.45 + 32;
        ctx.beginPath();
        ctx.moveTo(lx - halfW, vy + ry);
        ctx.lineTo(lx + halfW, vy + ry);
        ctx.stroke();
      }
    } else {
      const sky = ctx.createLinearGradient(vx, vy, vx, vy + vh);
      sky.addColorStop(0, '#1e162e');
      sky.addColorStop(0.55, '#593338');
      sky.addColorStop(1, '#d88948');
      ctx.fillStyle = sky;
      ctx.fillRect(vx, vy, vw, vh);

      const sunGlow = ctx.createRadialGradient(vx + vw * 0.5, vy + 210, 12, vx + vw * 0.5, vy + 210, 220);
      sunGlow.addColorStop(0, 'rgba(255, 222, 148, 0.72)');
      sunGlow.addColorStop(1, 'rgba(255, 172, 92, 0.0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(vx, vy, vw, vh);

      ctx.fillStyle = 'rgba(28, 18, 22, 0.88)';
      ctx.beginPath();
      ctx.moveTo(vx, vy + 286);
      ctx.quadraticCurveTo(vx + vw * 0.35, vy + 230, vx + vw, vy + 278);
      ctx.lineTo(vx + vw, vy + vh);
      ctx.lineTo(vx, vy + vh);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 240, 214, 0.88)';
      ctx.font = 'bold 34px "Noto Serif SC", "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('墨 盐 · 题 赠 诗 签', vx + vw * 0.5, vy + 148);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(138, 92, 42, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(vx, vy, vw, vh);

    // 5. Title, Meta, and Wrapped Verse / River Wish Body
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1c140f';
    ctx.font = 'bold 40px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(title, W * 0.5, 668);

    ctx.fillStyle = '#7e5233';
    ctx.font = '22px "Noto Serif SC", serif';
    ctx.fillText(metaLine || `${term.name}记事`, W * 0.5, 716);

    ctx.font = kind === 'river'
      ? '34px "Noto Serif SC", "Songti SC", serif'
      : '30px "Noto Serif SC", "Songti SC", serif';
    ctx.fillStyle = '#241a13';

    const wrapped = [];
    for (const line of bodyLines) {
      wrapped.push(...wrapCanvasText(ctx, line, W - 210));
    }
    const shown = wrapped.slice(0, 10);
    const lineStep = kind === 'river' ? 56 : 50;
    let curY = 795;
    for (const l of shown) {
      ctx.fillText(l, W * 0.5, curY);
      curY += lineStep;
    }

    // 6. Vermilion Seal Stamp & Footer
    if (sealed) {
      ctx.save();
      ctx.translate(150, 1280);
      ctx.strokeStyle = '#b92b21';
      ctx.fillStyle = 'rgba(185, 43, 33, 0.92)';
      ctx.lineWidth = 4;
      ctx.strokeRect(-42, -42, 84, 84);
      ctx.fillRect(-35, -35, 70, 70);
      ctx.fillStyle = '#f8efdc';
      ctx.font = 'bold 26px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('清', 15, -14);
      ctx.fillText('舟', 15, 16);
      ctx.fillText('之', -15, -14);
      ctx.fillText('印', -15, 16);
      ctx.restore();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#6f5032';
    ctx.font = '21px "Noto Serif SC", serif';
    ctx.fillText('一海四境 · 向日葵花海与黄铜罗盘奇珍屋', W - 96, 1265);
    ctx.font = '18px monospace';
    ctx.fillStyle = 'rgba(111, 80, 50, 0.82)';
    ctx.fillText('qingzhou-curiosity-shop', W - 96, 1300);

    return cvs.toDataURL('image/png');
  }

  function openKeepsakeModal(kind = 'river') {
    let title = '江南夜河 · 放灯留念';
    let metaLine = '';
    let bodyLines = [];
    let sealed = true;
    const term = getSolarTerm();

    if (kind === 'moyan') {
      const notes = getAllPoems();
      const cur = notes.find((p) => p.slug === state.selectedPoemSlug) || notes[0];
      title = `《${cur?.title || '墨盐'}》`;
      metaLine = `${cur?.id || ''} · ${cur?.date || ''}${cur?.place ? ` · ${cur.place}` : ''}`;
      bodyLines = (cur?.body || []).flatMap((st) => st.split('\n')).filter((l) => l.trim()).slice(0, 8);
      sealed = Boolean(getSealsMap()[cur?.slug]) || true;
    } else {
      const wishes = getRiverWishes();
      const latest = wishes[0];
      title = '窗外夜河 · 莲灯寄远';
      metaLine = `${term.name}夜色 · ${latest?.stamp || '🏮'} ${latest?.date || '此刻'}`;
      bodyLines = [
        `「${latest?.text || '愿这一盏莲灯顺水漂远，把温柔留在此夜江南。'}」`
      ];
    }

    const dataUrl = renderKeepsakeCardDataUrl({ kind, title, bodyLines, metaLine, sealed });
    const fname = `qingzhou-keepsake-${kind}-${Date.now()}.png`;
    const html = `
      <div class="keepsake-stage">
        <img class="keepsake-img" src="${dataUrl}" alt="清舟来客笺纪念图" />
      </div>
      <div class="keepsake-actions">
        <a class="hud-btn hud-btn-primary" href="${dataUrl}" download="${esc(fname)}" id="btn-download-keepsake">保存高清来客笺 (.png) ↓</a>
        <p class="keepsake-hint">桌面端点击即可下载保存；手机端亦可长按图片存入相册留念。</p>
      </div>
    `;
    openDossier('KEEPSAKE · 清舟来客笺', '清舟来客笺 · 一键留念', html);
    playChimeSound();
  }

  /* ---------- 案头「今日纸签」弹窗与题写 ---------- */
  function openDailyNoteDossier(editOpen = false) {
    const note = getDailyNote();
    const term = getSolarTerm();
    const shichen = getChineseShichen();
    const html = `
      <div class="daily-note-paper">
        <div class="daily-note-head">
          <span>${esc(term.name)} · ${esc(shichen.name)}（${esc(shichen.desc)}）</span>
          <span>${esc(note.updatedAt)}</span>
        </div>
        <div class="daily-note-grid">
          <div class="daily-note-cell"><span>案头在读</span><strong>${esc(note.reading)}</strong></div>
          <div class="daily-note-cell"><span>留声伴读</span><strong>${esc(note.listening)}</strong></div>
          <div class="daily-note-cell"><span>今盏闲茶</span><strong>${esc(note.tea)}</strong></div>
        </div>
        <blockquote class="daily-note-quote">${esc(note.note)}</blockquote>
      </div>
      <div class="daily-note-actions">
        <button type="button" class="hud-btn hud-btn-primary" id="btn-toggle-daily-edit">${editOpen ? '收起题签笔墨' : '提笔改签 ✍'}</button>
        <span class="keepsake-hint">保存在本地浏览器，推门再来时仍安放于案头。</span>
      </div>
      <form class="daily-note-form" id="daily-note-form" ${editOpen ? '' : 'hidden'}>
        <label>案头在读<input type="text" id="dn-reading" maxlength="48" value="${esc(note.reading)}" /></label>
        <label>留声伴读<input type="text" id="dn-listening" maxlength="48" value="${esc(note.listening)}" /></label>
        <label>今盏闲茶<input type="text" id="dn-tea" maxlength="48" value="${esc(note.tea)}" /></label>
        <label>手书随笔<textarea id="dn-note" rows="2" maxlength="140">${esc(note.note)}</textarea></label>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="submit" class="hud-btn hud-btn-primary" id="btn-save-daily-note">落墨存签 ✓</button>
        </div>
      </form>
    `;
    openDossier('DESK NOTE · 案头今日纸签', '案头今日纸签 · 店主随笔', html);
    playWoodTapSound();

    const toggleBtn = document.getElementById('btn-toggle-daily-edit');
    const formEl = document.getElementById('daily-note-form');
    toggleBtn?.addEventListener('click', () => {
      if (!formEl) return;
      const nextOpen = formEl.hidden;
      formEl.hidden = !nextOpen;
      toggleBtn.textContent = nextOpen ? '收起题签笔墨' : '提笔改签 ✍';
      if (nextOpen) document.getElementById('dn-reading')?.focus();
    });
    formEl?.addEventListener('submit', (e) => {
      e.preventDefault();
      saveDailyNote({
        reading: document.getElementById('dn-reading')?.value,
        listening: document.getElementById('dn-listening')?.value,
        tea: document.getElementById('dn-tea')?.value,
        note: document.getElementById('dn-note')?.value
      });
      playChimeSound();
      showToast('今日纸签已落墨归案 ✨');
      openDailyNoteDossier(false);
    });
  }

  /* ---------- 「掌柜私房」Owner Studio (新诗上新 / 河灯整理 / 轻云端与直推发布) ---------- */
  function openOwnerStudioModal(activeTab = 'content') {
    const customPoems = getCustomPoems();
    const wishes = getRiverWishes();
    const cloudUrl = getCloudEndpoint();
    const ghCfg = getGitHubPublishConfig();

    const tabsHtml = `
      <div class="owner-tabs" role="tablist" aria-label="掌柜私房功能页">
        <button type="button" class="owner-tab${activeTab === 'content' ? ' is-active' : ''}" data-owner-tab="content" role="tab" aria-selected="${activeTab === 'content'}">✍ 案头与新诗</button>
        <button type="button" class="owner-tab${activeTab === 'wishes' ? ' is-active' : ''}" data-owner-tab="wishes" role="tab" aria-selected="${activeTab === 'wishes'}">🏮 河灯审核与云端</button>
        <button type="button" class="owner-tab${activeTab === 'publish' ? ' is-active' : ''}" data-owner-tab="publish" role="tab" aria-selected="${activeTab === 'publish'}">☁ 全网发布与备份</button>
      </div>
    `;

    let tabBody = '';
    if (activeTab === 'content') {
      tabBody = `
        <div class="owner-section">
          <h4>案头今日纸签</h4>
          <p class="keepsake-hint" style="text-align:left;margin-bottom:8px;">快速改写书案一角的在读、伴读与随笔。</p>
          <button type="button" class="hud-btn hud-btn-primary" id="owner-open-daily-edit">打开案头今日纸签编辑 ✍</button>
        </div>
        <div class="owner-section">
          <h4>为《墨盐》添写新诗</h4>
          <form class="owner-form" id="owner-poem-form">
            <div class="owner-form-row">
              <label>诗题<input type="text" id="op-title" maxlength="48" placeholder="例如：冬夜煮雪" required /></label>
              <label>关联城市（选填）<input type="text" id="op-place" maxlength="24" list="owner-city-list" placeholder="如：杭州 / 上海 / 苏州" /></label>
              <label>日期（选填）<input type="text" id="op-date" maxlength="24" placeholder="2026.12.07" /></label>
            </div>
            <datalist id="owner-city-list">
              ${PLACES_22.map((c) => `<option value="${esc(c.name)}"></option>`).join('')}
            </datalist>
            <label>诗作正文（空行分隔段落）<textarea id="op-body" rows="4" placeholder="雪落孤山夜未央，一舟灯火照清霜。" required></textarea></label>
            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="hud-btn hud-btn-primary">收录进《墨盐》并绘入书案 ✨</button>
            </div>
          </form>
          ${customPoems.length ? `
            <div class="owner-list" aria-label="已添新诗列表">
              ${customPoems.map((p) => `
                <div class="owner-row">
                  <div class="owner-row-meta">
                    <strong>《${esc(p.title)}》</strong>
                    <span>${esc(p.place || '随记')} · ${esc(p.date || '')}</span>
                  </div>
                  <button type="button" class="owner-danger-btn" data-del-poem="${esc(p.slug)}">移除</button>
                </div>
              `).join('')}
            </div>
          ` : '<p class="keepsake-hint" style="text-align:left;margin-top:8px;">暂未添写自定新诗。</p>'}
        </div>
      `;
    } else if (activeTab === 'wishes') {
      tabBody = `
        <div class="owner-section">
          <h4>夜河灯笺整理（共 ${wishes.length} 盏）</h4>
          <div class="owner-list" aria-label="河灯寄语审核列表">
            ${wishes.map((w) => `
              <div class="owner-row">
                <div class="owner-row-meta">
                  <strong>${esc(w.stamp || '🏮')} ${esc(w.text)}</strong>
                  <span>${esc(w.date || '')}${w.source ? ` · ${esc(w.source)}` : ''}</span>
                </div>
                <button type="button" class="owner-danger-btn" data-del-wish="${esc(w.id)}">撤下</button>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="owner-section">
          <h4>可选 · Cloudflare Worker 跨设备云端节点</h4>
          <p class="keepsake-hint" style="text-align:left;margin-bottom:8px;">填入已部署的 <code>worker/qingzhou-sync-worker.js</code> 地址后，每位访客放出的河灯即可实时漂进所有人夜河。</p>
          <div class="owner-form">
            <label>Worker 接口地址<input type="url" id="owner-cloud-url" placeholder="https://qingzhou-sync-worker.yourname.workers.dev" value="${esc(cloudUrl)}" /></label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="hud-btn hud-btn-primary" id="btn-save-cloud-url">保存地址</button>
              <button type="button" class="hud-btn" id="btn-test-cloud-url">测试连通性</button>
            </div>
            <div class="owner-status-line" id="owner-cloud-status"></div>
          </div>
        </div>
      `;
    } else {
      tabBody = `
        <div class="owner-section">
          <h4>直推更新线上 GitHub 仓库（assets/live-feed.json）</h4>
          <p class="keepsake-hint" style="text-align:left;margin-bottom:8px;">填写具备仓库 Contents 写权限的 Fine-grained Token 后，可直接发布新诗、今日纸签与河灯精选并同步至 dist，零命令行触发自动更新。</p>
          <div class="owner-form">
            <div class="owner-form-row">
              <label>Owner<input type="text" id="gh-owner" value="${esc(ghCfg.owner)}" /></label>
              <label>Repo<input type="text" id="gh-repo" value="${esc(ghCfg.repo)}" /></label>
              <label>Branch<input type="text" id="gh-branch" value="${esc(ghCfg.branch)}" /></label>
            </div>
            <label>GitHub Personal Access Token（仅存本地浏览器）<input type="password" id="gh-token" value="${esc(ghCfg.token)}" placeholder="github_pat_..." /></label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="hud-btn hud-btn-primary" id="btn-gh-publish">一键推送 live-feed.json 至线上 ☁</button>
            </div>
            <div class="owner-status-line" id="owner-gh-status"></div>
          </div>
        </div>
        <div class="owner-section">
          <h4>离线快照备份与导入（live-feed.json）</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="hud-btn" id="btn-export-feed">导出全量快照 JSON ↓</button>
            <button type="button" class="hud-btn" id="btn-import-feed">导入恢复快照 JSON ↑</button>
            <input type="file" id="owner-import-input" accept="application/json,.json" hidden />
          </div>
          <div class="owner-status-line" id="owner-snapshot-status"></div>
        </div>
      `;
    }

    openDossier('OWNER STUDIO · 掌柜私房', '掌柜私房 · 内容上新与云端同步', `${tabsHtml}${tabBody}`);
    playWoodTapSound();

    document.querySelectorAll('[data-owner-tab]').forEach((btn) => {
      btn.addEventListener('click', () => openOwnerStudioModal(btn.dataset.ownerTab));
    });

    if (activeTab === 'content') {
      document.getElementById('owner-open-daily-edit')?.addEventListener('click', () => openDailyNoteDossier(true));
      document.getElementById('owner-poem-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const item = addCustomPoem({
          title: document.getElementById('op-title')?.value,
          place: document.getElementById('op-place')?.value,
          date: document.getElementById('op-date')?.value,
          bodyText: document.getElementById('op-body')?.value
        });
        if (!item) return;
        state.selectedPoemSlug = item.slug;
        onUpdateBookMoyan?.();
        renderExhibitDeck(true);
        playChimeSound();
        showToast(`新诗《${item.title}》已收录并绘入宣纸 ✨`);
        openOwnerStudioModal('content');
      });
      document.querySelectorAll('[data-del-poem]').forEach((btn) => {
        btn.addEventListener('click', () => {
          deleteCustomPoem(btn.dataset.delPoem);
          onUpdateBookMoyan?.();
          renderExhibitDeck(true);
          playWoodTapSound();
          openOwnerStudioModal('content');
        });
      });
    } else if (activeTab === 'wishes') {
      document.querySelectorAll('[data-del-wish]').forEach((btn) => {
        btn.addEventListener('click', () => {
          deleteRiverWish(btn.dataset.delWish);
          renderExhibitDeck(true);
          playWoodTapSound();
          openOwnerStudioModal('wishes');
        });
      });
      document.getElementById('btn-save-cloud-url')?.addEventListener('click', () => {
        const val = document.getElementById('owner-cloud-url')?.value || '';
        const saved = setCloudEndpoint(val);
        const stEl = document.getElementById('owner-cloud-status');
        if (stEl) stEl.textContent = saved ? `已保存接口：${saved}` : '已清空云端接口（回退至本地与静态数据源）';
        playWoodTapSound();
      });
      document.getElementById('btn-test-cloud-url')?.addEventListener('click', async () => {
        const val = document.getElementById('owner-cloud-url')?.value || '';
        const stEl = document.getElementById('owner-cloud-status');
        if (stEl) stEl.textContent = '正在探测云端节点…';
        const res = await testCloudEndpoint(val);
        if (stEl) {
          stEl.textContent = res.ok ? `连通正常 ✓ · 云端现存 ${res.count} 盏河灯` : `连接失败：${res.error}`;
        }
      });
    } else {
      document.getElementById('btn-gh-publish')?.addEventListener('click', async () => {
        const cfg = saveGitHubPublishConfig({
          owner: document.getElementById('gh-owner')?.value,
          repo: document.getElementById('gh-repo')?.value,
          branch: document.getElementById('gh-branch')?.value,
          token: document.getElementById('gh-token')?.value
        });
        const stEl = document.getElementById('owner-gh-status');
        if (stEl) stEl.textContent = '正在推送 assets/live-feed.json 与 dist/assets/live-feed.json…';
        try {
          const payload = buildLiveFeedPayload(getCloudEndpoint());
          const res = await publishFeedToGitHub(payload, cfg);
          if (stEl) stEl.textContent = `发布成功 ✓（${res.updatedAt}），Pages 将在数十秒内自动更新`;
          playChimeSound();
        } catch (err) {
          if (stEl) stEl.textContent = `发布失败：${err?.message || '请检查仓库权限与口令'}`;
        }
      });
      document.getElementById('btn-export-feed')?.addEventListener('click', () => {
        exportFeedSnapshot(buildLiveFeedPayload(getCloudEndpoint()));
        const stEl = document.getElementById('owner-snapshot-status');
        if (stEl) stEl.textContent = '已生成并下载 live-feed.json 快照 ✓';
        playWoodTapSound();
      });
      const impInp = document.getElementById('owner-import-input');
      document.getElementById('btn-import-feed')?.addEventListener('click', () => impInp?.click());
      impInp?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = parseImportedFeedJson(reader.result);
            if (parsed.cloudEndpoint) setCloudEndpoint(parsed.cloudEndpoint);
            if (parsed.dailyNote) saveDailyNote(parsed.dailyNote);
            if (parsed.wishes?.length) replaceRiverWishes(parsed.wishes);
            hydrateLiveFeed(parsed);
            onUpdateBookMoyan?.();
            renderExhibitDeck(true);
            playChimeSound();
            const stEl = document.getElementById('owner-snapshot-status');
            if (stEl) stEl.textContent = `已恢复快照（${parsed.wishes.length} 盏河灯，${parsed.extraPoems.length} 篇新诗） ✓`;
          } catch (err) {
            const stEl = document.getElementById('owner-snapshot-status');
            if (stEl) stEl.textContent = `导入失败：${err?.message || '格式错误'}`;
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });
    }
  }

  /* ---------- Soundscape & Ambient Realm Crossfade & Weather Controller ---------- */
  const realmSoundscape = createRealmSoundscape();
  let lastSceneAct = 'meadow';
  let lastSceneRealm = 'study';
  let curWeatherMode = getSavedWeatherMode();

  function refreshAmbientUI() {
    const labelEl = document.getElementById('dock-ambient-label');
    const toggleBtn = document.getElementById('dock-ambient-toggle');
    const volSlider = document.getElementById('dock-ambient-vol');
    const volVal = document.getElementById('dock-ambient-vol-val');
    const label = realmSoundscape.getSceneLabel();
    const on = realmSoundscape.isEnabled();
    const pct = Math.round(realmSoundscape.getVolume() * 100);
    if (labelEl) labelEl.textContent = `分境环境声 · ${label}`;
    if (toggleBtn) {
      toggleBtn.textContent = on ? '已开启 ♪' : '已关闭';
      toggleBtn.classList.toggle('is-active', on);
      toggleBtn.setAttribute('aria-pressed', String(on));
    }
    if (volSlider) volSlider.value = String(pct);
    if (volVal) volVal.textContent = `${pct}%`;
  }

  function syncSoundscapeScene(act, realm) {
    lastSceneAct = act;
    lastSceneRealm = realm;
    realmSoundscape.setScene(act, realm);
    refreshAmbientUI();
  }

  function setAmbientEnabled(next) {
    const actual = realmSoundscape.setEnabled(next);
    realmSoundscape.setScene(lastSceneAct, lastSceneRealm);
    refreshAmbientUI();
    return actual;
  }

  function setAmbientVolume(v) {
    const num = Number(v);
    const norm = num > 1 ? num / 100 : num;
    const actual = realmSoundscape.setVolume(norm);
    refreshAmbientUI();
    return actual;
  }

  function renderWeatherPopover() {
    const pop = document.getElementById('weather-popover');
    const meta = document.getElementById('weather-meta-text');
    if (!pop) return;
    const term = getSolarTerm();
    const shichen = getChineseShichen();
    const eff = resolveEffectiveWeather(curWeatherMode);
    const effMeta = WEATHER_MODES[eff] || WEATHER_MODES.firefly;
    if (meta) {
      meta.textContent = `${term.name} · 三候「${term.pentad}」 · ${shichen.name}（${shichen.desc}） · 当前呈景：${effMeta.icon}${effMeta.label}`;
    }
    pop.querySelectorAll('[data-weather]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.weather === curWeatherMode);
    });
  }

  function applyWeatherMode(mode = 'auto', quiet = false) {
    curWeatherMode = saveWeatherMode(mode);
    const eff = resolveEffectiveWeather(curWeatherMode);
    updateSolarTermHUD(eff);
    realmSoundscape.setWeather?.(eff);
    onWeatherChanged?.(eff, curWeatherMode);
    renderWeatherPopover();
    if (!quiet) {
      const term = getSolarTerm();
      const wMeta = WEATHER_MODES[eff] || WEATHER_MODES.firefly;
      showToast(`天象已切换为「${term.name} · ${wMeta.label}」 ${wMeta.icon}`);
    }
    return eff;
  }

  function initWeatherControl() {
    const btn = document.getElementById('hud-solar-term');
    const pop = document.getElementById('weather-popover');
    const closeBtn = document.getElementById('weather-pop-close');
    if (!btn || !pop) return;

    renderWeatherPopover();
    const setOpen = (next) => {
      pop.hidden = !next;
      btn.setAttribute('aria-expanded', String(next));
      if (next) renderWeatherPopover();
    };

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(pop.hidden);
    });
    closeBtn?.addEventListener('click', () => setOpen(false));
    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.querySelectorAll('[data-weather]').forEach((chip) => {
      chip.addEventListener('click', () => {
        playWoodTapSound();
        applyWeatherMode(chip.dataset.weather, false);
      });
    });
    document.addEventListener('click', () => {
      if (!pop.hidden) setOpen(false);
    });
  }

  /* ---------- Music Sound Dock ---------- */
  function initSoundDock() {
    const dock = document.getElementById('music-dock');
    const audio = document.getElementById('dock-audio');
    const toggle = document.getElementById('dock-toggle');
    const panel = document.getElementById('dock-panel');
    const play = document.getElementById('dock-play');
    const progress = document.getElementById('dock-progress');
    const elapsed = document.getElementById('dock-elapsed');
    const duration = document.getElementById('dock-duration');
    const ambientToggle = document.getElementById('dock-ambient-toggle');
    const ambientVol = document.getElementById('dock-ambient-vol');
    if (!dock || !audio) return;

    refreshAmbientUI();
    ambientToggle?.addEventListener('click', () => {
      const next = setAmbientEnabled(!realmSoundscape.isEnabled());
      showToast(next ? `已开启分境环境声（${realmSoundscape.getSceneLabel()}） ♪` : '已关闭分境环境声');
    });
    ambientVol?.addEventListener('input', () => {
      setAmbientVolume(Number(ambientVol.value) / 100);
    });

    const fmt = (t) => (Number.isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '0:00');
    const update = () => {
      play.textContent = audio.paused ? '▶' : 'Ⅱ';
      if (!panel.hidden) {
        elapsed.textContent = fmt(audio.currentTime);
        if (Number.isFinite(audio.duration)) duration.textContent = fmt(audio.duration);
        progress.value = audio.duration > 0 ? String(Math.round((audio.currentTime / audio.duration) * 1000)) : '0';
      }
    };
    toggle.addEventListener('click', () => {
      const next = panel.hidden;
      panel.hidden = !next;
      toggle.setAttribute('aria-expanded', String(next));
      if (next) update();
    });
    document.getElementById('dock-close')?.addEventListener('click', () => {
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    });

    let analyser = null, freqBins = null;
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && duration) duration.textContent = fmt(audio.duration);
    });
    play.addEventListener('click', async () => {
      if (audio.paused) {
        try {
          if (!analyser) {
            const actx = ensureSfx();
            if (actx) {
              const src = actx.createMediaElementSource(audio);
              analyser = actx.createAnalyser();
              analyser.fftSize = 128;
              freqBins = new Uint8Array(analyser.frequencyBinCount);
              src.connect(analyser);
              analyser.connect(actx.destination);
            }
          }
          await audio.play();
        } catch {
          showToast('声音暂时无法播放，请检查浏览器音频权限 ♪');
        }
      } else {
        audio.pause();
      }
      update();
    });
    progress.addEventListener('input', () => {
      if (audio.duration > 0 && Number.isFinite(audio.duration)) {
        audio.currentTime = (audio.duration * Number(progress.value)) / 1000;
      }
      update();
    });
    audio.addEventListener('timeupdate', () => {
      update();
      if (analyser && freqBins && !audio.paused) {
        analyser.getByteFrequencyData(freqBins);
        let sum = 0;
        for (let i = 0; i < 16; i++) sum += freqBins[i];
        window.__qzAudioEnergy = sum / (16 * 255);
      } else {
        window.__qzAudioEnergy = 0;
      }
    });
  }

  /* ---------- Right Floating Exhibit Inspection Deck ---------- */
  let lastDeckKey = '';
  function renderExhibitDeck(force = false) {
    const deck = document.getElementById('station-deck');
    const eyebrow = document.getElementById('deck-eyebrow');
    const title = document.getElementById('deck-title');
    const body = document.getElementById('station-deck-body');
    if (!deck || !body) return;

    const exId = state.act === 'shop' ? (state.realm === 'study' ? state.studyFocus : state.realm) : null;
    if (!exId) {
      deck.hidden = true;
      return;
    }

    const META_BY_ID = {
      photo: { eyebrow: 'STUDY 01 · FILM LIGHTBOX', title: '复古胶片灯箱 · 六组光影' },
      moyan: { eyebrow: 'STUDY 02 · STUDY DESK', title: '宣纸《墨盐》 · 诗卷与朱砂印' },
      lab: { eyebrow: 'STUDY 03 · HERBARIUM', title: '月下标本匣 · 构造与蓝晒' },
      atlas: { eyebrow: 'REALM II · CHINA ATLAS', title: '宋元青绿 · 山河行迹' },
      singularity: { eyebrow: 'REALM III · SINGULARITY', title: '掌中黑洞 · 浑天奇点' },
      river: { eyebrow: 'REALM IV · NIGHT CANAL', title: '江南夜河 · 归舟放灯' }
    };
    const meta = META_BY_ID[exId] || getExhibitById(exId);
    if (!meta) {
      deck.hidden = true;
      return;
    }
    deck.hidden = false;
    eyebrow.textContent = meta.eyebrow;
    title.textContent = meta.title;

    const deckKey = `${exId}|${state.selectedWorkSlug}|${state.selectedPoemSlug}|${state.selectedLabSlug}|${state.selectedSampleIdx}|${state.selectedCityName}|${state.selectedAtlasRegion}|${state.atlasDrawerOpen ? 1 : 0}|${state.riverWishesOpen ? 1 : 0}|${state.singularityDoppler ? 1 : 0}`;
    if (!force && deckKey === lastDeckKey) return;
    lastDeckKey = deckKey;

    if (exId === 'singularity') {
      const isDoppler = Boolean(state.singularityDoppler);
      body.innerHTML = `
        <p class="deck-lead">天窗启星穹，漆黑奇点悬于暗室中央，实时积分史瓦西弯曲光线，吸积盘绕事件视界作开普勒旋舞。</p>
        <div class="pill-row">
          <button type="button" class="chip-btn${!isDoppler ? ' is-active' : ''}" data-bh-mode="warm">星际暖金</button>
          <button type="button" class="chip-btn${isDoppler ? ' is-active' : ''}" data-bh-mode="doppler">物理多普勒</button>
        </div>
        <div class="deck-actions">
          <button type="button" class="hud-btn hud-btn-primary" id="btn-singularity-pulse">投入一缕星尘 ✨</button>
        </div>
      `;
      body.querySelectorAll('[data-bh-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          playChimeSound();
          onSetSingularityDoppler?.(btn.dataset.bhMode === 'doppler');
        });
      });
      body.querySelector('#btn-singularity-pulse')?.addEventListener('click', () => {
        playChimeSound();
        onTriggerSingularityPulse?.();
        showToast('星尘沿测地线坠入事件视界，激起吸积盘辉澜 ✨');
      });
      return;
    }

    const ex = { id: exId };

    if (ex.id === 'photo') {
      const works = getAllWorks();
      body.innerHTML = `
        <p class="deck-lead">灯箱已滑出底片匣，点选作品进入全屏暗房，也可上传你的照片投影至 3D 灯箱。</p>
        <div class="work-grid">
          ${works.map((w) => {
            const thumb = w._customPhotos ? (w._customPhotos[0]?.thumbUrl || w._customPhotos[0]?.mainUrl) : imgSrc(w.cover, 640);
            return `
              <button type="button" class="work-card${w.slug === state.selectedWorkSlug ? ' is-active' : ''}${w._customPhotos ? ' is-custom' : ''}" data-open-work="${esc(w.slug)}">
                <img src="${esc(thumb)}" alt="${esc(w.title)}" loading="lazy" />
                <div class="work-card-meta">
                  <span>${esc(w.id)} · ${esc(w.year || '')}</span>
                  <strong>${esc(w.title)}</strong>
                </div>
              </button>
            `;
          }).join('')}
        </div>
        <div class="deck-actions">
          <button type="button" class="hud-btn hud-btn-primary" id="btn-open-darkroom-now">开启暗房观片台 ↗</button>
          <button type="button" class="hud-btn dr-upload-btn" id="btn-upload-darkroom-photo">+ 上传照片</button>
          <input type="file" id="deck-photo-upload-input" accept="image/*" multiple hidden />
        </div>
      `;
      body.querySelectorAll('[data-open-work]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedWorkSlug = btn.dataset.openWork;
          openDarkroomViewer(btn.dataset.openWork, 0);
        });
      });
      body.querySelector('#btn-open-darkroom-now')?.addEventListener('click', () => openDarkroomViewer(state.selectedWorkSlug, 0));
      const upInput = body.querySelector('#deck-photo-upload-input');
      body.querySelector('#btn-upload-darkroom-photo')?.addEventListener('click', () => upInput?.click());
      upInput?.addEventListener('change', (e) => {
        if (e.target.files?.length) handleDarkroomUploadFiles(e.target.files, true);
        e.target.value = '';
      });
      return;
    }

    if (ex.id === 'moyan') {
      const notes = getAllPoems();
      const cur = notes.find((p) => p.slug === state.selectedPoemSlug) || notes[0];
      const sealed = !!getSealsMap()[cur?.slug];
      const excerpt = (cur?.body?.[0] || '').split('\n').slice(0, 4).join('\n');
      body.innerHTML = `
        <p class="deck-lead">宣纸随所选诗篇实时重绘竖排墨迹，可抬起寿山石印落印。</p>
        <select class="poem-select" id="deck-poem-select" aria-label="切换《墨盐》三十首诗篇">
          ${notes.map((p) => `<option value="${esc(p.slug)}"${p.slug === cur?.slug ? ' selected' : ''}>${esc(p.id)} · ${esc(p.title)}${p.place ? `（${esc(p.place)}）` : ''}</option>`).join('')}
        </select>
        <div class="poem-preview-card">
          <div class="poem-preview-head">
            <strong>${esc(cur?.title || '')}</strong>
            <span>${esc(cur?.date || '')}${cur?.place ? ` · ${esc(cur.place)}` : ''}</span>
          </div>
          <pre class="poem-preview-lines">${esc(excerpt)}</pre>
        </div>
        <div class="deck-actions">
          <button type="button" class="hud-btn hud-btn-primary" id="btn-open-poem-book">全本与眉批 ↗</button>
          <button type="button" class="hud-btn" id="btn-toggle-seal">${sealed ? '已盖「清舟」朱印 ✓' : '加盖朱砂印'}</button>
          <button type="button" class="hud-btn" id="btn-moyan-keepsake">生成来客笺 ✨</button>
        </div>
      `;
      body.querySelector('#deck-poem-select')?.addEventListener('change', (e) => {
        state.selectedPoemSlug = e.target.value;
        playWoodTapSound();
        onUpdateBookMoyan?.();
        renderExhibitDeck(true);
      });
      body.querySelector('#btn-open-poem-book')?.addEventListener('click', () => openPoemDossier(state.selectedPoemSlug));
      body.querySelector('#btn-toggle-seal')?.addEventListener('click', () => {
        const next = togglePoemSeal(state.selectedPoemSlug);
        playWoodTapSound();
        onTriggerSealStamp?.();
        setTimeout(() => onUpdateBookMoyan?.(), 260);
        showToast(next ? '寿山石印落纸，已盖「清舟」朱砂印 ✨' : '已轻拭朱砂印记');
        renderExhibitDeck(true);
      });
      body.querySelector('#btn-moyan-keepsake')?.addEventListener('click', () => openKeepsakeModal('moyan'));
      return;
    }

    if (ex.id === 'lab') {
      const labs = archive().labs || [];
      const curLab = labs.find((l) => l.slug === state.selectedLabSlug) || labs[0];
      const curSample = HERBARIUM_SAMPLES[state.selectedSampleIdx] || HERBARIUM_SAMPLES[0];
      body.innerHTML = `
        <p class="deck-lead">标本匣盖已掀开 42°，切换切片可观玻片轻浮与蓝晒记录。</p>
        <div class="pill-row">
          ${labs.map((l) => `
            <button type="button" class="chip-btn${l.slug === curLab?.slug ? ' is-active' : ''}" data-lab-slug="${esc(l.slug)}">${esc(l.id)} ${esc(l.title)}</button>
          `).join('')}
        </div>
        <div class="pill-row">
          ${HERBARIUM_SAMPLES.map((s, idx) => `
            <button type="button" class="chip-btn${idx === state.selectedSampleIdx ? ' is-active' : ''}" data-sample-idx="${idx}">${esc(s.tag)}</button>
          `).join('')}
        </div>
        <div class="sample-readout">
          <div class="sample-latin">${esc(curSample.latin)}</div>
          <strong>${esc(curSample.tag)}</strong> · <span>${esc(curSample.place)}</span>
          <p>${esc(curSample.note)}</p>
          <div class="sample-verse">「${esc(curSample.verse)}」</div>
        </div>
        <div class="deck-actions">
          <button type="button" class="hud-btn hud-btn-primary" id="btn-open-lab-dossier">蓝晒原理图与档案 ↗</button>
        </div>
      `;
      body.querySelectorAll('[data-lab-slug]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedLabSlug = btn.dataset.labSlug;
          playWoodTapSound();
          renderExhibitDeck(true);
        });
      });
      body.querySelectorAll('[data-sample-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedSampleIdx = Number(btn.dataset.sampleIdx);
          playChimeSound();
          renderExhibitDeck(true);
        });
      });
      body.querySelector('#btn-open-lab-dossier')?.addEventListener('click', () => openLabDossier(state.selectedLabSlug));
      return;
    }

    if (ex.id === 'atlas') {
      const regionList = ['all', ...new Set(PLACES_22.map((p) => p.group))];
      const activeRegion = state.selectedAtlasRegion || 'all';
      const city = PLACES_22.find((p) => p.name === state.selectedCityName) || PLACES_22[15];
      const mem = CITY_MEMORIES[city.name] || { hydro: '', desc: '' };
      const shownPlaces = activeRegion === 'all' ? PLACES_22 : PLACES_22.filter((p) => p.group === activeRegion);
      const drawerOpen = Boolean(state.atlasDrawerOpen);

      // Cross-link 1: Resolve Darkroom photo (matching custom upload first, else curated film work)
      const allWorks = getAllWorks();
      const customMatchIdx = (getCustomPhotos() || []).findIndex((p) => `${p.title || ''} ${p.cap || ''}`.includes(city.name));
      let linkWorkSlug = mem.workSlug || 'still-water';
      let linkPhotoIdx = Number(mem.photoIdx) || 0;
      let linkThumbSrc = '';
      if (customMatchIdx >= 0) {
        const customPhotos = getCustomPhotos();
        linkWorkSlug = 'user-uploads';
        linkPhotoIdx = customMatchIdx;
        linkThumbSrc = customPhotos[customMatchIdx].thumbUrl || customPhotos[customMatchIdx].mainUrl;
      } else {
        const wObj = allWorks.find((w) => w.slug === linkWorkSlug) || allWorks[0];
        if (wObj) {
          linkWorkSlug = wObj.slug;
          const pArr = wObj.photos || [];
          linkPhotoIdx = clamp(linkPhotoIdx, 0, Math.max(0, pArr.length - 1));
          linkThumbSrc = imgSrc(pArr[linkPhotoIdx] || wObj.cover, 640);
        }
      }

      // Cross-link 2: Resolve Poem in 《墨盐》
      const notes = getAllPoems();
      const directPoems = notes.filter((n) => n.place === city.name);
      const fallbackCity = mem.nearPoemCity || '上海';
      const linkedPoem = directPoems[0] || notes.find((n) => n.place === fallbackCity) || notes[0];
      const isDirectPoem = directPoems.length > 0;

      body.innerHTML = `
        <p class="deck-lead">宋元青绿沙盘支持 <strong>360° 拖拽端详</strong>，点选山河城标可逐城寻迹。</p>
        <div class="city-card">
          <div class="city-head">
            <strong>${esc(city.name)}</strong>
            <span class="city-group">${esc(city.group)}</span>
          </div>
          <div class="city-hydro">${esc(mem.hydro)}</div>
          <p class="city-desc">${esc(mem.desc)}</p>
          <div class="city-links-strip">
            ${linkThumbSrc ? `<button type="button" class="city-photo-thumb" data-city-photo title="前往暗房观片台查看此城胶片"><img src="${esc(linkThumbSrc)}" alt="${esc(city.name)}关联底片" /><span class="city-photo-badge">暗房</span></button>` : ''}
            <div class="city-link-actions">
              ${linkedPoem ? `<button type="button" class="city-link-btn" data-city-poem title="翻阅此城关联诗篇">${isDirectPoem ? '📖' : '🎋 邻境诗韵'} 《${esc(linkedPoem.title)}》</button>` : ''}
              <button type="button" class="city-link-btn" data-city-sound title="试听当地风物声景">♪ ${esc(mem.soundTag || '当地风物声')}</button>
            </div>
          </div>
        </div>
        <div class="deck-drawer${drawerOpen ? ' is-open' : ''}">
          <button type="button" class="deck-drawer-toggle" id="btn-atlas-drawer" aria-expanded="${drawerOpen}">
            <span>${drawerOpen ? '收起廿二城名录' : `展开廿二城名录（${shownPlaces.length} 城）`}</span>
            <span class="drawer-caret" aria-hidden="true">${drawerOpen ? '▴' : '▾'}</span>
          </button>
          <div class="deck-drawer-body" ${drawerOpen ? '' : 'hidden'}>
            <div class="region-tabs" role="tablist" aria-label="大区筛选">
              ${regionList.map((r) => `
                <button type="button" class="chip-btn region-tab${r === activeRegion ? ' is-active' : ''}" data-region="${esc(r)}" role="tab" aria-selected="${r === activeRegion}">${r === 'all' ? '全部' : esc(r)}</button>
              `).join('')}
            </div>
            <div class="city-pills">
              ${shownPlaces.map((p) => `
                <button type="button" class="chip-btn${p.name === city.name ? ' is-active' : ''}" data-city="${esc(p.name)}">${esc(p.name)}</button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
      body.querySelector('[data-city-photo]')?.addEventListener('click', () => {
        state.selectedWorkSlug = linkWorkSlug;
        openDarkroomViewer(linkWorkSlug, linkPhotoIdx);
      });
      body.querySelector('[data-city-poem]')?.addEventListener('click', () => {
        if (!linkedPoem) return;
        state.selectedPoemSlug = linkedPoem.slug;
        onUpdateBookMoyan?.();
        openPoemDossier(linkedPoem.slug);
      });
      body.querySelector('[data-city-sound]')?.addEventListener('click', () => {
        playCityAmbiencePreview(mem.soundKind || 'water');
        showToast(`试听「${city.name} · ${mem.soundTag || '风物清音'}」 ♪`);
      });
      body.querySelector('#btn-atlas-drawer')?.addEventListener('click', () => {
        state.atlasDrawerOpen = !state.atlasDrawerOpen;
        playWoodTapSound();
        renderExhibitDeck(true);
      });
      body.querySelectorAll('[data-region]').forEach((btn) => {
        btn.addEventListener('click', () => {
          playWoodTapSound();
          onSelectAtlasRegion?.(btn.dataset.region);
        });
      });
      body.querySelectorAll('[data-city]').forEach((btn) => {
        btn.addEventListener('click', () => {
          playWoodTapSound();
          onSelectCity?.(btn.dataset.city);
        });
      });
      return;
    }

    if (ex.id === 'river') {
      const wishes = getRiverWishes();
      const drawerOpen = Boolean(state.riverWishesOpen);
      body.innerHTML = `
        <p class="deck-lead">写下一句寄语，一盏暖光河灯会即刻顺着微缩运河缓缓漂出。</p>
        <form id="river-wish-form" class="wish-form">
          <input type="text" id="river-wish-input" maxlength="96" placeholder="写下河灯寄语…" aria-label="河灯寄语" />
          <button type="submit" class="hud-btn hud-btn-primary">放灯 ✨</button>
        </form>
        <div class="deck-actions">
          <button type="button" class="hud-btn" id="btn-river-keepsake">生成来客笺 ✨</button>
          <button type="button" class="hud-btn" id="btn-share-lantern">邀友同看此灯 🔗</button>
        </div>
        <div class="deck-drawer${drawerOpen ? ' is-open' : ''}">
          <button type="button" class="deck-drawer-toggle" id="btn-river-wishes-drawer" aria-expanded="${drawerOpen}">
            <span>${drawerOpen ? '收起河灯寄语' : `过往河灯寄语（${wishes.length} 盏）`}</span>
            <span class="drawer-caret" aria-hidden="true">${drawerOpen ? '▴' : '▾'}</span>
          </button>
          <div class="deck-drawer-body" ${drawerOpen ? '' : 'hidden'}>
            <div class="wish-list">
              ${wishes.slice(0, 6).map((w) => `
                <div class="wish-item">
                  <span class="wish-stamp">${esc(w.stamp || '🏮')}</span>
                  <div class="wish-text">
                    <p>${esc(w.text)}</p>
                    <span>${esc(w.date || '')}${w.source === 'shared' ? '<em class="wish-source-badge">远客</em>' : (w.source === 'cloud' ? '<em class="wish-source-badge">云端</em>' : '')}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
      body.querySelector('#btn-river-wishes-drawer')?.addEventListener('click', () => {
        state.riverWishesOpen = !state.riverWishesOpen;
        playWoodTapSound();
        renderExhibitDeck(true);
      });
      body.querySelector('#river-wish-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = body.querySelector('#river-wish-input');
        if (!inp || !inp.value.trim()) {
          showToast('请先写下一句想放进夜河的话 ✨');
          return;
        }
        const updated = addRiverWish(inp.value);
        const latestWish = updated[0];
        state.riverWishesOpen = true;
        playWaterSplashSound();
        onSpawnWishLantern?.();
        showToast('一盏莲花河灯已轻落江南夜河 ✨');
        renderExhibitDeck(true);
        if (latestWish) {
          submitWishToCloud(latestWish).catch(() => {});
        }
      });
      body.querySelector('#btn-river-keepsake')?.addEventListener('click', () => openKeepsakeModal('river'));
      body.querySelector('#btn-share-lantern')?.addEventListener('click', async () => {
        const latest = getRiverWishes()[0];
        const shareUrl = buildSharedLanternUrl(latest);
        window.__qzLastSharedLanternUrl = shareUrl;
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(shareUrl);
          showToast('已复制「带灯赴约」链接，朋友点开即亮起此灯 🔗');
        } catch {
          showToast('已生成邀友赴约链接 🔗');
        }
        playChimeSound();
      });
    }
  }

  /* ---------- Bind Static Modal Buttons & Darkroom 1.8× Drag-Pan ---------- */
  function bindModalEvents() {
    document.getElementById('dossier-close')?.addEventListener('click', closeDossier);
    document.getElementById('dossier-backdrop')?.addEventListener('click', closeDossier);
    document.getElementById('btn-deck-about')?.addEventListener('click', openAboutDossier);
    document.getElementById('btn-top-chronicle')?.addEventListener('click', openAboutDossier);
    document.getElementById('btn-daily-note-chip')?.addEventListener('click', () => openDailyNoteDossier(false));

    document.getElementById('dr-close')?.addEventListener('click', closeDarkroomViewer);
    document.getElementById('dr-prev')?.addEventListener('click', () => stepDarkroomPhoto(-1));
    document.getElementById('dr-next')?.addEventListener('click', () => stepDarkroomPhoto(1));
    document.getElementById('dr-intro-toggle')?.addEventListener('click', () => {
      const drawer = document.getElementById('dr-intro-drawer');
      const btn = document.getElementById('dr-intro-toggle');
      if (!drawer || !btn) return;
      const next = drawer.hidden;
      drawer.hidden = !next;
      btn.setAttribute('aria-expanded', String(next));
    });
    document.getElementById('dr-zoom-btn')?.addEventListener('click', () => {
      state.darkroomZoomed = !state.darkroomZoomed;
      state.darkroomPanX = 0;
      state.darkroomPanY = 0;
      const imgWrap = document.getElementById('dr-img-wrap');
      if (imgWrap) imgWrap.classList.toggle('is-zoomed', state.darkroomZoomed);
      document.getElementById('dr-zoom-btn')?.setAttribute('aria-pressed', String(state.darkroomZoomed));
      applyDarkroomTransform();
    });
    document.getElementById('dr-fly-study-btn')?.addEventListener('click', () => {
      closeDarkroomViewer();
      onFocusExhibit?.('moyan');
    });

    const imgWrap = document.getElementById('dr-img-wrap');
    if (imgWrap) {
      let panning = false, px = 0, py = 0;
      imgWrap.addEventListener('pointerdown', (e) => {
        if (!state.darkroomZoomed) return;
        panning = true;
        px = e.clientX;
        py = e.clientY;
        imgWrap.setPointerCapture?.(e.pointerId);
      });
      imgWrap.addEventListener('pointermove', (e) => {
        if (!panning || !state.darkroomZoomed) return;
        state.darkroomPanX += e.clientX - px;
        state.darkroomPanY += e.clientY - py;
        px = e.clientX;
        py = e.clientY;
        applyDarkroomTransform();
      });
      const endPan = () => { panning = false; };
      imgWrap.addEventListener('pointerup', endPan);
      imgWrap.addEventListener('pointercancel', endPan);
    }

    initSoundDock();
    initWeatherControl();
    window.addEventListener('keydown', (e) => {
      if (e.shiftKey && e.altKey && (e.key === 'O' || e.key === 'o')) {
        e.preventDefault();
        openOwnerStudioModal('content');
      }
    });
  }

  return {
    showToast,
    openModalFocus,
    closeModalFocus,
    openDarkroomViewer,
    closeDarkroomViewer,
    stepDarkroomPhoto,
    openDossier,
    closeDossier,
    openPoemDossier,
    openLabDossier,
    openAboutDossier,
    openKeepsakeModal,
    openDailyNoteDossier,
    openOwnerStudioModal,
    applyWeatherMode,
    syncSoundscapeScene,
    setAmbientEnabled,
    setAmbientVolume,
    renderExhibitDeck,
    bindModalEvents
  };
}
