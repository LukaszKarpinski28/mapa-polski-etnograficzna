(function () {
    'use strict';

    if (!window.MAP_DATA) {
        const sp = document.getElementById('loading-spinner');
        const lt = document.getElementById('loading-title');
        const ld = document.getElementById('loading-detail');
        if (sp) sp.style.display = 'none';
        if (lt) lt.textContent = 'Nie załadowano pliku danych (data.js)';
        if (ld) ld.textContent = 'Upewnij się, że plik data.js znajduje się w tym samym folderze co index.html.';
        return;
    }

    const {
        WOJ_URLS,
        POW_URLS,
        NEIGHBOR_SOURCES,
        STORAGE_KEY,
        POLAND_BOUNDS,
        AUTHOR_CREDIT_PRINT,
        NEIGHBOR_PAIR_SPECS,
        BALTIC_STATES,
        TERYT_TO_WOJ,
        WOJ_COLORS = {},
        MACROREGIONS,
        STD_REGIONS,
        EXTRA_REGIONS,
        EXTENDED_BASE_NAMES,
        POWIAT_REGION_MAP,
        EXTENDED_COUNTY_OVERRIDES,
        REGION_DETAILS,
        SKANSENY,
        CITY_ZOOM_THRESHOLDS = { tier4: 7.15, tier5: 7.95 },
        CITIES,
        RIVERS,
        MOUNTAINS,
        CONTEXT_LABELS,
        ZABORY,
        ZABORY_BORDERS = [],
        TROJKAT_TRZECH_CESARZY,
        WW2_OUTER_BORDER = [],
        WW2_GG_WEST_BORDER = [],
        WW2_RIBBENTROP_LINE = [],
        WW2_ZONES = [],
        WW2_HISTORICAL_CITIES = [],
        VIEW_PRESETS,
        BUILT_IN_SHEET_TITLES
    } = window.MAP_DATA;

    // Stan globalny aplikacji
    const state = {
        uiMode: 'light',
        theme: 'screen',
        layout: 'fullscreen',
        paper: 'a4',
        orientation: 'landscape',
        printLayout: 'classic',
        subdivisionMode: 'standard',
        cityPreset: 'top30',
        labelPriority: 'miasta',
        sheetTitle: 'Polska — województwa i regiony etnograficzne',
        presetName: 'Moja mapa Polski',
        showEtnoAreas: true,
        showEtnoLabels: true,
        showWojAreas: false,
        showWojBorders: true,
        showWojLabels: true,
        noGrayBg: false,
        showMacroBorders: false,
        showCountyGrid: false,
        showCityDots: true,
        showCityLabels: true,
        autoCitiesOnZoom: true,
        pinnedCities: [],
        showContext: true,
        showRivers: false,
        showRiverCurved: true,
        showMountains: false,
        showGraticule: false,
        showNorthArrow: true,
        showSkanseny: false,
        showSkansenLabels: false,
        showZabory: false,
        showZaboryLabels: true,
        showWw2: false,
        showWw2Labels: true,
        spotlightEnabled: true,
        spotlightRegionId: null,
        spotlightMacroId: null,
        pngQuality: 'standard',
        reassignMode: false,
        wrapLabels: true,
        autoFitLabels: true,
        leaderLines: true,
        autoScaleLabels: true,
        labelEditMode: false,
        showSheetLegend: false,
        cropLegendToView: false,
        opacity: { etno: 82 },
        saturation: { etno: 100 },
        fonts: { global: 100, city: 100, woj: 100, etno: 100 },
        wheelPx: 260,
        customCountyMap: {},
        labelOffsets: {},
        labelStyles: {},
        forcedLabels: [],
        userPins: [],
        quizMode: 'find-region',
        quizSession: 'endless',
        quizBestScore: 0,
        savedView: null,

        // Dane runtime
        geoReady: false,
        geoLoadToken: 0,
        contextLoadToken: 0,
        cachedNeighborGeom: null,
        neighborFetchPromise: null,
        neighborFetchFailed: false,
        neighborFetchToken: 0,
        isDraggingLabel: false,
        pendingLabelsUpdate: false,
        zoomOpacityTimer: null,
        resetArmTimer: null,
        inspUndoArmed: true,
        lastWojData: null,
        lastPowData: null,
        localWoj: null,
        localPow: null,
        neighborSourceLabel: 'Ładowanie…',
        regionItems: [],
        regionNeighbors: new Map(),
        regionTopCities: new Map(),
        countyLayers: [],
        wojItems: [],
        wojFillLayers: [],
        cityDots: [],
        lastCityEffectiveTier: 0,
        searchIndex: [],
        activeSearchIdx: -1,
        lastViewPresetIdx: 0,
        activeCardRegionId: null,
        inspectedLabelKey: null,
        assignedCounty: null,
        hiddenLabelMeta: [],
        riverPaths: RIVERS,
        resetArmed: false,
        undoStack: [],
        quiz: {
            active: false,
            collapsed: false,
            score: 0,
            streak: 0,
            maxStreak: 0,
            questionNum: 0,
            answeredCount: 0,
            correctFirstTry: 0,
            missedRegionIds: [],
            finished: false,
            lastTargetId: null,
            savedEtnoLabels: null,
            savedEtnoAreas: null,
            savedWojAreas: null,
            question: null
        },
        pinMode: {
            active: false,
            editingId: null,
            draftLatLng: null,
            selectedColor: '#dc2626'
        },
        measure: {
            active: false,
            points: [],
            markers: [],
            polyline: null,
            previewLine: null,
            labels: []
        },
        compare: {
            open: false,
            regA: null,
            regB: null
        },
        hoveredCounty: null,
        hoveredWojLayer: null
    };

    const regionById = new Map();

    // Inicjalizacja mapy Leaflet z płynnym zoomem
    if (typeof L === 'undefined') {
        document.getElementById('loading-spinner').style.display = 'none';
        document.getElementById('loading-title').textContent = 'Nie załadowano biblioteki Leaflet.js';
        document.getElementById('loading-detail').textContent = 'Sprawdź dostęp do internetu (CDN unpkg.com) i odśwież stronę.';
        return;
    }

    const map = L.map('map', {
        center: [52.05, 19.35],
        zoom: 6.0,
        minZoom: 4.8,
        maxZoom: 10.5,
        zoomSnap: 0.05,
        zoomDelta: 0.35,
        wheelPxPerZoomLevel: state.wheelPx,
        zoomControl: false,
        attributionControl: false,
        preferCanvas: false,
        maxBounds: [[43, 0], [63, 38]],
        maxBoundsViscosity: 0.85
    });

    // Kolejność warstw (pane) od dołu do góry
    const makePane = (name, z, extra) => {
        const p = map.createPane(name);
        p.style.zIndex = String(z);
        if (extra) Object.assign(p.style, extra);
        return p;
    };
    makePane('contextPane', 200, { pointerEvents: 'none' });
    makePane('baseBgPane', 250);
    const wojFillPaneEl = makePane('wojFillPane', 340, { pointerEvents: 'none' });
    const etnoPaneEl = makePane('etnoPane', 350);
    const zaboryPaneEl = makePane('zaboryPane', 365, { pointerEvents: 'none' });
    const ww2PaneEl = makePane('ww2Pane', 368, { pointerEvents: 'none' });
    makePane('etnoBorderPane', 375, { pointerEvents: 'none' });
    makePane('powiatyPane', 390, { pointerEvents: 'none' });
    makePane('macroBorderPane', 410, { pointerEvents: 'none' });
    makePane('wojPane', 430, { pointerEvents: 'none' });
    makePane('graticulePane', 445, { pointerEvents: 'none' });
    const riverCasingPaneEl = makePane('riverCasingPane', 458, { pointerEvents: 'none' });
    const riverPaneEl = makePane('riverPane', 460, { pointerEvents: 'none' });
    const riverLabelsPaneEl = makePane('riverLabelsPane', 470, { pointerEvents: 'none' });
    makePane('skansenPane', 580);
    makePane('citiesPane', 620);
    makePane('userPinsPane', 630);
    makePane('measurePane', 640, { pointerEvents: 'none' });
    const leaderPaneEl = makePane('leaderPane', 650, { pointerEvents: 'none' });
    const labelsPaneEl = makePane('labelsPane', 660, { pointerEvents: 'none' });
    const labelsOverlayEl = document.getElementById('labels-overlay');
    if (labelsOverlayEl) labelsPaneEl.appendChild(labelsOverlayEl);
    map.getPane('tooltipPane').style.zIndex = '680';
    map.getPane('popupPane').style.zIndex = '760';

    L.Popup.mergeOptions({
        autoPanPaddingTopLeft: L.point(16, 16),
        autoPanPaddingBottomRight: L.point(64, 96)
    });

    // Dedykowane nakładki SVG umieszczone w odpowiednich pane (gwarantują idealny z-index i eksport)
    const svgNS = 'http://www.w3.org/2000/svg';
    const zaborySvg = document.createElementNS(svgNS, 'svg');
    zaborySvg.setAttribute('id', 'zabory-svg');
    zaborySvg.style.cssText = 'position:absolute;overflow:visible;pointer-events:none;';
    zaboryPaneEl.appendChild(zaborySvg);

    const ww2Svg = document.createElementNS(svgNS, 'svg');
    ww2Svg.setAttribute('id', 'ww2-svg');
    ww2Svg.style.cssText = 'position:absolute;overflow:visible;pointer-events:none;';
    ww2PaneEl.appendChild(ww2Svg);

    const riverLabelsSvg = document.createElementNS(svgNS, 'svg');
    riverLabelsSvg.setAttribute('id', 'river-labels-svg');
    riverLabelsSvg.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:xlink', 'http://www.w3.org/1999/xlink');
    riverLabelsSvg.style.cssText = 'position:absolute;overflow:visible;pointer-events:none;';
    riverLabelsPaneEl.appendChild(riverLabelsSvg);

    const leaderSvg = document.createElementNS(svgNS, 'svg');
    leaderSvg.setAttribute('id', 'leader-lines-svg');
    leaderSvg.style.cssText = 'position:absolute;overflow:visible;pointer-events:none;';
    leaderPaneEl.appendChild(leaderSvg);

    function setDynamicOverlayOpacity(val) {
        const labelsEl = document.getElementById('labels-overlay');
        if (labelsEl) labelsEl.style.opacity = val;
        zaborySvg.style.opacity = val;
        ww2Svg.style.opacity = val;
        riverLabelsSvg.style.opacity = val;
        leaderSvg.style.opacity = val;
    }

    // Grupy warstw Leaflet
    const contextLayer = L.layerGroup().addTo(map);
    const graticuleLayer = L.layerGroup();
    const baseBgLayer = L.layerGroup().addTo(map);
    const wojFillGroup = L.layerGroup();
    const etnoGroup = L.layerGroup().addTo(map);
    const etnoBorderGroup = L.layerGroup().addTo(map);
    const powiatyGridLayer = L.layerGroup();
    const macroBorderGroup = L.layerGroup();
    const wojBorderGroup = L.layerGroup().addTo(map);
    const riverLayer = L.layerGroup();
    const skansenLayer = L.layerGroup();
    const citiesLayer = L.layerGroup().addTo(map);
    const userPinsLayer = L.layerGroup().addTo(map);
    const measureLayer = L.layerGroup().addTo(map);
    const cityTierGroups = new Map();
    const pinnedCitiesGroup = L.layerGroup();
    const cityMarkersByName = new Map();
    const validCityNames = new Set(CITIES.map(c => c.name));
    const cityByName = new Map(CITIES.map(c => [c.name, c]));

    // Funkcje pomocnicze (tekst, kolory, geometria)
    function pushUndoSnapshot() {
        const snap = {
            labelOffsets: JSON.parse(JSON.stringify(state.labelOffsets)),
            labelStyles: JSON.parse(JSON.stringify(state.labelStyles)),
            forcedLabels: [...state.forcedLabels],
            customCountyMap: { ...state.customCountyMap }
        };
        state.undoStack.push(snap);
        if (state.undoStack.length > 30) state.undoStack.shift();
        const btn = document.getElementById('btn-undo');
        if (btn) btn.disabled = state.quiz.active || state.undoStack.length === 0;
    }

    function shuffleArray(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function isSheetHeaderOverlay() {
        return state.layout === 'sheet' && state.printLayout === 'classic' && !state.showSheetLegend;
    }

    function isSafeObjectKey(key) {
        return typeof key === 'string' && key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
    }

    function isMobileViewport() {
        return Boolean(window.matchMedia && window.matchMedia('(max-width: 820px)').matches);
    }

    function setSidebarCollapsed(collapsed, shouldRefresh = true) {
        const sidebarEl = document.getElementById('sidebar');
        const collapseBtn = document.getElementById('btn-collapse-sidebar');
        const expandBtn = document.getElementById('btn-expand-sidebar');
        if (!sidebarEl) return;
        closeTransientPopovers();
        sidebarEl.classList.toggle('is-collapsed', collapsed);
        if (expandBtn) {
            expandBtn.classList.toggle('is-visible', collapsed);
            expandBtn.setAttribute('aria-expanded', String(!collapsed));
        }
        if (collapseBtn) collapseBtn.setAttribute('aria-expanded', String(!collapsed));
        if (shouldRefresh) refreshLayoutAndLabels();
    }

    function closeSidebarOnMobile() {
        if (isMobileViewport()) setSidebarCollapsed(true);
    }

    function getRegionCardFitOptions(maxZoom = 8.2) {
        if (!isMobileViewport()) {
            return { padding: [45, 45], maxZoom };
        }
        const mapH = map.getSize().y || window.innerHeight || 640;
        const cardEl = document.getElementById('region-card');
        const cardH = cardEl && cardEl.classList.contains('is-open')
            ? cardEl.offsetHeight
            : Math.round(mapH * 0.44);
        const bottomPad = Math.min(Math.round(mapH * 0.54), Math.max(180, cardH + 20));
        return {
            paddingTopLeft: [20, 56],
            paddingBottomRight: [20, bottomPad],
            maxZoom
        };
    }

    function getQuizFitOptions(maxZoom) {
        const mapH = map.getSize().y || window.innerHeight || 640;
        const qp = document.getElementById('quiz-panel');
        const qh = qp ? qp.offsetHeight : 0;
        const opts = {};
        if (isMobileViewport()) {
            const bottomPad = state.quiz.collapsed
                ? 68
                : Math.min(Math.round(mapH * 0.56), Math.max(150, (qh || 220) + 18));
            opts.paddingTopLeft = [18, 54];
            opts.paddingBottomRight = [18, bottomPad];
        } else {
            const topPad = state.quiz.collapsed
                ? 64
                : Math.min(Math.round(mapH * 0.45), Math.max(120, (qh || 160) + 26));
            opts.paddingTopLeft = [32, topPad];
            opts.paddingBottomRight = [32, 36];
        }
        if (typeof maxZoom === 'number') opts.maxZoom = maxZoom;
        return opts;
    }

    function performUndo() {
        if (state.quiz.active) {
            showToast('Cofanie zmian jest wyłączone podczas quizu.');
            return;
        }
        if (!state.undoStack.length) return;
        const prev = state.undoStack.pop();
        const countyChanged = JSON.stringify(prev.customCountyMap) !== JSON.stringify(state.customCountyMap);
        state.labelOffsets = prev.labelOffsets;
        state.labelStyles = prev.labelStyles;
        state.forcedLabels = Array.isArray(prev.forcedLabels) ? prev.forcedLabels : [];
        state.customCountyMap = prev.customCountyMap;
        state.inspectedLabelKey = null;
        document.getElementById('label-inspector').classList.remove('is-open');
        document.getElementById('county-assign-popover').classList.remove('is-open');
        const btn = document.getElementById('btn-undo');
        if (btn) btn.disabled = state.undoStack.length === 0;
        if (countyChanged) rebuildEtnoDerivedLayers(true);
        else updateLabels();
        scheduleSavePrefs();
        showToast('Cofnięto ostatnią zmianę.');
    }

    function buildGraticule() {
        graticuleLayer.clearLayers();
        const isBw = state.theme === 'print-bw';
        const pureBw = isBw && state.noGrayBg;
        const col = pureBw ? '#000000' : (isBw ? '#4b5563' : '#64748b');
        const style = { pane: 'graticulePane', color: col, weight: pureBw ? 0.5 : 0.65, opacity: pureBw ? 0.55 : (isBw ? 0.36 : 0.28), dashArray: '3, 4', interactive: false };
        for (let lat = 44; lat <= 60; lat += 1) {
            L.polyline([[lat, 6], [lat, 34]], style).addTo(graticuleLayer);
        }
        for (let lng = 6; lng <= 34; lng += 1) {
            L.polyline([[44, lng], [60, lng]], style).addTo(graticuleLayer);
        }
    }

    function renderMacroStats() {
        const el = document.getElementById('macro-stats-body');
        if (!el) return;
        const totalArea = state.regionItems.reduce((acc, r) => acc + r.areaKm2, 0) || 1;
        const rows = MACROREGIONS.map(m => {
            const regs = state.regionItems.filter(r => r.reg.macro === m.id);
            const countiesCount = regs.reduce((acc, r) => acc + r.counties.length, 0);
            const area = regs.reduce((acc, r) => acc + r.areaKm2, 0);
            const pct = (area / totalArea) * 100;
            return `<div style="padding:4px 0;border-bottom:1px solid var(--ui-border);">` +
                `<div style="display:flex;justify-content:space-between;gap:8px;">` +
                `<span style="font-weight:600;color:var(--ui-text);">${escapeHtml(m.name)}</span>` +
                `<span style="white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--ui-muted);">${regs.length} reg. · ${countiesCount} pow. · ${pct.toFixed(1)}%</span>` +
                `</div>` +
                `<div class="macro-stat-bar"><div class="macro-stat-fill" style="width:${Math.max(2, pct).toFixed(1)}%;"></div></div>` +
                `</div>`;
        });
        el.innerHTML = rows.join('');
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function stripDiacritics(str) {
        return String(str || '').toLowerCase()
            .replace(/ł/g, 'l')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }

    function normalizeWojName(raw) {
        return String(raw || '').toLowerCase().trim()
            .replace(/^(?:wojew[óo]dztwo|woj\.?)\s+/i, '')
            .replace(/\s+/g, ' ').trim();
    }

    const COUNTY_ALIASES = {
        'jeleniogórski': 'karkonoski',
        'gorzów wlkp.': 'gorzów wielkopolski',
        'gorzów wlkp': 'gorzów wielkopolski',
        'piotrków tryb.': 'piotrków trybunalski',
        'piotrków tryb': 'piotrków trybunalski'
    };

    function normalizeCountyName(raw) {
        const norm = String(raw || '').toLowerCase().trim()
            .replace(/^(?:(?:m\.?\s*st\.\s*|miasto\s+stołeczne\s+|miasto\s+na\s+prawach\s+powiatu\s+|powiat\s+grodzki\s+|powiat\s+|pow\.\s*|miasto\s+|m\.\s*)+)/i, '')
            .replace(/\s+/g, ' ').trim();
        return COUNTY_ALIASES[norm] || norm;
    }

    function cleanCountyDisplayName(raw) {
        return String(raw || 'Powiat').trim()
            .replace(/^(?:(?:powiat\s+grodzki\s+|powiat\s+|pow\.\s*|m\.?\s*st\.\s*|miasto\s+stołeczne\s+|miasto\s+na\s+prawach\s+powiatu\s+|miasto\s+|m\.\s*)+)/i, '')
            .replace(/\s+/g, ' ').trim() || 'Powiat';
    }

    function getSkansenRegId(skansen) {
        if (state.subdivisionMode === 'extended' && skansen.extRegId && regionById.has(skansen.extRegId)) {
            return skansen.extRegId;
        }
        return skansen.regId;
    }

    function getRegionDetails(regId) {
        return REGION_DETAILS[regId] || { note: 'Tradycyjne granice kulturowe przenikają się w pasach pogranicza.', dress: 'Zróżnicowany folklor lokalny.', cuisine: 'Tradycyjna kuchnia regionalna.' };
    }

    // Przekształcenie nasycenia koloru bezpośrednio w HSL (bez CSS filter, który rasteryzuje SVG przy druku)
    function adjustHexSaturation(hex, satPercent) {
        if (satPercent === 100 || typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
        const clean = hex.slice(1);
        let r = parseInt(clean.slice(0, 2), 16) / 255;
        let g = parseInt(clean.slice(2, 4), 16) / 255;
        let b = parseInt(clean.slice(4, 6), 16) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0, l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
            else if (max === g) h = ((b - r) / d + 2) / 6;
            else h = ((r - g) / d + 4) / 6;
        }
        s = Math.max(0, Math.min(1, s * (satPercent / 100)));
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        };
        if (s === 0) { r = g = b = l; }
        else {
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1 / 3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1 / 3);
        }
        const toHex = x => Math.max(0, Math.min(255, Math.round(x * 255))).toString(16).padStart(2, '0');
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    // Generowanie unikalnych wektorowych wzorów kreskowania SVG (Druk B&W)
    function initSvgPatterns() {
        const defs = document.getElementById('svg-hatch-defs');
        const allIds = [...STD_REGIONS, ...EXTRA_REGIONS].map(r => r.id);
        let html = '';

        // Wzory dla wody (Bałtyk) i zaborów
        html += `<pattern id="pat-baltic-bw" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="16" height="10" fill="#f7f7f7"/><path d="M0,5 Q4,2 8,5 T16,5" fill="none" stroke="#9ca3af" stroke-width="0.65"/></pattern>`;
        html += `<pattern id="pat-zabor-pruski" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="#111" stroke-width="1.3"/></pattern>`;
        html += `<pattern id="pat-zabor-rosyjski" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="9" stroke="#111" stroke-width="1.3"/></pattern>`;
        html += `<pattern id="pat-zabor-austriacki" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.15" fill="#111"/><circle cx="8" cy="8" r="1.15" fill="#111"/></pattern>`;
        html += `<pattern id="pat-ww2-rzesza" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="#111" stroke-width="1.25"/></pattern>`;
        html += `<pattern id="pat-ww2-gg" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.15" fill="#111"/><circle cx="8" cy="8" r="1.15" fill="#111"/></pattern>`;
        html += `<pattern id="pat-ww2-zsrr" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="9" stroke="#111" stroke-width="1.25"/></pattern>`;

        const recipes = [
            (s, w) => `<line x1="0" y1="0" x2="0" y2="${s}" stroke="#111" stroke-width="${w}"/>`,
            (s, w) => `<line x1="0" y1="0" x2="${s}" y2="0" stroke="#111" stroke-width="${w}"/>`,
            (s, w) => `<line x1="0" y1="0" x2="0" y2="${s}" stroke="#111" stroke-width="${w}"/><line x1="0" y1="0" x2="${s}" y2="0" stroke="#111" stroke-width="${w}"/>`,
            (s, w) => `<circle cx="${s / 2}" cy="${s / 2}" r="${Math.max(0.9, w * 1.15)}" fill="#111"/>`,
            (s, w) => `<circle cx="${s * 0.25}" cy="${s * 0.25}" r="${Math.max(0.8, w)}" fill="#111"/><circle cx="${s * 0.75}" cy="${s * 0.75}" r="${Math.max(0.8, w)}" fill="#111"/>`,
            (s, w) => `<path d="M0,${s / 2} L${s / 2},0 L${s},${s / 2} L${s / 2},${s} Z" fill="none" stroke="#111" stroke-width="${w}"/>`,
            (s, w) => `<line x1="0" y1="${s / 2}" x2="${s * 0.6}" y2="${s / 2}" stroke="#111" stroke-width="${w}"/>`,
            (s, w) => `<path d="M0,${s * 0.6} Q${s / 4},${s * 0.2} ${s / 2},${s * 0.6} T${s},${s * 0.6}" fill="none" stroke="#111" stroke-width="${w}"/>`,
            (s, w) => `<path d="M0,0 L${s / 2},${s / 2} L${s},0" fill="none" stroke="#111" stroke-width="${w}"/>`,
            (s, w) => `<rect x="${s * 0.2}" y="${s * 0.2}" width="${s * 0.28}" height="${s * 0.28}" fill="#111"/>`,
            (s, w) => `<line x1="0" y1="${s * 0.3}" x2="${s}" y2="${s * 0.3}" stroke="#111" stroke-width="${w}"/><circle cx="${s / 2}" cy="${s * 0.72}" r="0.9" fill="#111"/>`,
            (s, w) => `<line x1="0" y1="0" x2="${s}" y2="0" stroke="#111" stroke-width="${w}"/><line x1="0" y1="${s / 2}" x2="${s}" y2="${s / 2}" stroke="#111" stroke-width="${w}"/><line x1="${s / 2}" y1="0" x2="${s / 2}" y2="${s / 2}" stroke="#111" stroke-width="${w}"/><line x1="0" y1="${s / 2}" x2="0" y2="${s}" stroke="#111" stroke-width="${w}"/>`
        ];
        const angles = [0, 30, 60, 15, 75, 45];
        const sizes = [6, 8, 10, 12];
        const grays = state.noGrayBg ? ['#ffffff'] : ['#ffffff', '#fafafa', '#f3f4f6', '#eceff1'];

        allIds.forEach((id, idx) => {
            const recipe = recipes[idx % recipes.length];
            const groupIdx = Math.floor(idx / recipes.length);
            const ang = angles[groupIdx % angles.length];
            const size = sizes[(idx + groupIdx) % sizes.length];
            const sw = ((idx + groupIdx) % 3 === 0) ? 1.05 : 0.75;
            const bg = grays[(idx + groupIdx) % grays.length];
            html += `<pattern id="pat-reg-${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(${ang})">` +
                `<rect width="${size}" height="${size}" fill="${bg}"/>${recipe(size, sw)}</pattern>`;
        });

        // 16 wektorowych wzorów kreskowania dla kolorowanych województw w trybie Druk B&W
        const wojEntries = Object.values(WOJ_COLORS);
        wojEntries.forEach((wSpec, idx) => {
            const recipe = recipes[idx % recipes.length];
            const ang = angles[Math.floor(idx / 3) % angles.length];
            const size = sizes[(idx + 1) % sizes.length];
            const sw = idx % 2 === 0 ? 0.95 : 0.75;
            const bg = grays[idx % grays.length];
            html += `<pattern id="pat-woj-${wSpec.slug}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(${ang})">` +
                `<rect width="${size}" height="${size}" fill="${bg}"/>${recipe(size, sw)}</pattern>`;
        });

        defs.innerHTML = html;
    }

    // Geometria: ray-casting, centroid, powierzchnia sferyczna km²
    function pointInRing(x, y, ring) {
        let inside = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const xi = ring[i][0], yi = ring[i][1];
            const xj = ring[j][0], yj = ring[j][1];
            const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    }

    function pointInPolygonCoords(x, y, rings) {
        if (!rings || !rings.length || !pointInRing(x, y, rings[0])) return false;
        for (let i = 1; i < rings.length; i++) if (pointInRing(x, y, rings[i])) return false;
        return true;
    }

    function pointInGeom(x, y, geom) {
        if (!geom) return false;
        if (geom.type === 'Polygon') return pointInPolygonCoords(x, y, geom.coordinates);
        if (geom.type === 'MultiPolygon') {
            for (const poly of geom.coordinates) if (pointInPolygonCoords(x, y, poly)) return true;
        }
        return false;
    }

    function getRingAreaKm2(ring) {
        if (!ring || ring.length < 3) return 0;
        const R = 6371.0088;
        let sum = 0;
        const len = ring.length;
        const closed = ring[0][0] === ring[len - 1][0] && ring[0][1] === ring[len - 1][1];
        const count = closed ? len - 1 : len;
        for (let i = 0; i < count; i++) {
            const [lon1, lat1] = ring[i];
            const [lon2, lat2] = ring[(i + 1) % len];
            sum += ((lon2 - lon1) * Math.PI / 180) * (2 + Math.sin(lat1 * Math.PI / 180) + Math.sin(lat2 * Math.PI / 180));
        }
        return Math.abs(sum * R * R / 2);
    }

    function calcGeomAreaKm2(geom) {
        if (!geom) return 0;
        const polyArea = rings => {
            let a = getRingAreaKm2(rings[0] || []);
            for (let i = 1; i < rings.length; i++) a -= getRingAreaKm2(rings[i]);
            return Math.max(0, a);
        };
        if (geom.type === 'Polygon') return polyArea(geom.coordinates);
        if (geom.type === 'MultiPolygon') return geom.coordinates.reduce((acc, p) => acc + polyArea(p), 0);
        return 0;
    }

    function getLargestRing(geom) {
        let best = null, bestA = -1;
        const check = rings => {
            if (!rings || !rings[0]) return;
            const a = getRingAreaKm2(rings[0]);
            if (a > bestA) { bestA = a; best = rings[0]; }
        };
        if (geom.type === 'Polygon') check(geom.coordinates);
        else if (geom.type === 'MultiPolygon') geom.coordinates.forEach(check);
        return best;
    }

    function getApproxCentroid(ring) {
        let sx = 0, sy = 0, n = 0;
        const step = Math.max(1, Math.floor(ring.length / 40));
        for (let i = 0; i < ring.length; i += step) { sx += ring[i][0]; sy += ring[i][1]; n++; }
        return n ? { lng: sx / n, lat: sy / n } : { lng: 19, lat: 52 };
    }

    function getGuaranteedInteriorPoint(geom, bounds) {
        const largestRing = getLargestRing(geom);
        const approx = largestRing ? getApproxCentroid(largestRing) : bounds.getCenter();
        if (pointInGeom(approx.lng, approx.lat, geom)) return approx;

        const center = bounds.getCenter();
        if (pointInGeom(center.lng, center.lat, geom)) return { lat: center.lat, lng: center.lng };

        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        const steps = 9;
        let bestPt = null;
        let bestDist = Infinity;
        for (let r = 1; r < steps; r++) {
            const lat = sw.lat + ((ne.lat - sw.lat) * r) / steps;
            for (let c = 1; c < steps; c++) {
                const lng = sw.lng + ((ne.lng - sw.lng) * c) / steps;
                if (!pointInGeom(lng, lat, geom)) continue;
                const d = Math.hypot(lng - center.lng, lat - center.lat);
                if (d < bestDist) {
                    bestDist = d;
                    bestPt = { lat, lng };
                }
            }
        }
        return bestPt || approx;
    }

    const VALID_WOJ_NAMES = new Set(Object.values(TERYT_TO_WOJ));

    function pointToSegmentDistSq(px, py, ax, ay, bx, by, cosLat) {
        const dx = (bx - ax) * cosLat;
        const dy = by - ay;
        const lenSq = dx * dx + dy * dy;
        let t = 0;
        if (lenSq > 0) {
            t = (((px - ax) * cosLat) * dx + (py - ay) * dy) / lenSq;
            t = Math.max(0, Math.min(1, t));
        }
        const cx = (ax + t * (bx - ax) - px) * cosLat;
        const cy = ay + t * (by - ay) - py;
        return cx * cx + cy * cy;
    }

    function minDistSqToGeom(lng, lat, geom) {
        if (!geom) return Infinity;
        const cosLat = Math.cos(lat * Math.PI / 180);
        const polys = geom.type === 'Polygon' ? [geom.coordinates] : (geom.type === 'MultiPolygon' ? geom.coordinates : []);
        let best = Infinity;
        for (const poly of polys) {
            const ring = poly[0];
            if (!ring || ring.length < 2) continue;
            for (let i = 0; i < ring.length; i++) {
                const a = ring[i];
                const b = ring[(i + 1) % ring.length];
                const d2 = pointToSegmentDistSq(lng, lat, a[0], a[1], b[0], b[1], cosLat);
                if (d2 < best) best = d2;
            }
        }
        return best;
    }

    function findVoivodeshipForPoint(lat, lng, feature, bounds) {
        // Sprawdzamy jawne pola nazwy województwa oraz kody TERYT/TERC (nigdy sekwencyjne properties.id / feature.id)
        const props = feature?.properties || {};
        const wojNameCandidates = [props.wojewodztwo, props.WOJEWODZTWO, props.woj, props.WOJ];
        for (const rawWoj of wojNameCandidates) {
            if (typeof rawWoj !== 'string' || !rawWoj.trim()) continue;
            const normWoj = normalizeWojName(rawWoj);
            if (VALID_WOJ_NAMES.has(normWoj)) return normWoj;
        }
        const terytCandidates = [
            props.JPT_KOD_JE, props.jpt_kod_je,
            props.TERYT, props.teryt,
            props.TERC, props.terc, props.kod_terc,
            props.KOD, props.kod, props.kod_teryt
        ];
        for (const rawProp of terytCandidates) {
            if (rawProp === undefined || rawProp === null) continue;
            const rawCode = String(rawProp).trim();
            if (/^\d{3,4}$/.test(rawCode)) {
                const padded = rawCode.padStart(4, '0');
                if (TERYT_TO_WOJ[padded.slice(0, 2)]) return TERYT_TO_WOJ[padded.slice(0, 2)];
            } else if (/^\d{6,7}$/.test(rawCode)) {
                const padded = rawCode.padStart(7, '0');
                if (TERYT_TO_WOJ[padded.slice(0, 2)]) return TERYT_TO_WOJ[padded.slice(0, 2)];
            }
        }
        if (state.lastWojData && feature?.geometry) {
            const probes = [];
            const primaryProbe = bounds ? getGuaranteedInteriorPoint(feature.geometry, bounds) : { lat, lng };
            probes.push(primaryProbe);
            if (bounds) {
                const center = bounds.getCenter();
                if (pointInGeom(center.lng, center.lat, feature.geometry)) probes.push({ lat: center.lat, lng: center.lng });
                const sw = bounds.getSouthWest();
                const ne = bounds.getNorthEast();
                for (let r = 1; r <= 4; r++) {
                    const pLat = sw.lat + ((ne.lat - sw.lat) * r) / 5;
                    for (let c = 1; c <= 4; c++) {
                        const pLng = sw.lng + ((ne.lng - sw.lng) * c) / 5;
                        if (pointInGeom(pLng, pLat, feature.geometry)) probes.push({ lat: pLat, lng: pLng });
                    }
                }
            }
            for (const pt of probes) {
                for (const wf of state.lastWojData.features) {
                    if (pointInGeom(pt.lng, pt.lat, wf.geometry)) {
                        const raw = wf.properties?.nazwa || wf.properties?.JPT_NAZWA_ || wf.properties?.name || wf.properties?.NAZWA || '';
                        return normalizeWojName(raw);
                    }
                }
            }
            // Fallback brzegowy: odległość do najbliższego wierzchołka granicy województwa
            let nearestWoj = '';
            let bestDistSq = Infinity;
            for (const wf of state.lastWojData.features) {
                const d2 = minDistSqToGeom(primaryProbe.lng, primaryProbe.lat, wf.geometry);
                if (d2 < bestDistSq) {
                    bestDistSq = d2;
                    const raw = wf.properties?.nazwa || wf.properties?.JPT_NAZWA_ || wf.properties?.name || wf.properties?.NAZWA || '';
                    nearestWoj = normalizeWojName(raw);
                }
            }
            if (nearestWoj) return nearestWoj;
        }
        return '';
    }

    // Zszywanie luźnych odcinków granic zewnętrznych w ciągłe polilinie
    function extractExternalEdges(featureGroupArr) {
        const coordKey = (lng, lat) => `${lng.toFixed(4)},${lat.toFixed(4)}`;
        const edgeMap = new Map();
        const addGeom = geom => {
            const polys = geom.type === 'Polygon' ? [geom.coordinates] : (geom.type === 'MultiPolygon' ? geom.coordinates : []);
            for (const poly of polys) {
                for (const ring of poly) {
                    const len = ring.length;
                    if (len < 2) continue;
                    const closed = ring[0][0] === ring[len - 1][0] && ring[0][1] === ring[len - 1][1];
                    const count = closed ? len - 1 : len;
                    for (let i = 0; i < count; i++) {
                        const a = ring[i], b = ring[(i + 1) % len];
                        const ka = coordKey(a[0], a[1]), kb = coordKey(b[0], b[1]);
                        if (ka === kb) continue;
                        const ek = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
                        const entry = edgeMap.get(ek);
                        if (entry) entry.count++;
                        else edgeMap.set(ek, { a: [a[1], a[0]], b: [b[1], b[0]], ka, kb, count: 1 });
                    }
                }
            }
        };
        for (const c of featureGroupArr) addGeom(c.feature.geometry);
        const ext = [];
        for (const e of edgeMap.values()) if (e.count === 1) ext.push(e);
        return ext;
    }

    function stitchSegmentsToPolylines(edges) {
        const adj = new Map();
        const pushAdj = (k, idx) => {
            if (!adj.has(k)) adj.set(k, []);
            adj.get(k).push(idx);
        };
        edges.forEach((e, idx) => { pushAdj(e.ka, idx); pushAdj(e.kb, idx); });
        const used = new Uint8Array(edges.length);
        const polylines = [];
        for (let i = 0; i < edges.length; i++) {
            if (used[i]) continue;
            used[i] = 1;
            const pts = [edges[i].a, edges[i].b];
            let headKey = edges[i].ka, tailKey = edges[i].kb;
            let extended = true;
            while (extended) {
                extended = false;
                const tailList = adj.get(tailKey) || [];
                for (const ni of tailList) {
                    if (used[ni]) continue;
                    used[ni] = 1;
                    const ne = edges[ni];
                    if (ne.ka === tailKey) { pts.push(ne.b); tailKey = ne.kb; }
                    else { pts.push(ne.a); tailKey = ne.ka; }
                    extended = true;
                    break;
                }
            }
            extended = true;
            while (extended) {
                extended = false;
                const headList = adj.get(headKey) || [];
                for (const ni of headList) {
                    if (used[ni]) continue;
                    used[ni] = 1;
                    const ne = edges[ni];
                    if (ne.kb === headKey) { pts.unshift(ne.a); headKey = ne.ka; }
                    else { pts.unshift(ne.b); headKey = ne.kb; }
                    extended = true;
                    break;
                }
            }
            if (pts.length >= 2) polylines.push(pts);
        }
        return polylines;
    }

    // Raster odległości (pole of inaccessibility) do naturalnego kotwiczenia etykiet
    function buildAreaRaster(geoms, bounds) {
        const sw = bounds.getSouthWest(), ne = bounds.getNorthEast();
        const minLng = sw.lng, maxLng = ne.lng, minLat = sw.lat, maxLat = ne.lat;
        const dLng = Math.max(0.01, maxLng - minLng), dLat = Math.max(0.01, maxLat - minLat);
        const cols = 38, rows = 38;
        const cosLat = Math.cos(52 * Math.PI / 180);
        const stepX = (dLng / cols) * cosLat;
        const stepY = dLat / rows;
        const inside = new Uint8Array(cols * rows);
        const dist = new Float32Array(cols * rows);

        // Wstępne wyznaczenie bbox dla każdego poligonu (kilkukrotnie przyspiesza rasteryzację)
        const polyEntries = [];
        for (let g = 0; g < geoms.length; g++) {
            const geom = geoms[g];
            if (!geom) continue;
            const polys = geom.type === 'Polygon' ? [geom.coordinates] : (geom.type === 'MultiPolygon' ? geom.coordinates : []);
            for (const rings of polys) {
                const outer = rings && rings[0];
                if (!outer || !outer.length) continue;
                let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
                for (let i = 0; i < outer.length; i++) {
                    const x = outer[i][0], y = outer[i][1];
                    if (x < pMinX) pMinX = x;
                    if (x > pMaxX) pMaxX = x;
                    if (y < pMinY) pMinY = y;
                    if (y > pMaxY) pMaxY = y;
                }
                polyEntries.push({ rings, pMinX, pMinY, pMaxX, pMaxY });
            }
        }

        for (let r = 0; r < rows; r++) {
            const lat = maxLat - (r + 0.5) * (dLat / rows);
            for (let c = 0; c < cols; c++) {
                const lng = minLng + (c + 0.5) * (dLng / cols);
                let ok = false;
                for (let p = 0; p < polyEntries.length; p++) {
                    const pe = polyEntries[p];
                    if (lng < pe.pMinX || lng > pe.pMaxX || lat < pe.pMinY || lat > pe.pMaxY) continue;
                    if (pointInPolygonCoords(lng, lat, pe.rings)) { ok = true; break; }
                }
                if (ok) { inside[r * cols + c] = 1; dist[r * cols + c] = 1e6; }
            }
        }
        // Dwukrotny chamfer distance transform
        const diag = Math.hypot(stepX, stepY);
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const i = r * cols + c;
                if (!inside[i]) continue;
                if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) { dist[i] = Math.min(stepX, stepY) * 0.5; continue; }
                let v = dist[i];
                v = Math.min(v, dist[(r - 1) * cols + c] + stepY);
                v = Math.min(v, dist[r * cols + (c - 1)] + stepX);
                v = Math.min(v, dist[(r - 1) * cols + (c - 1)] + diag);
                v = Math.min(v, dist[(r - 1) * cols + (c + 1)] + diag);
                dist[i] = v;
            }
        }
        for (let r = rows - 1; r >= 0; r--) {
            for (let c = cols - 1; c >= 0; c--) {
                const i = r * cols + c;
                if (!inside[i]) continue;
                let v = dist[i];
                if (r < rows - 1) v = Math.min(v, dist[(r + 1) * cols + c] + stepY);
                if (c < cols - 1) v = Math.min(v, dist[r * cols + (c + 1)] + stepX);
                if (r < rows - 1 && c < cols - 1) v = Math.min(v, dist[(r + 1) * cols + (c + 1)] + diag);
                if (r < rows - 1 && c > 0) v = Math.min(v, dist[(r + 1) * cols + (c - 1)] + diag);
                dist[i] = v;
            }
        }
        const cells = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const i = r * cols + c;
                if (inside[i]) {
                    const val = dist[i];
                    const lat = maxLat - (r + 0.5) * (dLat / rows);
                    const lng = minLng + (c + 0.5) * (dLng / cols);
                    cells.push({ lat, lng, val });
                }
            }
        }
        cells.sort((a, b) => b.val - a.val);
        const anchors = [];
        const minSep = Math.max(dLng * cosLat, dLat) * 0.11;
        for (const cl of cells) {
            if (anchors.length >= 10) break;
            const far = anchors.every(a => Math.hypot((a.lng - cl.lng) * cosLat, a.lat - cl.lat) >= minSep);
            if (far) anchors.push({ lat: cl.lat, lng: cl.lng, depth: cl.val });
        }
        if (!anchors.length) {
            const ctr = bounds.getCenter();
            anchors.push({ lat: ctr.lat, lng: ctr.lng, depth: 0 });
        }
        return { minLng, maxLng, minLat, maxLat, dLng, dLat, cols, rows, inside, dist, anchors };
    }

    function isPointInRaster(raster, lat, lng) {
        if (!raster || !raster.dLng || !raster.dLat) return false;
        const c = Math.floor((lng - raster.minLng) / raster.dLng * raster.cols);
        const r = Math.floor((raster.maxLat - lat) / raster.dLat * raster.rows);
        if (c < 0 || r < 0 || c >= raster.cols || r >= raster.rows) return false;
        return raster.inside[r * raster.cols + c] === 1;
    }

    // Budowa listy aktywnych regionów (podstawowy / rozszerzony)
    function rebuildActiveRegions() {
        const isExt = state.subdivisionMode === 'extended';
        const baseList = STD_REGIONS.map(r => (isExt && EXTENDED_BASE_NAMES[r.id]) ? { ...r, name: EXTENDED_BASE_NAMES[r.id] } : r);
        const list = isExt ? [...baseList, ...EXTRA_REGIONS] : baseList;
        regionById.clear();
        for (const r of list) regionById.set(r.id, r);
        const btnStd = document.getElementById('btn-sub-std');
        const btnExt = document.getElementById('btn-sub-ext');
        if (btnStd) btnStd.textContent = `Podstawowy (${STD_REGIONS.length})`;
        if (btnExt) btnExt.textContent = `Rozszerzony (${STD_REGIONS.length + EXTRA_REGIONS.length})`;
        return list;
    }

    const UNIQUE_COUNTY_KEY_BY_NAME = (() => {
        const counts = new Map();
        const keyMap = new Map();
        for (const fullKey of Object.keys(POWIAT_REGION_MAP)) {
            const sep = fullKey.indexOf('|');
            if (sep < 0) continue;
            const cName = fullKey.slice(sep + 1);
            counts.set(cName, (counts.get(cName) || 0) + 1);
            keyMap.set(cName, fullKey);
        }
        const unique = new Map();
        for (const [cName, cnt] of counts.entries()) {
            if (cnt === 1) unique.set(cName, keyMap.get(cName));
        }
        return unique;
    })();

    function resolveDefaultCountyRegionId(countyKey, countyNorm) {
        if (state.subdivisionMode === 'extended' && EXTENDED_COUNTY_OVERRIDES[countyKey]) {
            return EXTENDED_COUNTY_OVERRIDES[countyKey];
        }
        if (POWIAT_REGION_MAP[countyKey]) return POWIAT_REGION_MAP[countyKey];
        // Bezpieczny fallback bez województwa wyłącznie dla nazw unikalnych w skali Polski
        const uniqueFullKey = UNIQUE_COUNTY_KEY_BY_NAME.get(countyNorm);
        if (uniqueFullKey) {
            if (state.subdivisionMode === 'extended' && EXTENDED_COUNTY_OVERRIDES[uniqueFullKey]) {
                return EXTENDED_COUNTY_OVERRIDES[uniqueFullKey];
            }
            return POWIAT_REGION_MAP[uniqueFullKey] || null;
        }
        return null;
    }

    function resolveCountyRegionId(countyKey, countyNorm) {
        const custom = state.customCountyMap[countyKey];
        if (custom && regionById.has(custom)) return custom;
        return resolveDefaultCountyRegionId(countyKey, countyNorm);
    }

    // Style i kolory powiatów oraz województw
    function getRegionFillPaint(reg) {
        if (!reg) return state.noGrayBg ? '#ffffff' : '#d1d5db';
        if (state.theme === 'print-bw') return `url(#pat-reg-${reg.id})`;
        const baseHex = state.theme === 'print-color' ? reg.printColor : reg.color;
        return adjustHexSaturation(baseHex, state.saturation.etno);
    }

    function getWojFillPaint(wojId) {
        const spec = WOJ_COLORS[wojId];
        if (!spec) return state.noGrayBg ? '#ffffff' : '#d1d5db';
        if (state.theme === 'print-bw') return `url(#pat-woj-${spec.slug})`;
        const baseHex = state.theme === 'print-color' ? spec.printColor : spec.color;
        return adjustHexSaturation(baseHex, state.saturation.etno);
    }

    function formatWojDisplayName(wojId) {
        if (!wojId) return 'Województwo';
        return wojId.charAt(0).toLocaleUpperCase('pl-PL') + wojId.slice(1);
    }

    function createWojSwatchMarkup(wojId, w, h) {
        const fill = getWojFillPaint(wojId);
        return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;flex-shrink:0;border-radius:2px;">` +
            `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="1.5" fill="${fill}" stroke="#334155" stroke-width="0.9"/></svg>`;
    }

    function getCountyStyle(countyObj) {
        const isBw = state.theme === 'print-bw';
        const reg = countyObj.reg;
        let fillOpacity = 1;
        if (state.quiz.active && state.quiz.question?.type === 'identify-county' && countyObj.countyKey === state.quiz.question.targetCountyKey) {
            return {
                fillColor: isBw ? '#111111' : '#f59e0b',
                fillOpacity: 1,
                color: '#000000',
                weight: 2.4,
                opacity: 1,
                lineJoin: 'round'
            };
        }
        if (state.quiz.active && state.quiz.question?.solved && (state.quiz.question?.type === 'find-region' || state.quiz.question?.type === 'culture-trivia') && countyObj.regId === state.quiz.question.targetRegId) {
            return {
                fillColor: isBw ? (reg ? `url(#pat-reg-${reg.id})` : '#e5e7eb') : '#22c55e',
                fillOpacity: 1,
                color: isBw ? '#000000' : '#14532d',
                weight: isBw ? 2.4 : 1.8,
                opacity: 1,
                lineJoin: 'round'
            };
        }
        if (state.compare.open && !state.quiz.active && (state.compare.regA || state.compare.regB)) {
            const isCompared = countyObj.regId === state.compare.regA || countyObj.regId === state.compare.regB;
            if (!isCompared) fillOpacity = 0.22;
        } else if (state.spotlightEnabled && state.spotlightMacroId && !state.quiz.active) {
            if (!countyObj.reg || countyObj.reg.macro !== state.spotlightMacroId) fillOpacity = 0.22;
        } else if (state.spotlightEnabled && state.spotlightRegionId && !state.quiz.active) {
            if (countyObj.regId !== state.spotlightRegionId) fillOpacity = 0.24;
        }
        if (isBw) {
            return {
                fillColor: reg ? `url(#pat-reg-${reg.id})` : (state.noGrayBg ? '#ffffff' : '#e5e7eb'),
                fillOpacity,
                color: state.noGrayBg ? '#ffffff' : '#d1d5db',
                weight: state.noGrayBg ? 0 : 0.4,
                opacity: state.noGrayBg ? 0 : 0.28,
                lineJoin: 'round'
            };
        }
        const fillHex = getRegionFillPaint(reg);
        return {
            fillColor: fillHex,
            fillOpacity,
            color: fillHex,
            weight: 1.35,
            opacity: fillOpacity,
            lineJoin: 'round'
        };
    }

    function applyRegionColors() {
        const isBw = state.theme === 'print-bw';
        const pureBw = isBw && state.noGrayBg;
        // w quizie trzymamy min 35% krycia zeby bylo widac podswietlony powiat
        const rawOp = state.opacity.etno / 100;
        etnoPaneEl.style.opacity = isBw ? '1' : String(state.quiz.active ? Math.max(0.35, rawOp) : rawOp);
        wojFillPaneEl.style.opacity = isBw ? '1' : String(rawOp);
        baseBgLayer.eachLayer(l => {
            if (l.setStyle) l.setStyle({ fillColor: (isBw || state.noGrayBg) ? '#ffffff' : '#efefef' });
        });
        for (const wf of state.wojFillLayers) {
            const paint = getWojFillPaint(wf.id);
            if (isBw) {
                wf.layer.setStyle({ fillColor: paint, fillOpacity: 1, stroke: false });
            } else {
                wf.layer.setStyle({ fillColor: paint, fillOpacity: 1, stroke: true, color: paint, weight: 0.85, opacity: 1, lineJoin: 'round' });
            }
        }
        for (const c of state.countyLayers) {
            c.layer.setStyle(getCountyStyle(c));
            const isQuizHighlighted = state.quiz.active && (
                (state.quiz.question?.type === 'identify-county' && c.countyKey === state.quiz.question.targetCountyKey) ||
                (state.quiz.question?.solved && (state.quiz.question?.type === 'find-region' || state.quiz.question?.type === 'culture-trivia') && c.regId === state.quiz.question.targetRegId)
            );
            if (isQuizHighlighted && c.layer.bringToFront) c.layer.bringToFront();
        }
        // Odświeżenie obrysów regionów i województw
        etnoBorderGroup.eachLayer(l => {
            if (l.setStyle) {
                l.setStyle({
                    color: isBw ? '#111111' : (state.theme === 'print-color' ? '#334155' : '#1e293b'),
                    weight: isBw ? 1.55 : 1.15,
                    dashArray: isBw ? '4, 3' : '5, 4',
                    opacity: isBw ? 0.95 : 0.72
                });
            }
        });
        macroBorderGroup.eachLayer(l => {
            if (l.setStyle) {
                l.setStyle({
                    color: isBw ? '#000000' : '#0f172a',
                    weight: isBw ? 2.6 : 2.3,
                    opacity: 0.9
                });
            }
        });
        wojBorderGroup.eachLayer(l => {
            if (l.setStyle) {
                l.setStyle({
                    color: isBw ? '#000000' : (state.theme === 'print-color' ? '#111111' : '#0f172a'),
                    weight: isBw ? 2.1 : 1.85,
                    opacity: 0.92
                });
            }
        });
        powiatyGridLayer.eachLayer(l => {
            if (l.setStyle) {
                l.setStyle({
                    color: pureBw ? '#000000' : (isBw ? '#222222' : '#475569'),
                    weight: isBw ? 0.5 : 0.45,
                    opacity: pureBw ? 0.65 : (isBw ? 0.5 : 0.42)
                });
            }
        });
    }

    function createSwatchMarkup(reg, w, h) {
        const isBw = state.theme === 'print-bw';
        const fill = isBw ? `url(#pat-reg-${reg.id})` : getRegionFillPaint(reg);
        return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;flex-shrink:0;border-radius:2px;">` +
            `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="1.5" fill="${fill}" stroke="#334155" stroke-width="0.9"/></svg>`;
    }

    // Budowanie danych pochodnych po wczytaniu lub zmianie przypisania powiatów
    function rebuildEtnoDerivedLayers(preserveCard) {
        map.closePopup();
        const activeRegs = rebuildActiveRegions();
        const regBuckets = new Map();
        const macroBuckets = new Map();
        for (const r of activeRegs) regBuckets.set(r.id, []);
        for (const m of MACROREGIONS) macroBuckets.set(m.id, []);

        let unassigned = [];
        for (const c of state.countyLayers) {
            const regId = resolveCountyRegionId(c.countyKey, c.countyNorm);
            const reg = regId ? regionById.get(regId) : null;
            c.regId = regId;
            c.reg = reg;
            if (reg) {
                regBuckets.get(reg.id).push(c);
                macroBuckets.get(reg.macro)?.push(c);
            } else {
                unassigned.push(`${c.wojNorm || '?'}: ${c.rawName}`);
            }
        }

        // Zewnętrzne granice regionów (zszyte w ciągłe polilinie)
        etnoBorderGroup.clearLayers();
        state.regionItems = [];
        for (const reg of activeRegs) {
            const group = regBuckets.get(reg.id);
            if (!group || !group.length) continue;
            const extEdges = extractExternalEdges(group);
            const polylines = stitchSegmentsToPolylines(extEdges);
            for (const pts of polylines) {
                L.polyline(pts, {
                    pane: 'etnoBorderPane',
                    color: '#1e293b',
                    weight: 1.15,
                    dashArray: '5, 4',
                    opacity: 0.72,
                    interactive: false
                }).addTo(etnoBorderGroup);
            }
            const bounds = L.latLngBounds([]);
            let areaKm2 = 0;
            const geoms = [];
            for (const c of group) {
                bounds.extend(c.bounds);
                areaKm2 += c.areaKm2;
                geoms.push(c.feature.geometry);
            }
            const raster = buildAreaRaster(geoms, bounds);
            state.regionItems.push({ id: reg.id, reg, name: reg.name, counties: group, bounds, areaKm2, raster });
        }

        // Grubsze granice 6 makroregionów
        macroBorderGroup.clearLayers();
        for (const m of MACROREGIONS) {
            const group = macroBuckets.get(m.id);
            if (!group || !group.length) continue;
            const mEdges = extractExternalEdges(group);
            const mPolys = stitchSegmentsToPolylines(mEdges);
            for (const pts of mPolys) {
                L.polyline(pts, {
                    pane: 'macroBorderPane',
                    color: '#0f172a',
                    weight: 2.3,
                    opacity: 0.9,
                    interactive: false
                }).addTo(macroBorderGroup);
            }
        }

        // Diagnostyka w panelu bocznym
        const diagWoj = document.getElementById('diag-woj');
        const diagPow = document.getElementById('diag-pow');
        const diagUn = document.getElementById('diag-unassigned');
        if (diagWoj) diagWoj.textContent = `Województwa: ${state.wojItems.length}`;
        if (diagPow) diagPow.textContent = `Powiaty: ${state.countyLayers.length}`;
        if (diagUn) {
            diagUn.textContent = `Nieprzypisane powiaty: ${unassigned.length}`;
            diagUn.style.color = unassigned.length ? '#b91c1c' : '#15803d';
            if (unassigned.length) console.warn('Nieprzypisane powiaty:', unassigned);
        }

        const activeRegionIds = new Set(state.regionItems.map(r => r.id));
        if (state.spotlightRegionId && !activeRegionIds.has(state.spotlightRegionId)) {
            state.spotlightRegionId = null;
            if (!state.spotlightMacroId) document.getElementById('spotlight-banner').classList.remove('is-open');
        }

        // Wyznaczenie sąsiedztwa topologicznego regionów i największych miast w każdym regionie
        computeRegionIntelligence();

        updateCustomAssignUI();
        updateSheetSubtitle();
        refreshCountyTooltipsForQuiz();
        applyRegionColors();
        rebuildSearchIndex();
        renderLegendsAndSyncMapSize();
        renderMacroStats();
        if (state.compare.open) renderComparePanel();
        if (preserveCard && state.activeCardRegionId && activeRegionIds.has(state.activeCardRegionId)) {
            openRegionCard(state.activeCardRegionId);
        } else if (state.activeCardRegionId) {
            closeRegionCard();
        }

        scheduleLabelsUpdate();
    }

    // Automatyczne wyznaczanie topologii sąsiedztwa regionów oraz przypisania miast (z bazy 218 miast)
    function computeRegionIntelligence() {
        const neighbors = new Map();
        const topCities = new Map();
        for (const ri of state.regionItems) {
            neighbors.set(ri.id, new Set());
            topCities.set(ri.id, []);
        }

        // 1. Sąsiedztwo po wspólnych krawędziach powiatów
        const coordKey = (lng, lat) => `${lng.toFixed(4)},${lat.toFixed(4)}`;
        const edgeOwners = new Map();
        for (const c of state.countyLayers) {
            if (!c.regId || !neighbors.has(c.regId)) continue;
            const geom = c.feature?.geometry;
            if (!geom) continue;
            const polys = geom.type === 'Polygon' ? [geom.coordinates] : (geom.type === 'MultiPolygon' ? geom.coordinates : []);
            for (const poly of polys) {
                for (const ring of poly) {
                    const len = ring.length;
                    if (len < 2) continue;
                    const closed = ring[0][0] === ring[len - 1][0] && ring[0][1] === ring[len - 1][1];
                    const count = closed ? len - 1 : len;
                    for (let i = 0; i < count; i++) {
                        const a = ring[i], b = ring[(i + 1) % len];
                        const ka = coordKey(a[0], a[1]), kb = coordKey(b[0], b[1]);
                        if (ka === kb) continue;
                        const ek = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
                        const prevReg = edgeOwners.get(ek);
                        if (!prevReg) {
                            edgeOwners.set(ek, c.regId);
                        } else if (prevReg !== c.regId) {
                            neighbors.get(prevReg)?.add(c.regId);
                            neighbors.get(c.regId)?.add(prevReg);
                        }
                    }
                }
            }
        }

        // 2. Największe miasta leżące w granicach regionu (wg współrzędnych i poligonów powiatów)
        const sortedCities = CITIES.slice().sort((a, b) => (b.popNum || 0) - (a.popNum || 0));
        for (const ct of sortedCities) {
            let matchedRegId = null;
            for (const c of state.countyLayers) {
                if (!c.regId || !c.bounds.contains([ct.lat, ct.lng])) continue;
                if (pointInGeom(ct.lng, ct.lat, c.feature.geometry)) {
                    matchedRegId = c.regId;
                    break;
                }
            }
            if (matchedRegId && topCities.has(matchedRegId)) {
                const arr = topCities.get(matchedRegId);
                if (arr.length < 6) arr.push(ct);
            }
        }

        state.regionNeighbors = neighbors;
        state.regionTopCities = topCities;
    }

    function isPointInPoland(lat, lng) {
        if (!state.lastWojData) return false;
        if (lat < 48.95 || lat > 54.92 || lng < 14.05 || lng > 24.22) return false;
        for (const wf of state.lastWojData.features) {
            if (pointInGeom(lng, lat, wf.geometry)) return true;
        }
        return false;
    }

    function exportRegionStatsCsv() {
        if (!state.regionItems.length) {
            showToast('Brak danych regionów do eksportu.');
            return;
        }
        const totalArea = state.regionItems.reduce((acc, r) => acc + r.areaKm2, 0) || 1;
        const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const header = ['Region', 'Makroregion', 'Liczba powiatów', 'Powierzchnia (km²)', 'Udział w Polsce (%)', 'Województwa', 'Główne miasta', 'Skanseny'];
        const rows = [header.map(csvCell).join(';')];
        const sorted = state.regionItems.slice().sort((a, b) => b.areaKm2 - a.areaKm2);
        for (const ri of sorted) {
            const macroName = MACROREGIONS.find(m => m.id === ri.reg.macro)?.name || '';
            const voivs = Array.from(new Set(ri.counties.map(c => c.wojNorm).filter(Boolean))).map(formatWojDisplayName).join(', ');
            const cities = (state.regionTopCities.get(ri.id) || []).slice(0, 5).map(c => c.name).join(', ');
            const skanseny = SKANSENY.filter(s => getSkansenRegId(s) === ri.id).map(s => s.name).join(', ');
            const pct = ((ri.areaKm2 / totalArea) * 100).toFixed(2).replace('.', ',');
            rows.push([
                ri.name,
                macroName,
                ri.counties.length,
                Math.round(ri.areaKm2),
                pct,
                voivs,
                cities,
                skanseny
            ].map(csvCell).join(';'));
        }
        const bom = '\uFEFF';
        const fname = `polska_regiony_${state.subdivisionMode === 'extended' ? '60' : '44'}.csv`;
        downloadBlob(new Blob([bom + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), fname);
        showToast(`Wyeksportowano tabelę ${fname} (${sorted.length} regionów).`);
    }

    // Odświeżenie tooltipów powiatów (ukrywa nazwy regionów na czas quizu)
    function refreshCountyTooltipsForQuiz() {
        for (const c of state.countyLayers) {
            c.layer.unbindTooltip();
            const regName = c.reg ? c.reg.name : 'Nieprzypisany';
            const html = state.quiz.active
                ? `<strong>pow. ${escapeHtml(c.rawName)}</strong><br><span style="font-size:11px;color:#475569;">Woj.: ${escapeHtml(c.wojNorm || '—')}</span>`
                : `<strong>pow. ${escapeHtml(c.rawName)}</strong><br><span style="font-size:11px;color:#475569;">${escapeHtml(regName)}</span>`;
            c.layer.bindTooltip(html, { sticky: true, direction: 'top', opacity: 0.96 });
        }
    }

    // Pobieranie GeoJSON z automatycznym przełączaniem na źródła zapasowe i limitem czasu (timeout)
    async function fetchJsonWithFallback(urls, timeoutMs = 15000) {
        let lastErr = null;
        for (const url of urls) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeoutMs);
            try {
                const resp = await fetch(url, { signal: controller.signal });
                if (!resp.ok) throw new Error(`HTTP ${resp.status} dla ${url}`);
                const data = await resp.json();
                if (!data || !Array.isArray(data.features) || !data.features.length) {
                    throw new Error(`Brak tablicy features w ${url}`);
                }
                return data;
            } catch (err) {
                lastErr = err;
                console.warn('Nie udało się pobrać źródła GeoJSON:', url, err);
            } finally {
                clearTimeout(timer);
            }
        }
        throw lastErr || new Error('Nie udało się pobrać żadnego źródła GeoJSON.');
    }

    // Wczytywanie granic sąsiadów Polski (tylko częściowe odcinki granic od 6 trójstyków) i Bałtyku
    function haversineKm(lat1, lng1, lat2, lng2) {
        const R = 6371.0088;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
        return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    }

    function getCanonicalCountryCode(feature, fallbackIdx) {
        const p = feature?.properties || {};
        const candidates = [p.CNTR_ID, p.ISO_A2, p.ISO3_CODE, p.ISO_A3, p.ADM0_A3, p.NAME_ENGL, p.NAME, p.ADMIN];
        for (const raw of candidates) {
            if (!raw || raw === '-99') continue;
            const v = String(raw).trim().toUpperCase();
            if (v === 'PL' || v === 'POL' || v === 'POLAND') return 'PL';
            if (v === 'DE' || v === 'DEU' || v === 'GERMANY') return 'DE';
            if (v === 'CZ' || v === 'CZE' || v === 'CZECHIA' || v === 'CZECH REPUBLIC') return 'CZ';
            if (v === 'SK' || v === 'SVK' || v === 'SLOVAKIA') return 'SK';
            if (v === 'UA' || v === 'UKR' || v === 'UKRAINE') return 'UA';
            if (v === 'BY' || v === 'BLR' || v === 'BELARUS') return 'BY';
            if (v === 'LT' || v === 'LTU' || v === 'LITHUANIA') return 'LT';
            if (v === 'RU' || v === 'RUS' || v === 'RUSSIA' || v === 'RUSSIAN FEDERATION') return 'RU';
            if (v === 'DK' || v === 'DNK' || v === 'DENMARK') return 'DK';
            if (v === 'SE' || v === 'SWE' || v === 'SWEDEN') return 'SE';
            if (v === 'LV' || v === 'LVA' || v === 'LATVIA') return 'LV';
            if (v === 'EE' || v === 'EST' || v === 'ESTONIA') return 'EE';
        }
        const fb = String(p.CNTR_ID || p.ISO3_CODE || p.ADM0_A3 || p.NAME_ENGL || p.ADMIN || `OTHER_${fallbackIdx}`).trim().toUpperCase();
        return fb === '-99' ? `OTHER_${fallbackIdx}` : fb;
    }

    function ringIntersectsBBox(ring, minLng, minLat, maxLng, maxLat) {
        if (!ring || !ring.length) return false;
        let rMinX = Infinity, rMinY = Infinity, rMaxX = -Infinity, rMaxY = -Infinity;
        for (let i = 0; i < ring.length; i++) {
            const x = ring[i][0], y = ring[i][1];
            if (x >= minLng && x <= maxLng && y >= minLat && y <= maxLat) return true;
            if (x < rMinX) rMinX = x;
            if (x > rMaxX) rMaxX = x;
            if (y < rMinY) rMinY = y;
            if (y > rMaxY) rMaxY = y;
        }
        return rMaxX >= minLng && rMinX <= maxLng && rMaxY >= minLat && rMinY <= maxLat;
    }

    function filterFeaturePolygonsToBBox(feature, minLng, minLat, maxLng, maxLat) {
        const geom = feature?.geometry;
        if (!geom) return null;
        if (geom.type === 'Polygon') {
            return ringIntersectsBBox(geom.coordinates?.[0], minLng, minLat, maxLng, maxLat) ? feature : null;
        }
        if (geom.type === 'MultiPolygon') {
            const kept = geom.coordinates.filter(poly => ringIntersectsBBox(poly?.[0], minLng, minLat, maxLng, maxLat));
            if (!kept.length) return null;
            return {
                type: 'Feature',
                properties: feature.properties,
                geometry: kept.length === 1
                    ? { type: 'Polygon', coordinates: kept[0] }
                    : { type: 'MultiPolygon', coordinates: kept }
            };
        }
        return null;
    }

    function prepareNeighborGeometry(data, srcLabel) {
        const edgeMap = new Map();
        const polEdgeKeys = new Set();
        const keyPt = (lng, lat) => `${lng.toFixed(3)},${lat.toFixed(3)}`;

        const collectEdges = (geom, code) => {
            const isPol = code === 'PL';
            const polys = geom.type === 'Polygon' ? [geom.coordinates] : (geom.type === 'MultiPolygon' ? geom.coordinates : []);
            for (const poly of polys) {
                for (const ring of poly) {
                    const len = ring.length;
                    if (len < 2) continue;
                    const closed = ring[0][0] === ring[len - 1][0] && ring[0][1] === ring[len - 1][1];
                    const count = closed ? len - 1 : len;
                    for (let i = 0; i < count; i++) {
                        const a = ring[i], b = ring[(i + 1) % len];
                        if (Math.max(a[0], b[0]) < 3 || Math.min(a[0], b[0]) > 38 || Math.max(a[1], b[1]) < 43 || Math.min(a[1], b[1]) > 61) continue;
                        const ka = keyPt(a[0], a[1]), kb = keyPt(b[0], b[1]);
                        if (ka === kb) continue;
                        const ek = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
                        if (isPol) { polEdgeKeys.add(ek); continue; }
                        const ex = edgeMap.get(ek);
                        if (ex) ex.codes.add(code);
                        else edgeMap.set(ek, { a: [a[1], a[0]], b: [b[1], b[0]], ka, kb, codes: new Set([code]) });
                    }
                }
            }
        };

        // Pobieramy wszystkie poligony krajów przecinające Europę Środkową (odrzucając odległe wyspy i terytoria)
        const filteredFeatures = [];
        for (let i = 0; i < data.features.length; i++) {
            const f = data.features[i];
            const clipped = filterFeaturePolygonsToBBox(f, 4, 44, 36, 61);
            if (!clipped) continue;
            const code = getCanonicalCountryCode(f, i);
            filteredFeatures.push(clipped);
            collectEdges(clipped.geometry, code);
        }

        const coastEdges = [];
        const innerNeighborEdges = [];
        const outerNeighborEdges = [];

        for (const [ek, e] of edgeMap.entries()) {
            if (polEdgeKeys.has(ek)) continue;
            const midLat = (e.a[0] + e.b[0]) / 2;
            const midLng = (e.a[1] + e.b[1]) / 2;

            if (e.codes.size === 2) {
                // Tylko 6 granic między bezpośrednimi sąsiadami Polski, przycięte przy trójstykach
                const pairKey = Array.from(e.codes).sort().join('-');
                const spec = NEIGHBOR_PAIR_SPECS[pairKey];
                if (!spec) continue;
                const distKm = haversineKm(midLat, midLng, spec.tripoint[0], spec.tripoint[1]);
                if (distKm <= spec.maxKm * 0.68) innerNeighborEdges.push(e);
                else if (distKm <= spec.maxKm) outerNeighborEdges.push(e);
            } else if (e.codes.size === 1) {
                // Wyłącznie prawdziwa linia brzegowa Morza Bałtyckiego (w tym Zalew Szczeciński, bez Morza Północnego)
                const singleCode = Array.from(e.codes)[0];
                if (BALTIC_STATES.has(singleCode) && midLat >= 53.65 && midLat <= 58.6 && midLng >= 10.5 && midLng <= 24.4) {
                    coastEdges.push(e);
                }
            }
        }

        return {
            label: `${srcLabel} (częściowe granice)`,
            filteredFeatures,
            coastPolylines: stitchSegmentsToPolylines(coastEdges),
            innerPolylines: stitchSegmentsToPolylines(innerNeighborEdges),
            outerPolylines: stitchSegmentsToPolylines(outerNeighborEdges)
        };
    }

    async function fetchNeighborGeometryOnce() {
        if (state.cachedNeighborGeom) return state.cachedNeighborGeom;
        if (state.neighborFetchFailed) return null;
        if (state.neighborFetchPromise) return state.neighborFetchPromise;

        const fetchToken = state.neighborFetchToken;
        const promise = (async () => {
            for (const src of NEIGHBOR_SOURCES) {
                if (fetchToken !== state.neighborFetchToken) return null;
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 12000);
                try {
                    const resp = await fetch(src.url, { signal: controller.signal });
                    if (!resp.ok) continue;
                    const data = await resp.json();
                    if (fetchToken !== state.neighborFetchToken) return null;
                    if (!data || !Array.isArray(data.features)) continue;
                    const prepared = prepareNeighborGeometry(data, src.label);
                    state.cachedNeighborGeom = prepared;
                    state.neighborFetchFailed = false;
                    return prepared;
                } catch (_) {
                    // spróbuj kolejne źródło
                } finally {
                    clearTimeout(timer);
                }
            }
            if (fetchToken === state.neighborFetchToken) {
                state.neighborFetchFailed = true;
            }
            return null;
        })().finally(() => {
            if (state.neighborFetchPromise === promise) {
                state.neighborFetchPromise = null;
            }
        });

        state.neighborFetchPromise = promise;
        return promise;
    }

    // Wygładzanie rzek splajnem dośrodkowym Catmull-Roma (alpha=0.5, brak pętli/przestrzelenia) oraz podział pod zwężanie
    const smoothedRiverCoordsCache = new Map();

    function smoothRiverCatmullRom(coords, samplesPerSeg) {
        if (!Array.isArray(coords) || coords.length < 3) return Array.isArray(coords) ? coords.slice() : [];
        const cosLat = Math.cos(52 * Math.PI / 180);
        const pts = coords.map(p => [p[1] * cosLat, p[0]]);
        const pStart = [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]];
        const pEnd = [2 * pts[pts.length - 1][0] - pts[pts.length - 2][0], 2 * pts[pts.length - 1][1] - pts[pts.length - 2][1]];
        const ext = [pStart, ...pts, pEnd];

        const nextKnot = (ti, pa, pb) => {
            const d = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
            return ti + (d > 1e-9 ? Math.sqrt(d) : 1e-4);
        };
        const lerpPt = (pa, pb, ta, tb, t) => {
            const dt = tb - ta;
            if (Math.abs(dt) < 1e-9) return pa;
            const wa = (tb - t) / dt;
            const wb = (t - ta) / dt;
            return [wa * pa[0] + wb * pb[0], wa * pa[1] + wb * pb[1]];
        };

        const out = [];
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = ext[i], p1 = ext[i + 1], p2 = ext[i + 2], p3 = ext[i + 3];
            const t0 = 0;
            const t1 = nextKnot(t0, p0, p1);
            const t2 = nextKnot(t1, p1, p2);
            const t3 = nextKnot(t2, p2, p3);
            for (let s = 0; s < samplesPerSeg; s++) {
                const t = t1 + (t2 - t1) * (s / samplesPerSeg);
                const a1 = lerpPt(p0, p1, t0, t1, t);
                const a2 = lerpPt(p1, p2, t1, t2, t);
                const a3 = lerpPt(p2, p3, t2, t3, t);
                const b1 = lerpPt(a1, a2, t0, t2, t);
                const b2 = lerpPt(a2, a3, t1, t3, t);
                const c = lerpPt(b1, b2, t1, t2, t);
                out.push([c[1], c[0] / cosLat]);
            }
        }
        out.push([coords[coords.length - 1][0], coords[coords.length - 1][1]]);
        return out;
    }

    function getSmoothedRiverCoords(rv) {
        if (!smoothedRiverCoordsCache.has(rv.id)) {
            const samples = (rv.tier || 1) === 1 ? 5 : 4;
            smoothedRiverCoordsCache.set(rv.id, smoothRiverCatmullRom(rv.coords, samples));
        }
        return smoothedRiverCoordsCache.get(rv.id);
    }

    function splitPolylineByArcLength(coords, segCount) {
        if (coords.length < 2 || segCount <= 1) return [coords];
        const cosLat = Math.cos(52 * Math.PI / 180);
        const cum = [0];
        let total = 0;
        for (let i = 1; i < coords.length; i++) {
            const d = Math.hypot((coords[i][1] - coords[i - 1][1]) * cosLat, coords[i][0] - coords[i - 1][0]);
            total += d;
            cum.push(total);
        }
        if (total <= 1e-9) return [coords];
        const segments = [];
        let cur = [coords[0]];
        let nextCutIdx = 1;
        let nextCutDist = (total * nextCutIdx) / segCount;

        for (let i = 1; i < coords.length; i++) {
            const prevD = cum[i - 1];
            const curD = cum[i];
            while (nextCutIdx < segCount && curD >= nextCutDist && curD > prevD) {
                const t = (nextCutDist - prevD) / (curD - prevD);
                const cutPt = [
                    coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t,
                    coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t
                ];
                cur.push(cutPt);
                segments.push(cur);
                cur = [cutPt];
                nextCutIdx++;
                nextCutDist = (total * nextCutIdx) / segCount;
            }
            cur.push(coords[i]);
        }
        if (cur.length >= 2) segments.push(cur);
        return segments;
    }

    function sampleLatLngAlongRiver(coords, frac) {
        if (!coords.length) return [52, 19];
        if (coords.length === 1) return coords[0];
        const cosLat = Math.cos(52 * Math.PI / 180);
        const cum = [0];
        let total = 0;
        for (let i = 1; i < coords.length; i++) {
            total += Math.hypot((coords[i][1] - coords[i - 1][1]) * cosLat, coords[i][0] - coords[i - 1][0]);
            cum.push(total);
        }
        const target = Math.max(0, Math.min(1, frac)) * total;
        for (let i = 1; i < coords.length; i++) {
            if (cum[i] >= target) {
                const seg = cum[i] - cum[i - 1];
                const t = seg > 0 ? (target - cum[i - 1]) / seg : 0;
                return [
                    coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t,
                    coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t
                ];
            }
        }
        return coords[coords.length - 1];
    }

    async function buildContextAndRivers() {
        const token = ++state.contextLoadToken;
        contextLayer.clearLayers();
        riverLayer.clearLayers();

        // 1. Sieć rzeczna Polski (splajn Catmull-Roma, zwężanie od ujścia do źródeł, osobny pane dla obwódki bez wycięć na ujściach)
        const isBw = state.theme === 'print-bw';
        const isPrintColor = state.theme === 'print-color';
        riverCasingPaneEl.style.opacity = isBw ? '0.94' : (isPrintColor ? '0.86' : '0.82');
        riverPaneEl.style.opacity = isBw ? '1' : (isPrintColor ? '0.92' : '0.94');

        // Rysujemy najpierw dopływy (tier 2), potem rzeki główne (tier 1), żeby główne nurty leżały czysto na wierzchu
        const orderedRivers = RIVERS.slice().sort((a, b) => (b.tier || 1) - (a.tier || 1));
        for (const rv of orderedRivers) {
            const smoothPts = getSmoothedRiverCoords(rv);
            const tier = rv.tier || 1;
            const minW = typeof rv.minWidth === 'number' ? rv.minWidth : (rv.id === 'wisla' || rv.id === 'odra' ? 0.95 : 0.6);
            const maxW = typeof rv.maxWidth === 'number' ? rv.maxWidth : (rv.id === 'wisla' || rv.id === 'odra' ? 2.8 : 1.6);
            const segCount = tier === 1 ? 8 : 5;
            const segments = splitPolylineByArcLength(smoothPts, segCount);
            const haloExtra = tier === 1 ? 1.8 : 1.2;
            const pureBw = isBw && state.noGrayBg;
            const strokeColor = pureBw
                ? '#000000'
                : (isBw
                    ? (tier === 1 ? '#111111' : '#333333')
                    : (isPrintColor
                        ? (tier === 1 ? '#1b6ca8' : '#3b82b6')
                        : (tier === 1 ? '#0b74b8' : '#2a8bc7')));

            for (let si = 0; si < segments.length; si++) {
                const segPts = segments[si];
                if (segPts.length < 2) continue;
                const frac = segments.length === 1 ? 0.7 : (si + 0.5) / segments.length;
                const w = minW + (maxW - minW) * Math.pow(frac, 0.85);
                L.polyline(segPts, {
                    pane: 'riverCasingPane',
                    color: '#ffffff',
                    weight: w + haloExtra,
                    opacity: 1,
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false
                }).addTo(riverLayer);
                L.polyline(segPts, {
                    pane: 'riverPane',
                    color: strokeColor,
                    weight: w,
                    opacity: 1,
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false
                }).addTo(riverLayer);
            }
        }

        // 2. Pełne tło Morza Bałtyckiego (brak ucinania w prostokąt)
        const noGray = state.noGrayBg;
        const pureBw = isBw && noGray;
        const seaFill = isBw
            ? (noGray ? '#ffffff' : 'url(#pat-baltic-bw)')
            : (state.theme === 'print-color' ? '#e7f2fa' : '#d5e7f7');
        L.polygon([[42, -5], [42, 42], [65, 42], [65, -5]], {
            pane: 'contextPane',
            stroke: false,
            fillColor: seaFill,
            fillOpacity: 1,
            interactive: false
        }).addTo(contextLayer);

        const borderCol = pureBw ? '#000000' : (isBw ? '#222222' : '#64748b');
        const coastCol = pureBw ? '#000000' : (isBw ? '#333333' : '#7b9cb8');
        const landFill = noGray ? '#ffffff' : (isBw ? '#f3f4f6' : (state.theme === 'print-color' ? '#f5f5f4' : '#e8edf2'));

        const renderNeighborPolygons = geomCache => {
            if (geomCache) {
                L.geoJSON({ type: 'FeatureCollection', features: geomCache.filteredFeatures }, {
                    pane: 'contextPane',
                    interactive: false,
                    style: { stroke: false, fillColor: landFill, fillOpacity: 1 }
                }).addTo(contextLayer);
                for (const pts of geomCache.coastPolylines) {
                    L.polyline(pts, { pane: 'contextPane', color: coastCol, weight: 0.9, opacity: 0.85, interactive: false }).addTo(contextLayer);
                }
                for (const pts of geomCache.innerPolylines) {
                    L.polyline(pts, { pane: 'contextPane', color: borderCol, weight: 1.1, dashArray: '6, 3, 1.5, 3', opacity: 0.82, interactive: false }).addTo(contextLayer);
                }
                for (const pts of geomCache.outerPolylines) {
                    L.polyline(pts, { pane: 'contextPane', color: borderCol, weight: 0.95, dashArray: '4, 4', opacity: 0.38, interactive: false }).addTo(contextLayer);
                }
                state.neighborSourceLabel = geomCache.label;
            } else {
                // Szkic awaryjny offline (linia brzegowa Bałtyku i krótkie odcinki granic z 6 trójstyków Polski)
                L.polygon([
                    [44, 8], [44, 34], [58, 34], [58, 21.1], [55.7, 21.1], [54.9, 20.0],
                    [54.65, 19.65], [54.35, 18.65], [54.83, 18.35], [54.5, 16.5],
                    [53.92, 14.22], [54.15, 13.5], [54.4, 12.2], [54.1, 10.8], [55.0, 9.5], [55.0, 8]
                ], { pane: 'contextPane', stroke: false, fillColor: landFill, fillOpacity: 1, interactive: false }).addTo(contextLayer);
                const stubBorders = [
                    [[[50.87, 14.82], [50.59, 13.62]], [[50.59, 13.62], [50.42, 12.90]]], // DE-CZ
                    [[[49.52, 18.85], [49.02, 17.92]], [[49.02, 17.92], [48.72, 17.32]]], // CZ-SK
                    [[[49.09, 22.57], [48.62, 22.30]], [[48.62, 22.30], [48.42, 22.15]]], // SK-UA
                    [[[51.51, 23.62], [51.48, 25.05]], [[51.48, 25.05], [51.46, 25.85]]], // UA-BY
                    [[[53.95, 23.51], [54.22, 24.75]], [[54.22, 24.75], [54.38, 25.45]]], // BY-LT
                    [[[54.36, 22.79], [54.96, 22.25]], [[54.96, 22.25], [55.18, 21.65]]]  // LT-RU
                ];
                for (const [inner, outer] of stubBorders) {
                    L.polyline(inner, { pane: 'contextPane', color: borderCol, weight: 1.05, dashArray: '6, 3, 1.5, 3', opacity: 0.78, interactive: false }).addTo(contextLayer);
                    L.polyline(outer, { pane: 'contextPane', color: borderCol, weight: 0.9, dashArray: '4, 4', opacity: 0.36, interactive: false }).addTo(contextLayer);
                }
                state.neighborSourceLabel = 'Szkic offline (częściowe granice)';
            }
            document.getElementById('diag-context').textContent = `Sąsiednie państwa: ${state.neighborSourceLabel}`;
        };

        if (state.cachedNeighborGeom || state.neighborFetchFailed) {
            renderNeighborPolygons(state.cachedNeighborGeom);
            renderCurvedRiverLabels();
            return;
        }

        const geomCache = await fetchNeighborGeometryOnce();
        if (token !== state.contextLoadToken) return;
        renderNeighborPolygons(geomCache);
        renderCurvedRiverLabels();
    }

    // Poziomy miast, progresywne odsłanianie wg zoomu i przypinanie wybranych miejscowości
    function getBaseMaxCityTier() {
        switch (state.cityPreset) {
            case 'capitals': return 1;
            case 'top30': return 2;
            case 'extended42': return 3;
            case 'top100': return 4;
            case 'all': return 5;
            default: return 2;
        }
    }

    function getEffectiveMaxCityTier(zoomOverride) {
        const base = getBaseMaxCityTier();
        if (state.quiz.active) {
            const qType = state.quiz.question?.type || state.quizMode;
            return Math.min(base, qType === 'identify-county' ? 2 : 3);
        }
        if (!state.autoCitiesOnZoom) return base;
        const z = typeof zoomOverride === 'number' ? zoomOverride : map.getZoom();
        const t4 = CITY_ZOOM_THRESHOLDS.tier4 ?? 7.15;
        const t5 = CITY_ZOOM_THRESHOLDS.tier5 ?? 7.95;
        let zoomTier = 0;
        if (z >= t5) zoomTier = 5;
        else if (z >= t4) zoomTier = 4;
        return Math.max(base, zoomTier);
    }

    function getCityDotRadius(ct, isPinned) {
        if (ct.name === 'Warszawa') return 5.6;
        if (ct.cap) return 4.3;
        if (ct.tier === 2) return 3.4;
        if (ct.tier === 3) return 2.8;
        if (isPinned && ct.tier >= 4) return 3.3;
        if (ct.tier === 4) return 2.3;
        return 1.9;
    }

    function getCityMarkerStyle(ct, isPinned) {
        const isBw = state.theme === 'print-bw';
        const fillColor = isBw
            ? (ct.tier >= 5 && !isPinned ? '#222222' : (ct.tier === 4 && !isPinned ? '#111111' : '#000000'))
            : (isPinned ? '#1d4ed8' : (ct.cap ? '#0f172a' : (ct.tier <= 3 ? '#334155' : (ct.tier === 4 ? '#475569' : '#64748b'))));
        const weight = isPinned ? 1.8 : (ct.tier <= 3 ? 1.6 : (ct.tier === 4 ? 1.2 : 1.0));
        return { fillColor, weight };
    }

    function buildCityPopupHtml(ct) {
        const isPinned = state.pinnedCities.includes(ct.name);
        const showPinBtn = !state.quiz.active && (isPinned || ct.tier > getBaseMaxCityTier());
        return `<div style="min-width:175px;">` +
            `<div style="font-weight:800;font-size:13px;margin-bottom:3px;">${escapeHtml(ct.name)}</div>` +
            `<div style="font-size:11.2px;color:#334155;">Woj.: ${escapeHtml(ct.woj)}${ct.cap ? ' · stolica woj.' : ''}</div>` +
            `<div style="font-size:11.2px;color:#334155;">Ludność: ok. ${escapeHtml(ct.pop)}</div>` +
            (showPinBtn
                ? `<button type="button" class="popup-action-btn" data-toggle-pin-city="${escapeHtml(ct.name)}">${isPinned ? 'Odepnij miasto' : 'Przypnij na mapie'}</button>`
                : '') +
            `</div>`;
    }

    function populateCityPresetSelect() {
        const sel = document.getElementById('city-preset');
        if (!sel) return;
        const countUpTo = maxT => CITIES.filter(c => c.tier <= maxT).length;
        const labels = {
            capitals: `Stolice województw (${countUpTo(1)})`,
            top30: `Największe miasta (${countUpTo(2)})`,
            extended42: `Top ${countUpTo(2)} + ośrodki etno./hist. (${countUpTo(3)})`,
            top100: `Duże i regionalne (${countUpTo(4)})`,
            all: `Wszystkie miasta w bazie (${countUpTo(5)})`
        };
        Array.from(sel.options).forEach(opt => {
            if (labels[opt.value]) opt.textContent = labels[opt.value];
        });
    }

    function updateCityUIHints() {
        const hint = document.getElementById('city-preset-hint');
        const box = document.getElementById('pinned-cities-box');
        const txt = document.getElementById('pinned-cities-text');
        if (hint) {
            if (!state.showCityDots && !state.showCityLabels) {
                hint.textContent = 'Warstwa miast jest wyłączona.';
            } else if (state.quiz.active) {
                hint.textContent = 'W trakcie quizu zagęszczanie miast jest ograniczone dla czytelności.';
            } else {
                const baseTier = getBaseMaxCityTier();
                const effTier = getEffectiveMaxCityTier();
                const baseCount = CITIES.filter(c => c.tier <= baseTier).length;
                const effCount = CITIES.filter(c => c.tier <= effTier).length;
                if (effTier > baseTier) {
                    hint.textContent = `Przybliżenie aktywne: do ${effCount} miast (baza: ${baseCount}).`;
                } else if (state.autoCitiesOnZoom && baseTier < 5) {
                    const nextZ = baseTier < 4 ? (CITY_ZOOM_THRESHOLDS.tier4 ?? 7.15) : (CITY_ZOOM_THRESHOLDS.tier5 ?? 7.95);
                    hint.textContent = `Baza: ${baseCount} miast · przybliż do ${nextZ.toFixed(1).replace('.', ',')}+, aby odsłonić kolejne.`;
                } else {
                    hint.textContent = `Wyświetlany zestaw: ${effCount} miast.`;
                }
            }
        }
        if (box && txt) {
            if (state.pinnedCities.length > 0) {
                box.style.display = 'block';
                txt.textContent = `Przypięte miasta: ${state.pinnedCities.length}`;
            } else {
                box.style.display = 'none';
            }
        }
    }

    function togglePinCity(cityName, triggerBtn) {
        const ct = cityByName.get(cityName);
        if (!ct) return;
        const idx = state.pinnedCities.indexOf(cityName);
        let isNowPinned = false;
        if (idx >= 0) {
            state.pinnedCities.splice(idx, 1);
        } else {
            state.pinnedCities.push(cityName);
            isNowPinned = true;
            if (!state.showCityDots && !state.showCityLabels) {
                state.showCityDots = true;
                state.showCityLabels = true;
                document.getElementById('chk-miasta-kropki').checked = true;
                document.getElementById('chk-miasta-nazwy').checked = true;
                renderLegendsAndSyncMapSize();
            }
        }
        const marker = cityMarkersByName.get(cityName);
        const wasMarkerPopupOpen = Boolean(marker && marker.isPopupOpen && marker.isPopupOpen());
        if (marker) {
            const tierGrp = cityTierGroups.get(ct.tier);
            if (isNowPinned) {
                tierGrp?.removeLayer(marker);
                pinnedCitiesGroup.addLayer(marker);
            } else {
                pinnedCitiesGroup.removeLayer(marker);
                tierGrp?.addLayer(marker);
            }
            const { fillColor, weight } = getCityMarkerStyle(ct, isNowPinned);
            marker.setRadius(getCityDotRadius(ct, isNowPinned));
            marker.setStyle({ fillColor, weight });
        }
        if (triggerBtn) triggerBtn.textContent = isNowPinned ? 'Odepnij miasto' : 'Przypnij na mapie';
        syncVisibleCityTiers();
        if (wasMarkerPopupOpen && marker && state.showCityDots && map.hasLayer(marker)) {
            marker.openPopup();
        }
        scheduleLabelsUpdate();
        scheduleSavePrefs();
        showToast(isNowPinned ? `Przypięto miasto: ${cityName}` : `Odpięto miasto: ${cityName}`);
    }

    function syncVisibleCityTiers() {
        const effTier = getEffectiveMaxCityTier();
        state.lastCityEffectiveTier = effTier;
        state.cityDots = [];
        if (!state.showCityDots) {
            for (const grp of cityTierGroups.values()) citiesLayer.removeLayer(grp);
            citiesLayer.removeLayer(pinnedCitiesGroup);
            updateCityUIHints();
            return;
        }
        for (let t = 5; t >= 1; t--) {
            const grp = cityTierGroups.get(t);
            if (!grp) continue;
            if (t <= effTier) citiesLayer.addLayer(grp);
            else citiesLayer.removeLayer(grp);
        }
        citiesLayer.addLayer(pinnedCitiesGroup);

        const pinnedSet = new Set(state.pinnedCities);
        for (const ct of CITIES) {
            const isPinned = pinnedSet.has(ct.name);
            if (!isPinned && ct.tier > effTier) continue;
            state.cityDots.push({ city: ct, r: getCityDotRadius(ct, isPinned), pinned: isPinned });
        }
        updateCityUIHints();
    }

    function rebuildCityMarkers() {
        citiesLayer.clearLayers();
        cityTierGroups.clear();
        pinnedCitiesGroup.clearLayers();
        cityMarkersByName.clear();
        for (let t = 1; t <= 5; t++) cityTierGroups.set(t, L.layerGroup());

        const pinnedSet = new Set(state.pinnedCities);
        // Iterujemy od najwyższego tieru (5 -> 1), żeby stolice rysowały się nad mniejszymi kropkami
        const orderedCities = CITIES.slice().sort((a, b) => b.tier - a.tier);
        for (const ct of orderedCities) {
            const isPinned = pinnedSet.has(ct.name);
            const r = getCityDotRadius(ct, isPinned);
            const { fillColor, weight } = getCityMarkerStyle(ct, isPinned);
            const m = L.circleMarker([ct.lat, ct.lng], {
                pane: 'citiesPane',
                radius: r,
                fillColor,
                color: '#ffffff',
                weight,
                fillOpacity: 1,
                opacity: 1
            });
            m.bindPopup(() => buildCityPopupHtml(ct));
            cityMarkersByName.set(ct.name, m);
            if (isPinned) m.addTo(pinnedCitiesGroup);
            else cityTierGroups.get(ct.tier)?.addLayer(m);
        }
        syncVisibleCityTiers();
    }

    // Budowanie markerów skansenów
    function buildSkansenMarkers() {
        skansenLayer.clearLayers();
        const svgHouse = `<svg width="10" height="10" viewBox="0 0 12 12"><path d="M1.5,6.5 L6,2 L10.5,6.5 V10.5 H1.5 Z" fill="#ffffff"/></svg>`;
        const icon = L.divIcon({
            className: 'skansen-div-icon',
            html: `<div class="skansen-badge">${svgHouse}</div>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8]
        });
        for (const s of SKANSENY) {
            const m = L.marker([s.lat, s.lng], { pane: 'skansenPane', icon }).addTo(skansenLayer);
            m.bindPopup(() => {
                const reg = regionById.get(getSkansenRegId(s));
                return `<div style="min-width:195px;">` +
                    `<div style="font-weight:700;font-size:12.5px;margin-bottom:2px;">${escapeHtml(s.name)}</div>` +
                    `<div style="font-size:11px;color:#334155;margin-bottom:3px;">${escapeHtml(s.full)}</div>` +
                    (state.quiz.active
                        ? `<div style="font-size:10.5px;color:#64748b;">Nazwa regionu ukryta na czas quizu.</div>`
                        : `<div style="font-size:10.5px;color:#64748b;">Region: ${escapeHtml(reg ? reg.name : '—')}</div>` +
                          (reg ? `<button type="button" class="popup-action-btn" data-open-region-card="${escapeHtml(reg.id)}">Karta regionu</button>` : '')) +
                    `</div>`;
            });
        }
    }

    // Nakładka historyczna zaborów (ok. 1914 r.) przycięta dokładnie do konturu Polski
    function renderZaboryOverlay() {
        if (!state.showZabory || !state.lastWojData) {
            zaborySvg.innerHTML = '';
            return;
        }
        const sz = map.getSize();
        const tl = map.containerPointToLayerPoint([0, 0]);
        const x0 = tl.x, y0 = tl.y;
        zaborySvg.style.left = `${x0}px`;
        zaborySvg.style.top = `${y0}px`;
        zaborySvg.setAttribute('width', sz.x);
        zaborySvg.setAttribute('height', sz.y);
        zaborySvg.setAttribute('viewBox', `0 0 ${sz.x} ${sz.y}`);

        const ringToPath = ring => {
            let d = '';
            for (let i = 0; i < ring.length; i++) {
                const pt = map.latLngToLayerPoint([ring[i][1], ring[i][0]]);
                d += (i === 0 ? 'M' : 'L') + `${(pt.x - x0).toFixed(1)},${(pt.y - y0).toFixed(1)}`;
            }
            return d + 'Z';
        };
        let clipD = '';
        for (const wf of state.lastWojData.features) {
            const g = wf.geometry;
            if (!g) continue;
            const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
            for (const poly of polys) {
                for (const ring of poly) {
                    if (ring && ring.length >= 3) clipD += ringToPath(ring);
                }
            }
        }

        const isBw = state.theme === 'print-bw';
        let inner = `<defs><clipPath id="poland-zabory-clip"><path d="${clipD}" clip-rule="nonzero"/></clipPath></defs><g clip-path="url(#poland-zabory-clip)">`;
        for (const z of ZABORY) {
            const pts = z.coords.map(c => {
                const pt = map.latLngToLayerPoint(c);
                return `${(pt.x - x0).toFixed(1)},${(pt.y - y0).toFixed(1)}`;
            }).join(' ');
            if (isBw) {
                inner += `<polygon points="${pts}" fill="url(#${z.patId})" fill-opacity="0.78" stroke="none"/>`;
            } else {
                inner += `<polygon points="${pts}" fill="${z.color}" fill-opacity="0.16" stroke="none"/>`;
            }
        }
        const borderStroke = isBw ? '#000000' : '#7f1d1d';
        const borderDash = isBw ? '6,3' : '7,3.5';
        for (const line of ZABORY_BORDERS) {
            const pts = line.map(c => {
                const pt = map.latLngToLayerPoint(c);
                return `${(pt.x - x0).toFixed(1)},${(pt.y - y0).toFixed(1)}`;
            }).join(' ');
            inner += `<polyline points="${pts}" fill="none" stroke="${borderStroke}" stroke-width="2.2" stroke-dasharray="${borderDash}" stroke-opacity="0.9" stroke-linejoin="round"/>`;
        }
        const tri = map.latLngToLayerPoint(TROJKAT_TRZECH_CESARZY);
        inner += `<circle cx="${(tri.x - x0).toFixed(1)}" cy="${(tri.y - y0).toFixed(1)}" r="4.2" fill="${isBw ? '#000' : '#7f1d1d'}" stroke="#fff" stroke-width="1.3"/>`;
        inner += `</g>`;
        zaborySvg.innerHTML = inner;
    }

    // Nakładka historyczna: II Rzeczpospolita (VIII 1939) i podział okupacyjny II wojny światowej (IX 1939 – VI 1941)
    function renderWw2Overlay() {
        if (!state.showWw2 || !WW2_ZONES.length) {
            ww2Svg.innerHTML = '';
            return;
        }
        const sz = map.getSize();
        const tl = map.containerPointToLayerPoint([0, 0]);
        const x0 = tl.x, y0 = tl.y;
        ww2Svg.style.left = `${x0}px`;
        ww2Svg.style.top = `${y0}px`;
        ww2Svg.setAttribute('width', sz.x);
        ww2Svg.setAttribute('height', sz.y);
        ww2Svg.setAttribute('viewBox', `0 0 ${sz.x} ${sz.y}`);

        const isBw = state.theme === 'print-bw';
        const toPts = arr => arr.map(c => {
            const pt = map.latLngToLayerPoint(c);
            return `${(pt.x - x0).toFixed(1)},${(pt.y - y0).toFixed(1)}`;
        }).join(' ');

        let inner = '<g>';
        // 3 strefy okupacyjne (jesień 1939 – VI 1941)
        for (const z of WW2_ZONES) {
            const pts = toPts(z.coords);
            if (isBw) {
                inner += `<polygon points="${pts}" fill="url(#${z.patId})" fill-opacity="0.62" stroke="none"/>`;
            } else {
                inner += `<polygon points="${pts}" fill="${z.color}" fill-opacity="0.16" stroke="none"/>`;
            }
        }
        // Granica zachodnia Generalnego Gubernatorstwa (X 1939)
        if (WW2_GG_WEST_BORDER.length >= 2) {
            inner += `<polyline points="${toPts(WW2_GG_WEST_BORDER)}" fill="none" stroke="${isBw ? '#111111' : '#92400e'}" stroke-width="1.9" stroke-dasharray="4,3" stroke-opacity="0.92" stroke-linejoin="round"/>`;
        }
        // Zewnętrzna granica II RP (VIII 1939)
        if (WW2_OUTER_BORDER.length >= 3) {
            inner += `<polygon points="${toPts(WW2_OUTER_BORDER)}" fill="none" stroke="${isBw ? '#000000' : '#581c87'}" stroke-width="2.4" stroke-opacity="0.92" stroke-linejoin="round"/>`;
        }
        // Linia demarkacyjna paktu Ribbentrop–Mołotow (28 IX 1939: Pisa–Narew–Bug–San)
        if (WW2_RIBBENTROP_LINE.length >= 2) {
            inner += `<polyline points="${toPts(WW2_RIBBENTROP_LINE)}" fill="none" stroke="#ffffff" stroke-width="4.2" stroke-opacity="0.72" stroke-linejoin="round"/>`;
            inner += `<polyline points="${toPts(WW2_RIBBENTROP_LINE)}" fill="none" stroke="${isBw ? '#000000' : '#b91c1c'}" stroke-width="2.5" stroke-dasharray="8,4" stroke-opacity="0.95" stroke-linejoin="round"/>`;
        }
        // Historyczne miasta Kresów i Wolne Miasto Gdańsk
        for (const hc of WW2_HISTORICAL_CITIES) {
            const pt = map.latLngToLayerPoint([hc.lat, hc.lng]);
            const cx = (pt.x - x0).toFixed(1);
            const cy = (pt.y - y0).toFixed(1);
            inner += `<rect x="${(pt.x - x0 - 3.2).toFixed(1)}" y="${(pt.y - y0 - 3.2).toFixed(1)}" width="6.4" height="6.4" transform="rotate(45 ${cx} ${cy})" fill="${isBw ? '#000000' : '#991b1b'}" stroke="#ffffff" stroke-width="1.2"/>`;
        }
        inner += '</g>';
        ww2Svg.innerHTML = inner;
    }

    // Łukowe nazwy wzdłuż nurtu rzek (SVG textPath)
    function renderCurvedRiverLabels() {
        if (!state.showRivers || !state.showRiverCurved) {
            riverLabelsSvg.innerHTML = '';
            return;
        }
        const sz = map.getSize();
        const tl = map.containerPointToLayerPoint([0, 0]);
        const x0 = tl.x, y0 = tl.y;
        riverLabelsSvg.style.left = `${x0}px`;
        riverLabelsSvg.style.top = `${y0}px`;
        riverLabelsSvg.setAttribute('width', sz.x);
        riverLabelsSvg.setAttribute('height', sz.y);
        riverLabelsSvg.setAttribute('viewBox', `0 0 ${sz.x} ${sz.y}`);

        const isBw = state.theme === 'print-bw';
        const mapRect = map.getContainer().getBoundingClientRect();
        const isCompactScreen = state.layout !== 'sheet' && mapRect.width < 640;
        const minResScale = isCompactScreen ? 0.92 : 0.76;
        const resScale = state.autoScaleLabels && mapRect.width > 40 && mapRect.height > 40
            ? Math.max(minResScale, Math.min(1.32, Math.sqrt((mapRect.width * mapRect.height) / (1100 * 780))))
            : 1;
        const curZoom = map.getZoom();
        const fzMajor = Math.max(7.5, 9.6 * (state.fonts.global / 100) * resScale);
        const fzMinor = Math.max(6.8, 8.0 * (state.fonts.global / 100) * resScale);
        const xlinkNS = 'http://www.w3.org/1999/xlink';
        const samplePointAtDist = (points, targetDist) => {
            let acc = 0;
            for (let i = 1; i < points.length; i++) {
                const seg = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
                if (acc + seg >= targetDist && seg > 0) {
                    const t = (targetDist - acc) / seg;
                    return {
                        x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
                        y: points[i - 1].y + (points[i].y - points[i - 1].y) * t
                    };
                }
                acc += seg;
            }
            return points[points.length - 1];
        };

        riverLabelsSvg.replaceChildren();
        const defsEl = document.createElementNS(svgNS, 'defs');
        riverLabelsSvg.appendChild(defsEl);

        for (const rv of state.riverPaths) {
            if (rv.hideLabel) continue;
            if (typeof rv.minLabelZoom === 'number' && curZoom < rv.minLabelZoom) continue;
            const tier = rv.tier || 1;
            const basePts = getSmoothedRiverCoords(rv).map(c => map.latLngToLayerPoint(c));
            let totalLen = 0;
            for (let i = 1; i < basePts.length; i++) {
                totalLen += Math.hypot(basePts[i].x - basePts[i - 1].x, basePts[i].y - basePts[i - 1].y);
            }
            const minPx = tier === 1 ? 45 : 34;
            if (basePts.length < 2 || totalLen < minPx) continue;

            const offsets = Array.isArray(rv.labelOffsets) && rv.labelOffsets.length
                ? (curZoom < 6.1 ? [rv.labelOffsets[rv.labelOffsets.length - 1]] : rv.labelOffsets)
                : [typeof rv.labelOffset === 'number' ? rv.labelOffset : 0.5];

            const fz = tier === 1 ? fzMajor : fzMinor;
            const fillCol = isBw ? (tier === 1 ? '#000000' : '#1f2937') : (tier === 1 ? '#0369a1' : '#0b6fa4');
            const haloW = tier === 1 ? '3.2' : '2.6';
            const dyVal = tier === 1 ? '-3.4' : '-2.5';
            const lsVal = tier === 1 ? '0.07em' : '0.03em';

            offsets.forEach((rawOff, li) => {
                const off = Math.max(0.1, Math.min(0.9, rawOff));
                const pStart = samplePointAtDist(basePts, totalLen * Math.max(0, off - 0.06));
                const pEnd = samplePointAtDist(basePts, totalLen * Math.min(1, off + 0.06));
                const dx = pEnd.x - pStart.x;
                const dy = pEnd.y - pStart.y;
                // Czytanie od lewej do prawej (dla niemal pionowych odcinków: z dołu do góry)
                const shouldReverse = Math.abs(dx) < 6 ? dy > 0 : dx < 0;
                const pts = shouldReverse ? basePts.slice().reverse() : basePts;
                const effOff = shouldReverse ? (1 - off) : off;

                let d = `M ${(pts[0].x - x0).toFixed(1)},${(pts[0].y - y0).toFixed(1)}`;
                for (let i = 1; i < pts.length; i++) {
                    d += ` L ${(pts[i].x - x0).toFixed(1)},${(pts[i].y - y0).toFixed(1)}`;
                }

                const pathId = `rv-curve-${rv.id}-${li}`;
                const pathEl = document.createElementNS(svgNS, 'path');
                pathEl.setAttribute('id', pathId);
                pathEl.setAttribute('d', d);
                defsEl.appendChild(pathEl);

                const textEl = document.createElementNS(svgNS, 'text');
                textEl.setAttribute('font-family', 'Georgia, serif');
                textEl.setAttribute('font-style', 'italic');
                textEl.setAttribute('font-weight', tier === 1 ? '700' : '600');
                textEl.setAttribute('font-size', fz.toFixed(1));
                textEl.setAttribute('letter-spacing', lsVal);
                textEl.setAttribute('dy', dyVal);
                textEl.setAttribute('fill', fillCol);
                textEl.setAttribute('stroke', '#ffffff');
                textEl.setAttribute('stroke-width', haloW);
                textEl.setAttribute('paint-order', 'stroke');
                textEl.setAttribute('stroke-linejoin', 'round');

                const tpEl = document.createElementNS(svgNS, 'textPath');
                tpEl.setAttribute('href', `#${pathId}`);
                tpEl.setAttributeNS(xlinkNS, 'xlink:href', `#${pathId}`);
                tpEl.setAttribute('startOffset', `${(effOff * 100).toFixed(1)}%`);
                tpEl.setAttribute('text-anchor', 'middle');
                tpEl.textContent = rv.name;

                textEl.appendChild(tpEl);
                riverLabelsSvg.appendChild(textEl);
            });
        }
    }

    // Główne wczytanie województw i powiatów GeoJSON
    function ingestGeoData(wojData, powData) {
        if (state.quiz.active) stopQuiz();
        map.closePopup();
        state.lastWojData = wojData;
        state.lastPowData = powData;

        baseBgLayer.clearLayers();
        wojFillGroup.clearLayers();
        wojBorderGroup.clearLayers();
        etnoGroup.clearLayers();
        powiatyGridLayer.clearLayers();
        state.countyLayers = [];
        state.wojItems = [];
        state.wojFillLayers = [];

        // Jednolity podkład pod Polską (eliminuje mikroskopijne szczeliny; interaktywny gdy obszary regionów są wyłączone)
        L.geoJSON(wojData, {
            pane: 'baseBgPane',
            interactive: true,
            style: { stroke: false, fillColor: (state.theme === 'print-bw' || state.noGrayBg) ? '#ffffff' : '#efefef', fillOpacity: 1 },
            onEachFeature: (feature, layer) => {
                const raw = feature.properties?.nazwa || feature.properties?.JPT_NAZWA_ || feature.properties?.name || feature.properties?.NAZWA || 'Województwo';
                const norm = normalizeWojName(raw);
                const dispName = formatWojDisplayName(norm);
                layer.on('mouseover', () => {
                    if (state.showEtnoAreas) return;
                    const hoverEl = document.getElementById('telemetry-hover');
                    if (hoverEl) hoverEl.textContent = `woj. ${dispName}`;
                });
                layer.on('mouseout', () => {
                    if (state.showEtnoAreas) return;
                    const hoverEl = document.getElementById('telemetry-hover');
                    if (hoverEl) hoverEl.textContent = 'Najedź na mapę';
                });
                layer.on('click', ev => {
                    if (state.measure.active) {
                        L.DomEvent.stopPropagation(ev);
                        addMeasurePoint(ev.latlng);
                        return;
                    }
                    if (state.pinMode.active) {
                        L.DomEvent.stopPropagation(ev);
                        openPinPopover(null, ev.latlng, ev.containerPoint);
                        return;
                    }
                    if (state.showEtnoAreas || state.quiz.active) return;
                    L.DomEvent.stopPropagation(ev);
                    openVoivodeshipPopup(norm, ev.latlng);
                });
            }
        }).addTo(baseBgLayer);

        // Opcjonalne kolorowe wypełnienie 16 województw
        L.geoJSON(wojData, {
            pane: 'wojFillPane',
            interactive: false,
            style: { stroke: false, fillColor: '#e2e8f0', fillOpacity: 1 },
            onEachFeature: (feature, layer) => {
                const bounds = layer.getBounds();
                if (!bounds || !bounds.isValid()) return;
                const raw = feature.properties?.nazwa || feature.properties?.JPT_NAZWA_ || feature.properties?.name || feature.properties?.NAZWA || 'Województwo';
                const norm = normalizeWojName(raw);
                state.wojFillLayers.push({ id: norm, name: formatWojDisplayName(norm), layer, bounds });
            }
        }).addTo(wojFillGroup);

        // Województwa: granice i rastry odległości dla etykiet
        L.geoJSON(wojData, {
            pane: 'wojPane',
            interactive: false,
            style: { color: '#0f172a', weight: 1.85, fill: false, opacity: 0.92 },
            onEachFeature: (feature, layer) => {
                const bounds = layer.getBounds();
                if (!bounds || !bounds.isValid()) return;
                const raw = feature.properties?.nazwa || feature.properties?.JPT_NAZWA_ || feature.properties?.name || feature.properties?.NAZWA || 'Województwo';
                const norm = normalizeWojName(raw);
                const raster = buildAreaRaster([feature.geometry], bounds);
                state.wojItems.push({ id: norm, name: norm, bounds, raster });
            }
        }).addTo(wojBorderGroup);

        // Powiaty
        L.geoJSON(powData, {
            pane: 'etnoPane',
            onEachFeature: (feature, layer) => {
                const bounds = layer.getBounds();
                if (!bounds || !bounds.isValid()) return;
                const rawProp = feature.properties?.nazwa || feature.properties?.JPT_NAZWA_ || feature.properties?.name || feature.properties?.NAZWA || 'Powiat';
                const rawClean = cleanCountyDisplayName(rawProp);
                const countyNorm = normalizeCountyName(rawProp);
                const interiorPt = getGuaranteedInteriorPoint(feature.geometry, bounds);
                const wojNorm = findVoivodeshipForPoint(interiorPt.lat, interiorPt.lng, feature, bounds);
                const countyKey = wojNorm ? `${wojNorm}|${countyNorm}` : countyNorm;
                const areaKm2 = calcGeomAreaKm2(feature.geometry);

                const obj = { feature, layer, rawName: rawClean, countyNorm, wojNorm, countyKey, bounds, areaKm2, regId: null, reg: null };
                state.countyLayers.push(obj);

                layer.on('mouseover', () => {
                    state.hoveredCounty = obj;
                    const hoverEl = document.getElementById('telemetry-hover');
                    if (hoverEl) {
                        hoverEl.textContent = state.quiz.active
                            ? `pow. ${obj.rawName} (${obj.wojNorm || '—'})`
                            : `pow. ${obj.rawName} · ${obj.reg ? obj.reg.name : '—'}`;
                    }
                    if (!state.measure.active && !state.labelEditMode) {
                        const isQuizHi = state.quiz.active && (
                            (state.quiz.question?.type === 'identify-county' && obj.countyKey === state.quiz.question.targetCountyKey) ||
                            (state.quiz.question?.solved && obj.regId === state.quiz.question.targetRegId)
                        );
                        if (!isQuizHi) {
                            layer.setStyle({
                                color: state.theme === 'print-bw' ? '#000000' : '#0f172a',
                                weight: 2.0,
                                opacity: 0.85
                            });
                            if (layer.bringToFront) layer.bringToFront();
                        }
                    }
                });
                layer.on('mouseout', () => {
                    if (state.hoveredCounty === obj) state.hoveredCounty = null;
                    const hoverEl = document.getElementById('telemetry-hover');
                    if (hoverEl) hoverEl.textContent = 'Najedź na mapę';
                    layer.setStyle(getCountyStyle(obj));
                });
                layer.on('click', ev => {
                    L.DomEvent.stopPropagation(ev);
                    if (state.measure.active) {
                        addMeasurePoint(ev.latlng);
                        return;
                    }
                    if (state.pinMode.active) {
                        openPinPopover(null, ev.latlng, ev.containerPoint);
                        return;
                    }
                    if (state.quiz.active) {
                        handleQuizCountyClick(obj);
                        return;
                    }
                    if (state.compare.open && obj.regId) {
                        if (obj.regId !== state.compare.regA) {
                            state.compare.regB = obj.regId;
                            renderComparePanel();
                            applyRegionColors();
                            showToast(`Porównano z: ${obj.reg ? obj.reg.name : obj.regId}`);
                        }
                        return;
                    }
                    if (state.reassignMode) {
                        openCountyAssignPopover(obj, ev.containerPoint);
                        return;
                    }
                    openCountyPopup(obj, ev.latlng);
                });
            }
        }).addTo(etnoGroup);

        // Opcjonalna wewnętrzna siatka powiatów
        L.geoJSON(powData, {
            pane: 'powiatyPane',
            interactive: false,
            style: { color: '#475569', weight: 0.45, opacity: 0.42, fill: false }
        }).addTo(powiatyGridLayer);

        rebuildEtnoDerivedLayers(false);
        buildContextAndRivers();
        buildGraticule();
        rebuildCityMarkers();
        buildSkansenMarkers();

        // Synchronizacja widoczności wszystkich warstw po odświeżeniu z localStorage
        state.showEtnoAreas ? (map.addLayer(etnoGroup), map.addLayer(etnoBorderGroup)) : (map.removeLayer(etnoGroup), map.removeLayer(etnoBorderGroup));
        state.showWojAreas ? map.addLayer(wojFillGroup) : map.removeLayer(wojFillGroup);
        state.showWojBorders ? map.addLayer(wojBorderGroup) : map.removeLayer(wojBorderGroup);
        state.showCountyGrid ? map.addLayer(powiatyGridLayer) : map.removeLayer(powiatyGridLayer);
        state.showMacroBorders ? map.addLayer(macroBorderGroup) : map.removeLayer(macroBorderGroup);
        state.showRivers ? map.addLayer(riverLayer) : map.removeLayer(riverLayer);
        state.showSkanseny ? map.addLayer(skansenLayer) : map.removeLayer(skansenLayer);
        state.showContext ? map.addLayer(contextLayer) : map.removeLayer(contextLayer);
        state.showGraticule ? map.addLayer(graticuleLayer) : map.removeLayer(graticuleLayer);
        if (state.savedView) {
            map.setView([state.savedView.lat, state.savedView.lng], state.savedView.zoom, { animate: false });
        } else {
            const fitPad = isMobileViewport() ? [12, 12] : [22, 22];
            map.fitBounds(POLAND_BOUNDS, { padding: fitPad, animate: false });
        }
        state.geoReady = true;

        rebuildUserPinMarkers();
        if (state.pendingHashUi) {
            const h = state.pendingHashUi;
            state.pendingHashUi = null;
            if (h.macro && MACROREGIONS.some(m => m.id === h.macro)) {
                setSpotlightMacro(h.macro);
            } else if (h.spot && regionById.has(h.spot)) {
                setSpotlightRegion(h.spot);
            }
            if (Array.isArray(h.cmp) && h.cmp.length === 2 && regionById.has(h.cmp[0]) && regionById.has(h.cmp[1])) {
                openComparePanel(h.cmp[0], h.cmp[1]);
            }
        } else if (state.spotlightRegionId && regionById.has(state.spotlightRegionId)) {
            setSpotlightRegion(state.spotlightRegionId);
        }
        syncVisibleCityTiers();
        syncZoomUI();
        renderZaboryOverlay();
        renderWw2Overlay();
        renderCurvedRiverLabels();
        updateScaleBar();
        scheduleLabelsUpdate();
        document.getElementById('loading-overlay').classList.add('is-hidden');
    }

    async function loadGeoData() {
        const token = ++state.geoLoadToken;
        state.neighborFetchToken++;
        state.cachedNeighborGeom = null;
        state.neighborFetchFailed = false;
        state.neighborFetchPromise = null;
        const ov = document.getElementById('loading-overlay');
        const sp = document.getElementById('loading-spinner');
        const lt = document.getElementById('loading-title');
        const ld = document.getElementById('loading-detail');
        const la = document.getElementById('loading-actions');
        ov.classList.remove('is-hidden');
        sp.style.display = 'block';
        la.style.display = 'none';
        lt.textContent = 'Pobieranie granic Polski (PRG / GUGiK)…';
        ld.textContent = 'Ładowanie 16 województw i 380 powiatów w formacie GeoJSON.';
        try {
            const [wojData, powData] = await Promise.all([
                fetchJsonWithFallback(WOJ_URLS),
                fetchJsonWithFallback(POW_URLS)
            ]);
            if (token !== state.geoLoadToken) return;
            state.localWoj = null;
            state.localPow = null;
            ingestGeoData(wojData, powData);
        } catch (err) {
            if (token !== state.geoLoadToken) return;
            sp.style.display = 'none';
            la.style.display = 'flex';
            lt.textContent = 'Nie udało się pobrać granic z internetu';
            ld.textContent = 'Sprawdź połączenie sieciowe albo wczytaj własne pliki GeoJSON (zakładka Legenda).';
        }
    }

    // Silnik unikania kolizji i rozmieszczania etykiet (inline-block + obrót + linie odniesienia)
    function buildWrapVariants(text, allowWrap) {
        const clean = String(text || '').trim();
        const out = [clean];
        if (!allowWrap || clean.length < 13 || clean.includes('\n')) return out;
        // Preferuj podział przed nawiasem
        const pIdx = clean.indexOf(' (');
        if (pIdx > 2) out.push(clean.slice(0, pIdx) + '\n' + clean.slice(pIdx + 1));
        // Unikaj osieroconych polskich spójników (i, w, z, a, o, u)
        const words = clean.split(' ');
        if (words.length >= 2) {
            let bestSplit = -1, bestDiff = Infinity;
            for (let i = 1; i < words.length; i++) {
                if (/^[iwzaou]$/i.test(words[i - 1])) continue;
                const l = words.slice(0, i).join(' '), r = words.slice(i).join(' ');
                const diff = Math.abs(l.length - r.length);
                if (diff < bestDiff) { bestDiff = diff; bestSplit = i; }
            }
            if (bestSplit > 0) {
                const wrapped = words.slice(0, bestSplit).join(' ') + '\n' + words.slice(bestSplit).join(' ');
                if (!out.includes(wrapped)) out.push(wrapped);
            }
        }
        if (clean.includes('-') && !clean.includes(' ')) {
            const hy = clean.replace('-', '-\n');
            if (!out.includes(hy)) out.push(hy);
        }
        return out;
    }

    function computeRotatedBox(cx, cy, w, h, deg) {
        const rad = (deg || 0) * Math.PI / 180;
        const ca = Math.abs(Math.cos(rad)), sa = Math.abs(Math.sin(rad));
        const rw = w * ca + h * sa;
        const rh = w * sa + h * ca;
        return { cx, cy, w, h, rot: deg || 0, x1: cx - rw / 2, y1: cy - rh / 2, x2: cx + rw / 2, y2: cy + rh / 2 };
    }

    function boxesOverlap(a, b, pad) {
        return !(a.x2 + pad <= b.x1 || b.x2 + pad <= a.x1 || a.y2 + pad <= b.y1 || b.y2 + pad <= a.y1);
    }

    function isInsideViewport(b, mw, mh) {
        return b.x1 >= 3 && b.y1 >= 3 && b.x2 <= mw - 3 && b.y2 <= mh - 3;
    }

    let labelsTimer = null;
    function scheduleLabelsUpdate() {
        clearTimeout(labelsTimer);
        labelsTimer = setTimeout(updateLabels, 25);
    }

    function updateLabels() {
        if (state.isDraggingLabel) {
            state.pendingLabelsUpdate = true;
            return;
        }
        state.pendingLabelsUpdate = false;
        const overlay = document.getElementById('labels-overlay');
        const measurer = document.getElementById('label-measurer');
        overlay.innerHTML = '';
        leaderSvg.innerHTML = '';
        state.hiddenLabelMeta = [];

        const mapRect = map.getContainer().getBoundingClientRect();
        const mw = mapRect.width, mh = mapRect.height;
        if (mw < 40 || mh < 40) return;

        const tl = map.containerPointToLayerPoint([0, 0]);
        const x0 = tl.x, y0 = tl.y;
        overlay.style.left = `${x0}px`;
        overlay.style.top = `${y0}px`;
        overlay.style.width = `${mw}px`;
        overlay.style.height = `${mh}px`;
        leaderSvg.style.left = `${x0}px`;
        leaderSvg.style.top = `${y0}px`;
        leaderSvg.setAttribute('width', mw);
        leaderSvg.setAttribute('height', mh);
        leaderSvg.setAttribute('viewBox', `0 0 ${mw} ${mh}`);

        const isCompactScreen = state.layout !== 'sheet' && mw < 640;
        const minResScale = isCompactScreen ? 0.92 : 0.75;
        const resScale = state.autoScaleLabels
            ? Math.max(minResScale, Math.min(1.34, Math.sqrt((mw * mh) / (1100 * 780))))
            : 1;
        const gScale = (state.fonts.global / 100) * resScale;
        const effCityTier = getEffectiveMaxCityTier();
        const pinnedCitySet = new Set(state.pinnedCities);
        const forcedSet = new Set(state.forcedLabels);
        const mapBounds = map.getBounds();

        const buildTasks = [];

        // Miasta (z ograniczeniem liczby mniejszych miast mierzonych w jednym widoku dla płynności)
        if (state.showCityLabels) {
            const cityCandidates = [];
            for (const ct of CITIES) {
                const isPinned = pinnedCitySet.has(ct.name);
                if (!isPinned && ct.tier > effCityTier) continue;
                const pt = map.latLngToContainerPoint([ct.lat, ct.lng]);
                if (pt.x < -30 || pt.x > mw + 30 || pt.y < -30 || pt.y > mh + 30) continue;
                const key = `city:${ct.name}`;
                const isForced = forcedSet.has(key);
                const isManual = Boolean(state.labelOffsets[key]);
                cityCandidates.push({ ct, pt, key, isPinned, isForced, isManual });
            }
            cityCandidates.sort((a, b) =>
                (b.isPinned - a.isPinned) ||
                (b.isForced - a.isForced) ||
                (b.isManual - a.isManual) ||
                (b.ct.prio - a.ct.prio)
            );
            let minorCount = 0;
            const MINOR_CITY_MEASURE_CAP = 180;
            for (const item of cityCandidates) {
                const { ct, pt, key, isPinned, isForced, isManual } = item;
                if (ct.tier >= 4 && !isPinned && !isForced && !isManual) {
                    if (minorCount >= MINOR_CITY_MEASURE_CAP) continue;
                    minorCount++;
                }
                const st = state.labelStyles[key] || {};
                const baseSize = ct.name === 'Warszawa' ? 12.2
                    : (ct.cap ? 10.6
                    : (ct.tier === 2 ? 9.4
                    : (ct.tier === 3 ? 8.9
                    : (isPinned ? 9.0
                    : (ct.tier === 4 ? 8.3 : 7.8)))));
                const baseFz = baseSize * gScale * (state.fonts.city / 100) * (st.scale || 1);
                const tierCls = ct.cap ? ' lbl-city-cap' : (isPinned ? ' lbl-city-pinned' : (ct.tier >= 4 ? ' lbl-city-minor' : ''));
                const dotR = state.showCityDots ? (getCityDotRadius(ct, isPinned) + (ct.tier >= 4 && !isPinned ? 0.4 : 0.7)) : 0;
                buildTasks.push({
                    key, kind: 'city', cityTier: ct.tier, pinned: isPinned, text: ct.name,
                    cls: `map-label lbl-city${tierCls} ${st.bg ? 'lbl-has-bg' : 'lbl-no-bg'}`,
                    anchor: pt, baseFz, prio: isPinned ? Math.max(ct.prio, 75) : ct.prio,
                    rot: st.rot || 0, dotR, hasBg: !!st.bg, forced: isForced
                });
            }
        }

        // Województwa
        if (state.showWojLabels) {
            for (const w of state.wojItems) {
                if (!w.bounds.intersects(mapBounds)) continue;
                const key = `woj:${w.id}`;
                const st = state.labelStyles[key] || {};
                const hasBg = st.bg !== undefined ? st.bg : (state.theme === 'print-bw');
                const baseFz = 10.5 * gScale * (state.fonts.woj / 100) * (st.scale || 1);
                buildTasks.push({
                    key, kind: 'woj', text: w.name, cls: `map-label lbl-woj ${hasBg ? 'lbl-has-bg' : 'lbl-no-bg'}`,
                    item: w, baseFz, prio: 66, rot: st.rot || 0, hasBg, forced: forcedSet.has(key)
                });
            }
        }

        // Regiony etnograficzne (ukryte podczas quizu)
        if (state.showEtnoLabels && !state.quiz.active) {
            for (const r of state.regionItems) {
                if (!r.bounds.intersects(mapBounds)) continue;
                const key = `etno:${r.id}`;
                const st = state.labelStyles[key] || {};
                const hasBg = st.bg !== undefined ? st.bg : (state.theme === 'print-bw');
                const minEtnoFz = isCompactScreen ? 8.4 : 7.2;
                const baseFz = Math.max(minEtnoFz, Math.min(11.4, (7.6 + Math.sqrt(r.areaKm2) / 38))) * gScale * (state.fonts.etno / 100) * (st.scale || 1);
                buildTasks.push({
                    key, kind: 'etno', text: r.name, cls: `map-label lbl-etno ${hasBg ? 'lbl-has-bg' : 'lbl-no-bg'}`,
                    item: r, baseFz, prio: 50 + Math.min(20, r.areaKm2 / 1200), rot: st.rot || 0, hasBg, forced: forcedSet.has(key)
                });
            }
        }

        // Zabory
        if (state.showZabory && state.showZaboryLabels) {
            for (const z of ZABORY) {
                const pt = map.latLngToContainerPoint(z.labelPos);
                if (pt.x < -40 || pt.x > mw + 40 || pt.y < -40 || pt.y > mh + 40) continue;
                const key = `zabory:${z.id}`;
                const st = state.labelStyles[key] || {};
                const baseFz = 10.2 * gScale * (st.scale || 1);
                buildTasks.push({
                    key, kind: 'zabory', text: z.name, cls: `map-label lbl-zabory ${st.bg === false ? 'lbl-no-bg' : ''}`,
                    anchor: pt, baseFz, prio: 46, rot: st.rot || 0, hasBg: st.bg !== false, forced: forcedSet.has(key)
                });
            }
        }

        // II RP / II wojna światowa (1939–1941)
        if (state.showWw2 && state.showWw2Labels) {
            for (const z of WW2_ZONES) {
                const pt = map.latLngToContainerPoint(z.labelPos);
                if (pt.x < -60 || pt.x > mw + 60 || pt.y < -40 || pt.y > mh + 40) continue;
                const key = `ww2:${z.id}`;
                const st = state.labelStyles[key] || {};
                const baseFz = 9.4 * gScale * (st.scale || 1);
                buildTasks.push({
                    key, kind: 'ww2', text: z.name, cls: `map-label lbl-ww2 ${st.bg === false ? 'lbl-no-bg' : ''}`,
                    anchor: pt, baseFz, prio: 72, rot: st.rot || 0, hasBg: st.bg !== false, forced: forcedSet.has(key)
                });
            }
            for (const hc of WW2_HISTORICAL_CITIES) {
                const pt = map.latLngToContainerPoint([hc.lat, hc.lng]);
                if (pt.x < -40 || pt.x > mw + 40 || pt.y < -30 || pt.y > mh + 30) continue;
                const key = `ww2city:${hc.id}`;
                const st = state.labelStyles[key] || {};
                const baseFz = 8.9 * gScale * (st.scale || 1);
                buildTasks.push({
                    key, kind: 'ww2city', text: hc.name, cls: `map-label lbl-ww2-city ${st.bg ? 'lbl-has-bg' : 'lbl-no-bg'}`,
                    anchor: pt, baseFz, prio: 45, rot: st.rot || 0, dotR: 5.5, hasBg: !!st.bg, forced: forcedSet.has(key)
                });
            }
        }

        // Skanseny
        if (state.showSkanseny && state.showSkansenLabels) {
            for (const s of SKANSENY) {
                const pt = map.latLngToContainerPoint([s.lat, s.lng]);
                if (pt.x < -20 || pt.x > mw + 20 || pt.y < -20 || pt.y > mh + 20) continue;
                const key = `skansen:${s.id}`;
                const st = state.labelStyles[key] || {};
                buildTasks.push({
                    key, kind: 'skansen', text: s.name, cls: `map-label lbl-skansen ${st.bg === false ? 'lbl-no-bg' : 'lbl-has-bg'}`,
                    anchor: pt, baseFz: 8.6 * gScale * (st.scale || 1), prio: 40, rot: st.rot || 0, dotR: 9, hasBg: st.bg !== false, forced: forcedSet.has(key)
                });
            }
        }

        // Pasma górskie
        if (state.showMountains) {
            for (const mt of MOUNTAINS) {
                const pt = map.latLngToContainerPoint([mt.lat, mt.lng]);
                if (pt.x < -30 || pt.x > mw + 30 || pt.y < -30 || pt.y > mh + 30) continue;
                const key = `mountain:${mt.id}`;
                const st = state.labelStyles[key] || {};
                const rot = typeof st.rot === 'number' ? st.rot : mt.rot;
                buildTasks.push({
                    key, kind: 'mountain', text: mt.name, cls: `map-label lbl-mountain ${st.bg ? 'lbl-has-bg' : 'lbl-no-bg'}`,
                    anchor: pt, baseFz: 9.2 * gScale * (st.scale || 1), prio: 36, rot, hasBg: !!st.bg, forced: forcedSet.has(key)
                });
            }
        }

        // Rzeki (tylko gdy wyłączono łukowe SVG)
        if (state.showRivers && !state.showRiverCurved) {
            const curZoom = map.getZoom();
            for (const rv of RIVERS) {
                if (rv.hideLabel) continue;
                if (typeof rv.minLabelZoom === 'number' && curZoom < rv.minLabelZoom) continue;
                const off = Array.isArray(rv.labelOffsets) && rv.labelOffsets.length
                    ? rv.labelOffsets[rv.labelOffsets.length - 1]
                    : (typeof rv.labelOffset === 'number' ? rv.labelOffset : 0.5);
                const mid = sampleLatLngAlongRiver(getSmoothedRiverCoords(rv), off);
                const pt = map.latLngToContainerPoint(mid);
                if (pt.x < -40 || pt.x > mw + 40 || pt.y < -40 || pt.y > mh + 40) continue;
                const key = `river:${rv.id}`;
                const st = state.labelStyles[key] || {};
                const tier = rv.tier || 1;
                buildTasks.push({
                    key, kind: 'river', text: rv.name, cls: `map-label lbl-river ${st.bg ? 'lbl-has-bg' : 'lbl-no-bg'}`,
                    anchor: pt, baseFz: (tier === 1 ? 9.1 : 8.0) * gScale * (st.scale || 1), prio: tier === 1 ? 34 : 28, rot: st.rot || 0, hasBg: !!st.bg, forced: forcedSet.has(key)
                });
            }
        }

        // Kontekst (Bałtyk i sąsiedzi)
        if (state.showContext) {
            for (const cx of CONTEXT_LABELS) {
                const pt = map.latLngToContainerPoint([cx.lat, cx.lng]);
                if (pt.x < 10 || pt.x > mw - 10 || pt.y < 10 || pt.y > mh - 10) continue;
                const key = `ctx:${cx.id}`;
                const st = state.labelStyles[key] || {};
                buildTasks.push({
                    key, kind: 'context', text: cx.name, cls: `map-label ${cx.kind === 'sea' ? 'lbl-sea' : 'lbl-context'} ${st.bg ? 'lbl-has-bg' : ''}`,
                    anchor: pt, baseFz: (cx.kind === 'sea' ? 11.2 : 9.4) * gScale * (st.scale || 1), prio: 25, rot: st.rot || 0, hasBg: !!st.bg, forced: forcedSet.has(key)
                });
            }
        }

        // Masowy pomiar w ukrytym kontenerze inline-block (jeden reflow)
        measurer.innerHTML = '';
        const measureRefs = [];
        for (const t of buildTasks) {
            const variants = buildWrapVariants(t.text, state.wrapLabels && (t.kind === 'etno' || t.kind === 'woj'));
            t.variants = variants.map(v => {
                const d = document.createElement('div');
                d.className = t.cls;
                d.style.fontSize = `${t.baseFz.toFixed(2)}px`;
                d.textContent = v;
                measurer.appendChild(d);
                const ref = { text: v, w: 0, h: 0 };
                measureRefs.push({ ref, el: d });
                return ref;
            });
        }
        for (const item of measureRefs) {
            const r = item.el.getBoundingClientRect();
            item.ref.w = r.width || 24;
            item.ref.h = r.height || 12;
        }
        measurer.innerHTML = '';

        // Przeszkody stałe (kropki miast, ikony skansenów, strzałka północy, podziałka, podpis autora)
        const placed = [];
        const dotObstacles = [];
        if (state.showCityDots) {
            for (const cd of state.cityDots) {
                const p = map.latLngToContainerPoint([cd.city.lat, cd.city.lng]);
                if (p.x < -15 || p.x > mw + 15 || p.y < -15 || p.y > mh + 15) continue;
                const obsPad = cd.city.tier >= 4 && !cd.pinned ? 0.6 : 1.5;
                dotObstacles.push({
                    owner: `city:${cd.city.name}`,
                    tier: cd.city.tier,
                    pinned: Boolean(cd.pinned),
                    x1: p.x - cd.r - obsPad, y1: p.y - cd.r - obsPad,
                    x2: p.x + cd.r + obsPad, y2: p.y + cd.r + obsPad
                });
            }
        }
        if (state.showSkanseny) {
            for (const s of SKANSENY) {
                const p = map.latLngToContainerPoint([s.lat, s.lng]);
                if (p.x < -15 || p.x > mw + 15 || p.y < -15 || p.y > mh + 15) continue;
                dotObstacles.push({ owner: `skansen:${s.id}`, x1: p.x - 9, y1: p.y - 9, x2: p.x + 9, y2: p.y + 9 });
            }
        }
        const addOverlayObstacle = (el, pad = 4) => {
            if (!el) return;
            const cs = window.getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return;
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) return;
            placed.push({
                x1: Math.max(0, r.left - mapRect.left - pad),
                y1: Math.max(0, r.top - mapRect.top - pad),
                x2: Math.min(mw, r.right - mapRect.left + pad),
                y2: Math.min(mh, r.bottom - mapRect.top + pad)
            });
        };
        if (state.showNorthArrow) addOverlayObstacle(document.getElementById('north-arrow'), 4);
        addOverlayObstacle(document.querySelector('.scale-bar'), 4);
        if (state.layout === 'fullscreen') addOverlayObstacle(document.getElementById('map-author-credit'), 3);
        if (isSheetHeaderOverlay()) addOverlayObstacle(document.getElementById('sheet-header'), 6);

        const SUPPORTS_LEADER_KINDS = new Set(['city', 'skansen', 'etno']);
        const rendered = [];
        const placedKeys = new Set();

        const clipLeaderSegment = (anchor, box, dotR) => {
            const dx = box.cx - anchor.x;
            const dy = box.cy - anchor.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 1) return null;
            const ux = dx / dist;
            const uy = dy / dist;
            const startOff = dotR ? dotR + 2 : 0;
            const x1 = anchor.x + ux * startOff;
            const y1 = anchor.y + uy * startOff;
            const halfW = (box.x2 - box.x1) / 2 + 3;
            const halfH = (box.y2 - box.y1) / 2 + 3;
            const tx = Math.abs(ux) > 1e-6 ? halfW / Math.abs(ux) : Infinity;
            const ty = Math.abs(uy) > 1e-6 ? halfH / Math.abs(uy) : Infinity;
            const endBack = Math.min(tx, ty);
            if (dist - startOff - endBack < 5) return null;
            return {
                x1,
                y1,
                x2: box.cx - ux * endBack,
                y2: box.cy - uy * endBack
            };
        };

        const commitLabel = (t, box, text, fz, leadAnchor) => {
            const el = document.createElement('div');
            el.className = t.cls;
            if (state.inspectedLabelKey === t.key) el.classList.add('is-inspected');
            el.dataset.labelKey = t.key;
            el.dataset.labelText = t.text;
            el.dataset.labelRot = String(t.rot || 0);
            el.style.left = `${box.cx.toFixed(1)}px`;
            el.style.top = `${box.cy.toFixed(1)}px`;
            el.style.fontSize = `${fz.toFixed(2)}px`;
            el.style.setProperty('--lbl-rot', `${t.rot || 0}deg`);
            el.textContent = text;
            overlay.appendChild(el);

            let ownLeaderLine = null;
            if (leadAnchor && Math.hypot(box.cx - leadAnchor.x, box.cy - leadAnchor.y) > 16) {
                const seg = clipLeaderSegment(leadAnchor, box, t.dotR || 0);
                if (seg) {
                    const ln = document.createElementNS(svgNS, 'line');
                    ln.setAttribute('data-leader-for', t.key);
                    ln.setAttribute('x1', seg.x1.toFixed(1));
                    ln.setAttribute('y1', seg.y1.toFixed(1));
                    ln.setAttribute('x2', seg.x2.toFixed(1));
                    ln.setAttribute('y2', seg.y2.toFixed(1));
                    ln.setAttribute('stroke', state.theme === 'print-bw' ? '#000' : '#475569');
                    ln.setAttribute('stroke-width', '0.85');
                    ln.setAttribute('stroke-opacity', '0.72');
                    leaderSvg.appendChild(ln);
                    ownLeaderLine = ln;
                }
            }

            // Przeciąganie / inspektor w trybie edycji (tylko LPM/dotyk, blokuje przesuwanie mapy)
            el.addEventListener('click', ev => { if (state.labelEditMode) ev.stopPropagation(); });
            el.addEventListener('dblclick', ev => { if (state.labelEditMode) ev.stopPropagation(); });
            el.addEventListener('mousedown', ev => { if (state.labelEditMode) ev.stopPropagation(); });
            el.addEventListener('touchstart', ev => { if (state.labelEditMode) ev.stopPropagation(); }, { passive: true });
            el.addEventListener('pointerdown', ev => {
                if (!state.labelEditMode) return;
                if (ev.pointerType === 'mouse' && ev.button !== 0) return;
                ev.stopPropagation();
                clearTimeout(labelsTimer);
                const anc = getTaskBaseAnchor(t);
                const currentVariantIdx = Math.max(0, t.variants.findIndex(vv => vv.text === text));
                const baseOff = state.labelOffsets[t.key] || {
                    dx: box.cx - anc.x,
                    dy: box.cy - anc.y,
                    wrapped: text.includes('\n'),
                    variantIdx: currentVariantIdx
                };
                const startX = ev.clientX, startY = ev.clientY;
                const pointerId = ev.pointerId;
                let moved = false;
                let pushedUndo = false;
                let finished = false;
                const wasDragging = map.dragging.enabled();
                if (wasDragging) map.dragging.disable();
                state.isDraggingLabel = true;
                try { el.setPointerCapture(pointerId); } catch (_) {}

                const onMove = mv => {
                    if (mv.pointerId !== pointerId) return;
                    const dx = mv.clientX - startX, dy = mv.clientY - startY;
                    if (Math.hypot(dx, dy) > 3) moved = true;
                    if (!moved) return;
                    if (!pushedUndo) {
                        pushUndoSnapshot();
                        pushedUndo = true;
                        if (ownLeaderLine) ownLeaderLine.style.display = 'none';
                        document.getElementById('county-assign-popover').classList.remove('is-open');
                        map.closePopup();
                        if (state.inspectedLabelKey) closeLabelInspector();
                    }
                    const pad = 12;
                    const clampedX = Math.max(pad, Math.min(mw - pad, anc.x + baseOff.dx + dx));
                    const clampedY = Math.max(pad, Math.min(mh - pad, anc.y + baseOff.dy + dy));
                    state.labelOffsets[t.key] = {
                        dx: clampedX - anc.x,
                        dy: clampedY - anc.y,
                        wrapped: typeof baseOff.wrapped === 'boolean' ? baseOff.wrapped : text.includes('\n'),
                        variantIdx: typeof baseOff.variantIdx === 'number' ? baseOff.variantIdx : currentVariantIdx
                    };
                    el.style.left = `${clampedX.toFixed(1)}px`;
                    el.style.top = `${clampedY.toFixed(1)}px`;
                };

                const finishDrag = upEv => {
                    if (finished) return;
                    if (upEv && typeof upEv.pointerId === 'number' && upEv.pointerId !== pointerId) return;
                    finished = true;
                    state.isDraggingLabel = false;
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', finishDrag);
                    window.removeEventListener('pointercancel', finishDrag);
                    window.removeEventListener('blur', finishDrag);
                    try {
                        if (el.hasPointerCapture && el.hasPointerCapture(pointerId)) {
                            el.releasePointerCapture(pointerId);
                        }
                    } catch (_) {}
                    if (wasDragging) map.dragging.enable();
                    if (moved || state.pendingLabelsUpdate) {
                        updateLabels();
                        if (moved) scheduleSavePrefs();
                    } else {
                        if (ownLeaderLine) ownLeaderLine.style.display = '';
                        openLabelInspector(t, box.cx, box.cy);
                    }
                };

                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', finishDrag);
                window.addEventListener('pointercancel', finishDrag);
                window.addEventListener('blur', finishDrag);
            });

            placed.push(box);
            placedKeys.add(t.key);
            rendered.push(t.key);
        };

        function getTaskBaseAnchor(t) {
            if (t.anchor) return t.anchor;
            const best = t.item.raster.anchors[0];
            return map.latLngToContainerPoint([best.lat, best.lng]);
        }

        const collidesAny = (box, ownerKey, pad, ignoreMinorCityDots = false) => {
            for (const p of placed) if (boxesOverlap(box, p, pad)) return true;
            for (const d of dotObstacles) {
                if (ignoreMinorCityDots && d.tier >= 4 && !d.pinned) continue;
                if (boxesOverlap(box, d, d.owner === ownerKey ? 0 : 1)) return true;
            }
            return false;
        };

        function placeSimpleAnchorTask(t, scaleFactor, allowLeader) {
            if (placedKeys.has(t.key)) return true;
            const sc = parseFloat(scaleFactor) || 1;
            const anc = t.anchor;
            const off = state.labelOffsets[t.key];
            const v = t.variants[0];
            const w = v.w * sc, h = v.h * sc, fz = t.baseFz * sc;

            if (off) {
                const box = computeRotatedBox(anc.x + off.dx, anc.y + off.dy, w, h, t.rot);
                if (box.x2 < 0 || box.x1 > mw || box.y2 < 0 || box.y1 > mh) return false;
                const showLead = state.leaderLines && SUPPORTS_LEADER_KINDS.has(t.kind);
                commitLabel(t, box, v.text, fz, showLead ? anc : null);
                return true;
            }
            const dr = t.dotR || 0;
            const rad = (t.rot || 0) * Math.PI / 180;
            const rw = w * Math.abs(Math.cos(rad)) + h * Math.abs(Math.sin(rad));
            const rh = w * Math.abs(Math.sin(rad)) + h * Math.abs(Math.cos(rad));
            const candidates = dr > 0
                ? [
                    [0, -(dr + rh / 2 + 2)], [0, dr + rh / 2 + 2],
                    [dr + rw / 2 + 3, 0], [-(dr + rw / 2 + 3), 0],
                    [dr + rw / 2 + 2, -(dr + rh / 2)], [-(dr + rw / 2 + 2), -(dr + rh / 2)],
                    [dr + rw / 2 + 2, dr + rh / 2], [-(dr + rw / 2 + 2), dr + rh / 2]
                  ]
                : [[0, 0], [0, -10], [0, 10], [12, 0], [-12, 0]];

            for (const [dx, dy] of candidates) {
                const box = computeRotatedBox(anc.x + dx, anc.y + dy, w, h, t.rot);
                if (!isInsideViewport(box, mw, mh)) continue;
                const cPad = t.kind === 'city' && t.cityTier >= 4 && !t.pinned ? 1.0 : 1.5;
                if (!collidesAny(box, t.key, cPad)) {
                    commitLabel(t, box, v.text, fz, null);
                    return true;
                }
            }
            const allowCityLeader = t.kind === 'city' && (t.cityTier <= 3 || t.pinned || t.forced);
            if (allowLeader && state.leaderLines && (allowCityLeader || t.kind === 'skansen')) {
                const radii = [26, 42, 58, 76];
                for (const rad of radii) {
                    for (let a = 0; a < 360; a += 30) {
                        const radA = a * Math.PI / 180;
                        const cx = anc.x + Math.cos(radA) * rad, cy = anc.y + Math.sin(radA) * rad;
                        const box = computeRotatedBox(cx, cy, w, h, t.rot);
                        if (!isInsideViewport(box, mw, mh)) continue;
                        if (!collidesAny(box, t.key, 2.0)) {
                            commitLabel(t, box, v.text, fz, anc);
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        function placeAreaTask(t, scaleFactor, allowLeader) {
            if (placedKeys.has(t.key)) return true;
            const item = t.item;
            if (!item || !item.raster) return false;
            const sc = parseFloat(scaleFactor) || 1;
            const baseAnc = getTaskBaseAnchor(t);
            const off = state.labelOffsets[t.key];
            const fz = t.baseFz * sc;

            if (off) {
                let v = t.variants[0];
                if (typeof off.variantIdx === 'number' && off.variantIdx >= 0 && off.variantIdx < t.variants.length) {
                    v = t.variants[off.variantIdx];
                } else if (off.wrapped !== false) {
                    v = t.variants[1] || t.variants[0];
                }
                const box = computeRotatedBox(baseAnc.x + off.dx, baseAnc.y + off.dy, v.w * sc, v.h * sc, t.rot);
                if (box.x2 < 0 || box.x1 > mw || box.y2 < 0 || box.y1 > mh) return false;
                let showLead = state.leaderLines && SUPPORTS_LEADER_KINDS.has(t.kind);
                if (showLead && t.kind === 'etno') {
                    const ll = map.containerPointToLatLng([box.cx, box.cy]);
                    if (isPointInRaster(item.raster, ll.lat, ll.lng)) showLead = false;
                }
                commitLabel(t, box, v.text, fz, showLead ? baseAnc : null);
                return true;
            }

            const jitter = [[0, 0], [0, -14], [0, 14], [18, 0], [-18, 0], [16, -12], [-16, 12], [-16, -12], [16, 12], [0, -24], [0, 24]];
            let best = null, bestScore = -1e9;
            for (const va of t.variants) {
                const w = va.w * sc, h = va.h * sc;
                for (let ai = 0; ai < item.raster.anchors.length; ai++) {
                    const ancPt = map.latLngToContainerPoint([item.raster.anchors[ai].lat, item.raster.anchors[ai].lng]);
                    for (const [jx, jy] of jitter) {
                        if (ai > 2 && (jx !== 0 || jy !== 0)) continue;
                        const cx = ancPt.x + jx, cy = ancPt.y + jy;
                        const box = computeRotatedBox(cx, cy, w, h, t.rot);
                        if (!isInsideViewport(box, mw, mh)) continue;
                        if (collidesAny(box, t.key, 1.5, state.labelPriority === 'regiony')) continue;
                        // Ocena, ile narożników etykiety leży wewnątrz własnego regionu/województwa (z uwzględnieniem obrotu)
                        let inScore = 0;
                        const rotRad = (t.rot || 0) * Math.PI / 180;
                        const cosR = Math.cos(rotRad), sinR = Math.sin(rotRad);
                        const rotPt = (ox, oy) => [cx + ox * cosR - oy * sinR, cy + ox * sinR + oy * cosR];
                        const pts5 = [
                            [cx, cy],
                            rotPt(-w * 0.4, -h * 0.35),
                            rotPt(w * 0.4, -h * 0.35),
                            rotPt(-w * 0.4, h * 0.35),
                            rotPt(w * 0.4, h * 0.35)
                        ];
                        for (const [px, py] of pts5) {
                            const ll = map.containerPointToLatLng([px, py]);
                            if (isPointInRaster(item.raster, ll.lat, ll.lng)) inScore += 10;
                        }
                        const score = inScore - ai * 3.5 - (jx || jy ? 2 : 0) - (va.text.includes('\n') ? 1.5 : 0);
                        if (score > bestScore) { bestScore = score; best = { box, text: va.text }; }
                    }
                }
            }
            if (best) {
                commitLabel(t, best.box, best.text, fz, null);
                return true;
            }
            if (allowLeader && state.leaderLines && t.kind === 'etno') {
                const va = t.variants[t.variants.length - 1] || t.variants[0];
                const w = va.w * sc, h = va.h * sc;
                let bestLead = null;
                let bestLeadScore = -1e9;
                for (const rad of [30, 48, 66, 86]) {
                    for (let a = 0; a < 360; a += 30) {
                        const radA = a * Math.PI / 180;
                        const cx = baseAnc.x + Math.cos(radA) * rad, cy = baseAnc.y + Math.sin(radA) * rad;
                        const box = computeRotatedBox(cx, cy, w, h, t.rot);
                        if (!isInsideViewport(box, mw, mh)) continue;
                        if (collidesAny(box, t.key, 2.0)) continue;
                        const ll = map.containerPointToLatLng([cx, cy]);
                        const insidePl = isPointInPoland(ll.lat, ll.lng) ? 45 : -30;
                        const insideOwn = isPointInRaster(item.raster, ll.lat, ll.lng) ? 35 : 0;
                        const scVal = insideOwn + insidePl - rad * 0.45;
                        if (scVal > bestLeadScore) {
                            bestLeadScore = scVal;
                            bestLead = box;
                        }
                    }
                    if (bestLead && bestLeadScore > 15) break;
                }
                if (bestLead) {
                    commitLabel(t, bestLead, va.text, fz, baseAnc);
                    return true;
                }
            }
            return false;
        }

        const runLayerPass = (tasks, scaleFactor, allowLeader) => {
            for (const t of tasks) {
                if (t.kind === 'city' || t.kind === 'skansen' || t.kind === 'mountain' || t.kind === 'river' || t.kind === 'zabory' || t.kind === 'ww2' || t.kind === 'ww2city' || t.kind === 'context') {
                    placeSimpleAnchorTask(t, scaleFactor, allowLeader);
                } else {
                    placeAreaTask(t, scaleFactor, allowLeader);
                }
            }
        };

        const byKind = k => buildTasks.filter(t => t.kind === k).sort((a, b) => (b.forced - a.forced) || (b.prio - a.prio));
        const cityTasks = byKind('city');
        const majorCityTasks = cityTasks.filter(t => t.cityTier <= 3 || t.pinned || t.forced);
        const minorCityTasks = cityTasks.filter(t => t.cityTier >= 4 && !t.pinned && !t.forced);
        const wojTasks = byKind('woj');
        const etnoTasks = byKind('etno');
        const zaboryTasks = byKind('zabory');
        const ww2Tasks = byKind('ww2');
        const ww2CityTasks = byKind('ww2city');
        const skansenTasks = byKind('skansen');
        const mountainTasks = byKind('mountain');
        const riverTasks = byKind('river');
        const contextTasks = byKind('context');

        // Przebieg 0: etykiety przesunięte ręcznie mają pierwszeństwo, aby automatyka mogła je ominąć
        const manualTasks = buildTasks.filter(t => Boolean(state.labelOffsets[t.key]));
        runLayerPass(manualTasks, '1.00', false);

        // Przebieg 0b: etykiety jawnie wymuszone przez użytkownika
        const forcedOnly = buildTasks.filter(t => t.forced && !placedKeys.has(t.key));
        runLayerPass(forcedOnly, '1.00', false);
        if (state.leaderLines) runLayerPass(forcedOnly, '0.86', true);

        // Kolejność wg priorytetu (mniejsze miasta tier 4–5 nie wypychają nazw województw ani regionów w trybie regiony)
        const primaryOrder = state.labelPriority === 'regiony'
            ? [etnoTasks, majorCityTasks, wojTasks, minorCityTasks]
            : [majorCityTasks, wojTasks, minorCityTasks, etnoTasks];
        const leaderOrder = state.labelPriority === 'regiony'
            ? [etnoTasks, majorCityTasks, wojTasks]
            : [majorCityTasks, wojTasks, etnoTasks];

        // Przebieg 1: pełny rozmiar
        for (const grp of primaryOrder) runLayerPass(grp, '1.00', false);
        // Przebieg 2: subtelne zmniejszenie w ciasnych miejscach
        if (state.autoFitLabels) {
            for (const grp of primaryOrder) runLayerPass(grp, '0.86', false);
            if (!isCompactScreen) {
                for (const grp of primaryOrder) runLayerPass(grp, '0.76', false);
            }
        }
        // Przebieg 3: linie odniesienia dla gęstych skupisk (bez drobnych miast tier 4–5)
        if (state.leaderLines) {
            for (const grp of leaderOrder) runLayerPass(grp, '0.86', true);
        }

        // Warstwy kontekstowe o niższym priorytecie
        runLayerPass(zaboryTasks, '1.00', false);
        if (state.autoFitLabels) runLayerPass(zaboryTasks, '0.86', false);
        runLayerPass(ww2Tasks, '1.00', false);
        if (state.autoFitLabels) runLayerPass(ww2Tasks, '0.86', false);
        runLayerPass(ww2CityTasks, '1.00', false);
        if (state.autoFitLabels) runLayerPass(ww2CityTasks, '0.88', false);
        runLayerPass(skansenTasks, '1.00', false);
        if (state.leaderLines) runLayerPass(skansenTasks, '0.90', true);
        runLayerPass(mountainTasks, '1.00', false);
        runLayerPass(riverTasks, '1.00', false);
        runLayerPass(contextTasks, '1.00', false);

        // Ostatnia linia obrony: wymuszone etykiety, które nie zmieściły się bezkolizyjnie
        for (const t of buildTasks) {
            if (!t.forced || placedKeys.has(t.key)) continue;
            const anc = getTaskBaseAnchor(t);
            const v = (t.kind === 'etno' || t.kind === 'woj') ? (t.variants[1] || t.variants[0]) : t.variants[0];
            const cy = anc.y - (t.dotR ? t.dotR + v.h / 2 + 2 : 0);
            const box = computeRotatedBox(anc.x, cy, v.w, v.h, t.rot);
            if (box.x2 < 0 || box.x1 > mw || box.y2 < 0 || box.y1 > mh) continue;
            commitLabel(t, box, v.text, t.baseFz, null);
        }

        if (state.inspectedLabelKey && !placedKeys.has(state.inspectedLabelKey)) {
            state.inspectedLabelKey = null;
            document.getElementById('label-inspector').classList.remove('is-open');
        }

        // Statystyka i lista ukrytych etykiet
        const total = buildTasks.length;
        const hidden = buildTasks.filter(t => !placedKeys.has(t.key));
        state.hiddenLabelMeta = hidden.map(t => ({ key: t.key, text: t.text.replace(/\n/g, ' ') }));
        document.getElementById('label-stats-text').textContent = `Widoczne etykiety: ${rendered.length} / ${total}`;
        document.getElementById('hidden-labels-summary').textContent = `Ukryte etykiety (${hidden.length})`;
        const chipsEl = document.getElementById('hidden-labels-chips');
        chipsEl.innerHTML = '';
        if (!hidden.length) {
            chipsEl.innerHTML = `<span style="font-size:10.5px;color:#15803d;">Wszystkie aktywne etykiety mieszczą się bez kolizji.</span>`;
        } else {
            const MAX_HIDDEN_CHIPS = 60;
            for (const h of state.hiddenLabelMeta.slice(0, MAX_HIDDEN_CHIPS)) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'chip-btn';
                b.textContent = h.text;
                b.addEventListener('click', () => {
                    if (!state.forcedLabels.includes(h.key)) {
                        pushUndoSnapshot();
                        state.forcedLabels.push(h.key);
                    }
                    updateLabels();
                    scheduleSavePrefs();
                });
                chipsEl.appendChild(b);
            }
            if (state.hiddenLabelMeta.length > MAX_HIDDEN_CHIPS) {
                const more = document.createElement('span');
                more.style.cssText = 'font-size:10.5px;color:#64748b;align-self:center;';
                more.textContent = `…oraz ${state.hiddenLabelMeta.length - MAX_HIDDEN_CHIPS} kolejnych (przybliż mapę).`;
                chipsEl.appendChild(more);
            }
        }
        document.getElementById('btn-clear-forced').style.display = state.forcedLabels.length ? 'inline-flex' : 'none';
    }

    // Legendy (ekranowa pogrupowana wg makroregionów + kompaktowa auto-dopasowana dla A4/A3)
    function renderLegends() {
        const filterQ = stripDiacritics(document.getElementById('inp-legend-search').value || '');
        const screenList = document.getElementById('screen-legend-list');
        screenList.innerHTML = '';

        const mapBounds = map.getBounds();
        const sortedWoj = state.wojFillLayers.slice().sort((a, b) => a.name.localeCompare(b.name, 'pl'));
        const sheetRegions = state.showEtnoAreas
            ? (state.cropLegendToView ? state.regionItems.filter(ri => ri.bounds.intersects(mapBounds)) : state.regionItems)
            : [];
        const sheetWojs = (!state.showEtnoAreas && state.showWojAreas)
            ? (state.cropLegendToView ? sortedWoj.filter(w => w.bounds.intersects(mapBounds)) : sortedWoj)
            : [];

        if (state.showWojAreas && sortedWoj.length) {
            const wFiltered = sortedWoj.filter(w => !filterQ || stripDiacritics(w.name).includes(filterQ));
            if (wFiltered.length) {
                const wh = document.createElement('div');
                wh.className = 'macro-group-head';
                wh.textContent = 'Województwa (16)';
                screenList.appendChild(wh);
                for (const w of wFiltered) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'screen-legend-item';
                    btn.innerHTML = `${createWojSwatchMarkup(w.id, 15, 11)}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(w.name)}</span>`;
                    btn.addEventListener('click', () => {
                        closeSidebarOnMobile();
                        map.fitBounds(w.bounds, { padding: isMobileViewport() ? [30, 30] : [50, 50], maxZoom: 8.2 });
                    });
                    screenList.appendChild(btn);
                }
            }
        }

        for (const m of MACROREGIONS) {
            const items = state.regionItems.filter(ri => ri.reg.macro === m.id && (!filterQ || stripDiacritics(ri.name).includes(filterQ)));
            if (!items.length) continue;
            const h = document.createElement('button');
            h.type = 'button';
            h.className = 'macro-group-head' + (state.spotlightMacroId === m.id ? ' is-spotlit' : '');
            h.title = `Kliknij, aby podświetlić makroregion: ${m.name}`;
            h.innerHTML = `<span>${escapeHtml(m.name)}</span><span style="font-weight:600;opacity:0.75;">${items.length}</span>`;
            h.addEventListener('click', () => {
                if (state.quiz.active) return;
                const toggleOff = state.spotlightMacroId === m.id;
                setSpotlightMacro(toggleOff ? null : m.id);
                if (!toggleOff) {
                    closeSidebarOnMobile();
                    const mb = L.latLngBounds([]);
                    for (const ri of items) mb.extend(ri.bounds);
                    if (mb.isValid()) map.fitBounds(mb, { padding: [36, 36], maxZoom: 7.8 });
                }
            });
            screenList.appendChild(h);
            for (const ri of items) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'screen-legend-item' + (state.spotlightRegionId === ri.id ? ' is-spotlit' : '');
                btn.innerHTML = `${createSwatchMarkup(ri.reg, 15, 11)}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(ri.name)}</span><span class="screen-legend-count">${ri.counties.length}</span>`;
                btn.addEventListener('click', () => {
                    if (state.quiz.active && state.quiz.question) {
                        if (state.quiz.question.type === 'identify-county' && !state.quiz.question.solved) {
                            handleQuizOptionAnswer(ri.id);
                        } else if (state.quiz.question.type === 'find-region' && !state.quiz.question.solved) {
                            showToast('W tym trybie wskaż szukany region bezpośrednio na mapie.');
                        }
                        return;
                    }
                    if (state.spotlightEnabled) setSpotlightRegion(state.spotlightRegionId === ri.id ? null : ri.id);
                    closeSidebarOnMobile();
                    openRegionCard(ri.id);
                    map.fitBounds(ri.bounds, getRegionCardFitOptions(8.2));
                });
                screenList.appendChild(btn);
            }
        }

        // Symbole dodatkowe (granice, rzeki, skanseny, zabory)
        const isBw = state.theme === 'print-bw';
        const syms = [];
        if (state.showWojBorders) syms.push(`<span class="sheet-symbol-item"><svg width="18" height="8"><line x1="0" y1="4" x2="18" y2="4" stroke="#0f172a" stroke-width="2"/></svg>Województwa</span>`);
        if (state.showCityDots) syms.push(`<span class="sheet-symbol-item"><svg width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="3.4" fill="${isBw ? '#000' : '#0f172a'}" stroke="#fff" stroke-width="1"/></svg>Miasta</span>`);
        if (state.showContext) syms.push(`<span class="sheet-symbol-item"><svg width="18" height="8"><line x1="0" y1="4" x2="18" y2="4" stroke="${isBw ? '#222' : '#64748b'}" stroke-width="1.2" stroke-dasharray="5,2,1,2"/></svg>Granice sąsiadów</span>`);
        if (state.showMacroBorders) syms.push(`<span class="sheet-symbol-item"><svg width="18" height="8"><line x1="0" y1="4" x2="18" y2="4" stroke="#000" stroke-width="2.4"/></svg>Makroregiony</span>`);
        if (state.showRivers) syms.push(`<span class="sheet-symbol-item"><svg width="20" height="9" viewBox="0 0 20 9"><path d="M1,6 C5,1.5 10,7.5 14.5,3.5 C16.5,2 18,2.3 19,2.8" fill="none" stroke="${isBw ? '#111' : '#0b74b8'}" stroke-width="1.8" stroke-linecap="round"/></svg>Rzeki i dopływy</span>`);
        if (state.showSkanseny) syms.push(`<span class="sheet-symbol-item"><svg width="11" height="11" viewBox="0 0 12 12"><rect width="12" height="12" rx="2" fill="${isBw ? '#111' : '#b45309'}"/><path d="M2.5,6.8 L6,3 L9.5,6.8 V9.5 H2.5 Z" fill="#fff"/></svg>Skanseny</span>`);
        if (state.showZabory) {
            for (const z of ZABORY) {
                const f = isBw ? `url(#${z.patId})` : z.color;
                syms.push(`<span class="sheet-symbol-item"><svg width="12" height="9"><rect x="0.5" y="0.5" width="11" height="8" fill="${f}" fill-opacity="${isBw ? 0.85 : 0.25}" stroke="${isBw ? '#000' : z.color}" stroke-width="1"/></svg>${z.name}</span>`);
            }
        }
        if (state.showWw2) {
            syms.push(`<span class="sheet-symbol-item"><svg width="18" height="8"><line x1="0" y1="4" x2="18" y2="4" stroke="${isBw ? '#000' : '#581c87'}" stroke-width="2.2"/></svg>Granica II RP (VIII 1939)</span>`);
            syms.push(`<span class="sheet-symbol-item"><svg width="18" height="8"><line x1="0" y1="4" x2="18" y2="4" stroke="${isBw ? '#000' : '#b91c1c'}" stroke-width="2.2" stroke-dasharray="5,3"/></svg>Linia Ribbentrop–Mołotow (28 IX 1939)</span>`);
            for (const z of WW2_ZONES) {
                const f = isBw ? `url(#${z.patId})` : z.color;
                syms.push(`<span class="sheet-symbol-item"><svg width="12" height="9"><rect x="0.5" y="0.5" width="11" height="8" fill="${f}" fill-opacity="${isBw ? 0.72 : 0.24}" stroke="${isBw ? '#000' : z.color}" stroke-width="1"/></svg>${escapeHtml(z.shortName)}</span>`);
            }
        }
        document.getElementById('legend-extra-symbols').innerHTML = syms.join('');
        document.getElementById('sheet-symbols').innerHTML = syms.join('');

        // Legenda arkusza A4/A3 (regiony etnograficzne albo 16 kolorowych województw)
        const grid = document.getElementById('sheet-legend-grid');
        grid.innerHTML = '';
        const hasSheetAreaItems = sheetRegions.length > 0 || sheetWojs.length > 0;
        grid.style.display = hasSheetAreaItems ? '' : 'none';
        document.getElementById('sheet-symbols').classList.toggle('is-solo', !hasSheetAreaItems);
        document.getElementById('sheet-legend-wrap').classList.toggle('is-empty', !hasSheetAreaItems && syms.length === 0);
        if (sheetRegions.length) {
            for (const ri of sheetRegions) {
                const div = document.createElement('div');
                div.className = 'sheet-legend-item';
                div.innerHTML = `${createSwatchMarkup(ri.reg, 12, 9)}<span>${escapeHtml(ri.name)}</span>`;
                grid.appendChild(div);
            }
        } else if (sheetWojs.length) {
            for (const w of sheetWojs) {
                const div = document.createElement('div');
                div.className = 'sheet-legend-item';
                div.innerHTML = `${createWojSwatchMarkup(w.id, 12, 9)}<span>${escapeHtml(w.name)}</span>`;
                grid.appendChild(div);
            }
        }
        autoFitSheetLegend();
    }

    // Auto-skalowanie czcionki i kolumn legendy arkusza (brak obcinania dolnych wierszy)
    function autoFitSheetLegend() {
        if (state.layout !== 'sheet' || !state.showSheetLegend) return;
        const wrap = document.getElementById('sheet-legend-wrap');
        const grid = document.getElementById('sheet-legend-grid');
        const count = grid.children.length;
        if (!count) return;
        let baseCols = 5;
        if (state.printLayout === 'sidebar') {
            baseCols = count <= 16 ? 1 : 2;
        } else {
            baseCols = count <= 16 ? 4 : (state.orientation === 'portrait' ? 4 : 5);
            if (count > 48 && state.orientation === 'landscape') baseCols = 6;
        }
        const sizes = state.printLayout === 'sidebar'
            ? [7.6, 7.1, 6.7, 6.2, 5.8, 5.3, 4.9, 4.5]
            : (state.printLayout === 'editorial' ? [7.0, 6.5, 6.0, 5.6, 5.1, 4.7, 4.4] : [7.4, 6.8, 6.3, 5.8, 5.3, 4.9, 4.5]);
        for (let extraCols = 0; extraCols <= 2; extraCols++) {
            grid.style.gridTemplateColumns = `repeat(${baseCols + extraCols}, minmax(0, 1fr))`;
            for (const fz of sizes) {
                grid.style.fontSize = `${fz}px`;
                grid.style.gap = `${fz < 6 ? 1.5 : 2.5}px ${extraCols > 0 ? 5 : 7}px`;
                if (wrap.scrollHeight <= wrap.clientHeight + 1) return;
            }
        }
    }

    function renderLegendsAndSyncMapSize() {
        const wrap = document.getElementById('map-viewport-wrap');
        const prevW = wrap ? wrap.clientWidth : 0;
        const prevH = wrap ? wrap.clientHeight : 0;

        renderLegends();

        if (state.layout === 'sheet' && wrap && (wrap.clientWidth !== prevW || wrap.clientHeight !== prevH)) {
            map.invalidateSize({ animate: false });
            updateScaleBar();
            renderZaboryOverlay();
            renderWw2Overlay();
            renderCurvedRiverLabels();
            scheduleLabelsUpdate();
        }
    }

    // Karta regionu i popupy powiatów / województw
    function openRegionCard(regId) {
        const ri = state.regionItems.find(r => r.id === regId);
        if (!ri) return;
        map.closePopup();
        if (state.compare.open) closeComparePanel();
        state.activeCardRegionId = regId;
        const det = getRegionDetails(regId);
        const macro = MACROREGIONS.find(m => m.id === ri.reg.macro);
        const regSkanseny = SKANSENY.filter(s => getSkansenRegId(s) === regId);
        const counties = ri.counties.slice().sort((a, b) => a.rawName.localeCompare(b.rawName, 'pl'));
        const topCities = (state.regionTopCities.get(regId) || []).slice(0, 5);
        const neighborIds = Array.from(state.regionNeighbors.get(regId) || [])
            .map(id => regionById.get(id))
            .filter(Boolean)
            .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
        const areaStr = Math.round(ri.areaKm2).toLocaleString('pl-PL').replace(/\s+/g, '\u00A0');

        document.getElementById('rc-swatch').innerHTML = createSwatchMarkup(ri.reg, 18, 14);
        document.getElementById('rc-title').textContent = ri.name;
        document.getElementById('rc-meta').textContent = `${macro ? macro.name : ''} · ~${areaStr}\u00A0km² · ${counties.length}\u00A0pow.`;

        let html = `<div class="region-card-row">${escapeHtml(det.note)}</div>` +
            `<div class="region-card-row"><strong>Strój i folklor:</strong> ${escapeHtml(det.dress)}</div>` +
            `<div class="region-card-row"><strong>Kuchnia:</strong> ${escapeHtml(det.cuisine)}</div>`;
        if (topCities.length) {
            html += `<div class="region-card-row"><strong>Główne miasta:</strong> ` +
                topCities.map(ct => `<button type="button" class="chip-btn" data-rc-city="${escapeHtml(ct.name)}">${escapeHtml(ct.name)}</button>`).join(' ') +
                `</div>`;
        }
        if (regSkanseny.length) {
            html += `<div class="region-card-row"><strong>Skanseny:</strong> ` +
                regSkanseny.map(s => `<button type="button" class="chip-btn" data-sk-id="${escapeHtml(s.id)}">${escapeHtml(s.name)}</button>`).join(' ') +
                `</div>`;
        }
        if (neighborIds.length) {
            html += `<div class="region-card-row"><strong>Sąsiednie regiony (${neighborIds.length}):</strong><div class="county-chips">` +
                neighborIds.map(nr => `<button type="button" class="chip-btn" data-rc-neighbor="${escapeHtml(nr.id)}">${escapeHtml(nr.name)}</button>`).join('') +
                `</div></div>`;
        }
        html += `<div class="region-card-row"><strong>Powiaty (${counties.length}):</strong><div class="county-chips">` +
            counties.map(c => `<button type="button" class="chip-btn" data-ckey="${escapeHtml(c.countyKey)}">${escapeHtml(c.rawName)}</button>`).join('') +
            `</div></div>` +
            `<div class="btn-row" style="margin-top:8px;">` +
            `<button type="button" id="rc-zoom-btn" class="btn btn-sm btn-primary" style="flex:1;">Przybliż</button>` +
            `<button type="button" id="rc-spot-btn" class="btn btn-sm" style="flex:1;">${state.spotlightRegionId === regId ? 'Cofnij podśw.' : 'Podświetl'}</button>` +
            `<button type="button" id="rc-cmp-btn" class="btn btn-sm" title="Porównaj z innym regionem">Porównaj</button>` +
            `</div>`;

        const body = document.getElementById('rc-body');
        body.innerHTML = html;
        body.querySelector('#rc-zoom-btn').addEventListener('click', () => map.fitBounds(ri.bounds, getRegionCardFitOptions(8.2)));
        body.querySelector('#rc-spot-btn').addEventListener('click', () => {
            const shouldEnable = state.spotlightRegionId !== regId;
            if (shouldEnable && !state.spotlightEnabled) {
                state.spotlightEnabled = true;
                document.getElementById('chk-spotlight').checked = true;
                scheduleSavePrefs();
            }
            setSpotlightRegion(shouldEnable ? regId : null);
        });
        body.querySelector('#rc-cmp-btn').addEventListener('click', () => openComparePanel(regId));
        body.querySelectorAll('[data-rc-city]').forEach(btn => {
            btn.addEventListener('click', () => {
                const ct = cityByName.get(btn.dataset.rcCity);
                if (!ct) return;
                map.setView([ct.lat, ct.lng], Math.max(map.getZoom(), 8.2));
                L.popup().setLatLng([ct.lat, ct.lng]).setContent(buildCityPopupHtml(ct)).openOn(map);
            });
        });
        body.querySelectorAll('[data-rc-neighbor]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nId = btn.dataset.rcNeighbor;
                const nRi = state.regionItems.find(r => r.id === nId);
                if (!nRi) return;
                if (state.spotlightRegionId) setSpotlightRegion(nId);
                openRegionCard(nId);
                map.fitBounds(nRi.bounds, getRegionCardFitOptions(8.2));
            });
        });
        body.querySelectorAll('[data-ckey]').forEach(btn => {
            btn.addEventListener('click', () => {
                const cObj = state.countyLayers.find(x => x.countyKey === btn.dataset.ckey);
                if (cObj) { map.fitBounds(cObj.bounds, getRegionCardFitOptions(8.9)); openCountyPopup(cObj); }
            });
        });
        body.querySelectorAll('[data-sk-id]').forEach(btn => {
            btn.addEventListener('click', () => {
                const s = SKANSENY.find(x => x.id === btn.dataset.skId);
                if (!s) return;
                if (!state.showSkanseny) {
                    state.showSkanseny = true;
                    document.getElementById('chk-skanseny').checked = true;
                    document.getElementById('chk-skansen-labels').disabled = false;
                    map.addLayer(skansenLayer);
                    syncViewPresetSelector();
                    renderLegendsAndSyncMapSize();
                    scheduleLabelsUpdate();
                    scheduleSavePrefs();
                }
                map.setView([s.lat, s.lng], Math.max(map.getZoom(), 8.6));
                L.popup().setLatLng([s.lat, s.lng]).setContent(`<strong>${escapeHtml(s.name)}</strong><br>${escapeHtml(s.full)}`).openOn(map);
            });
        });
        document.getElementById('region-card').classList.add('is-open');
    }

    function closeRegionCard() {
        state.activeCardRegionId = null;
        document.getElementById('region-card').classList.remove('is-open');
    }

    function refreshActiveCardSwatch() {
        if (!state.activeCardRegionId) return;
        const reg = regionById.get(state.activeCardRegionId);
        const swatchEl = document.getElementById('rc-swatch');
        if (reg && swatchEl) swatchEl.innerHTML = createSwatchMarkup(reg, 18, 14);
    }

    function closeTransientPopovers() {
        document.getElementById('county-assign-popover').classList.remove('is-open');
        const pinPop = document.getElementById('pin-popover');
        if (pinPop) pinPop.classList.remove('is-open');
        if (state.inspectedLabelKey) closeLabelInspector();
    }

    // Podświetlanie wybranego regionu lub całego makroregionu
    function setSpotlightMacro(macroId) {
        const validMacro = macroId && MACROREGIONS.find(m => m.id === macroId) ? macroId : null;
        if (validMacro && !state.showEtnoAreas && !state.quiz.active) {
            state.showEtnoAreas = true;
            document.getElementById('chk-etno-obszary').checked = true;
            map.addLayer(etnoGroup);
            map.addLayer(etnoBorderGroup);
            if (state.showWojAreas) {
                state.showWojAreas = false;
                document.getElementById('chk-woj-kolory').checked = false;
                map.removeLayer(wojFillGroup);
            }
            syncViewPresetSelector();
            scheduleSavePrefs();
        }
        if (validMacro && !state.spotlightEnabled) {
            state.spotlightEnabled = true;
            document.getElementById('chk-spotlight').checked = true;
            scheduleSavePrefs();
        }
        state.spotlightRegionId = null;
        state.spotlightMacroId = validMacro;
        const banner = document.getElementById('spotlight-banner');
        if (state.spotlightMacroId && !state.quiz.active && state.spotlightEnabled) {
            const m = MACROREGIONS.find(x => x.id === state.spotlightMacroId);
            document.getElementById('spotlight-text').textContent = `Makroregion: ${m.name}`;
            banner.classList.add('is-open');
        } else {
            banner.classList.remove('is-open');
        }
        applyRegionColors();
        renderLegendsAndSyncMapSize();
    }

    function setSpotlightRegion(regId) {
        const targetId = regId && regionById.has(regId) ? regId : null;
        if (targetId && !state.showEtnoAreas && !state.quiz.active) {
            state.showEtnoAreas = true;
            document.getElementById('chk-etno-obszary').checked = true;
            map.addLayer(etnoGroup);
            map.addLayer(etnoBorderGroup);
            if (state.showWojAreas) {
                state.showWojAreas = false;
                document.getElementById('chk-woj-kolory').checked = false;
                map.removeLayer(wojFillGroup);
            }
            syncViewPresetSelector();
            scheduleSavePrefs();
        }
        state.spotlightMacroId = null;
        state.spotlightRegionId = targetId;
        const banner = document.getElementById('spotlight-banner');
        if (state.spotlightRegionId && !state.quiz.active && state.spotlightEnabled) {
            const reg = regionById.get(state.spotlightRegionId);
            document.getElementById('spotlight-text').textContent = `Podświetlenie: ${reg.name}`;
            banner.classList.add('is-open');
        } else {
            banner.classList.remove('is-open');
        }
        if (state.activeCardRegionId) {
            const spotBtn = document.getElementById('rc-spot-btn');
            if (spotBtn) {
                spotBtn.textContent = state.spotlightRegionId === state.activeCardRegionId ? 'Cofnij podśw.' : 'Podświetl';
            }
        }
        applyRegionColors();
        renderLegendsAndSyncMapSize();
    }

    function openVoivodeshipPopup(wojNorm, latlng) {
        if (!wojNorm) return;
        closeTransientPopovers();
        const dispName = formatWojDisplayName(wojNorm);
        const counties = state.countyLayers.filter(c => c.wojNorm === wojNorm);
        const areaKm2 = counties.reduce((acc, c) => acc + c.areaKm2, 0);
        const caps = CITIES.filter(c => c.cap && c.woj === wojNorm).map(c => c.name);
        const regCounts = new Map();
        for (const c of counties) {
            if (!c.reg) continue;
            regCounts.set(c.reg.id, (regCounts.get(c.reg.id) || 0) + 1);
        }
        const topRegs = Array.from(regCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([id]) => regionById.get(id))
            .filter(Boolean);
        const regHtml = topRegs.length
            ? `<div style="margin-top:5px;font-size:11px;"><strong>Regiony etnograficzne (${topRegs.length}):</strong><div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:3px;">` +
              topRegs.slice(0, 6).map(r => `<button type="button" class="popup-action-btn" style="margin-top:0;padding:2px 6px;font-size:10.5px;" data-open-region-card="${escapeHtml(r.id)}">${escapeHtml(r.name)}</button>`).join('') +
              `</div></div>`
            : '';
        L.popup()
            .setLatLng(latlng)
            .setContent(
                `<div style="min-width:205px;">` +
                `<div style="font-weight:800;font-size:13px;">województwo ${escapeHtml(dispName)}</div>` +
                `<div style="font-size:11px;color:#475569;margin:2px 0;">Stolica: ${escapeHtml(caps.join(' / ') || '—')}</div>` +
                `<div style="font-size:11px;color:#475569;">Powiaty: ${counties.length} · ~${Math.round(areaKm2).toLocaleString('pl-PL')}\u00A0km²</div>` +
                regHtml +
                `</div>`
            ).openOn(map);
    }

    // Porównywarka dwóch regionów
    function openComparePanel(initialRegA, initialRegB) {
        if (!state.regionItems.length) {
            showToast('Poczekaj na załadowanie regionów.');
            return;
        }
        if (state.quiz.active) {
            showToast('Zakończ quiz przed porównaniem regionów.');
            return;
        }
        closeRegionCard();
        closeTransientPopovers();
        map.closePopup();
        closeSidebarOnMobile();

        const sorted = state.regionItems.slice().sort((a, b) => a.name.localeCompare(b.name, 'pl'));
        const aId = (initialRegA && regionById.has(initialRegA)) ? initialRegA : (state.compare.regA && regionById.has(state.compare.regA) ? state.compare.regA : sorted[0].id);
        let bId = (initialRegB && regionById.has(initialRegB) && initialRegB !== aId)
            ? initialRegB
            : (state.compare.regB && regionById.has(state.compare.regB) && state.compare.regB !== aId
                ? state.compare.regB
                : (sorted.find(r => r.id !== aId)?.id || aId));

        state.compare.open = true;
        state.compare.regA = aId;
        state.compare.regB = bId;

        if (!state.showEtnoAreas) {
            state.showEtnoAreas = true;
            document.getElementById('chk-etno-obszary').checked = true;
            if (state.showWojAreas) {
                state.showWojAreas = false;
                document.getElementById('chk-woj-kolory').checked = false;
                map.removeLayer(wojFillGroup);
            }
            map.addLayer(etnoGroup);
            map.addLayer(etnoBorderGroup);
            renderLegendsAndSyncMapSize();
        }

        document.getElementById('compare-panel').classList.add('is-open');
        const cmpBtn = document.getElementById('btn-hud-compare');
        if (cmpBtn) { cmpBtn.classList.add('is-active'); cmpBtn.setAttribute('aria-pressed', 'true'); }
        renderComparePanel();
        applyRegionColors();
    }

    function closeComparePanel() {
        if (!state.compare.open) return;
        state.compare.open = false;
        document.getElementById('compare-panel').classList.remove('is-open');
        const cmpBtn = document.getElementById('btn-hud-compare');
        if (cmpBtn) { cmpBtn.classList.remove('is-active'); cmpBtn.setAttribute('aria-pressed', 'false'); }
        applyRegionColors();
    }

    function renderComparePanel() {
        if (!state.compare.open) return;
        const sorted = state.regionItems.slice().sort((a, b) => a.name.localeCompare(b.name, 'pl'));
        const selA = document.getElementById('cmp-select-a');
        const selB = document.getElementById('cmp-select-b');
        const optsHtml = sorted.map(r => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`).join('');
        selA.innerHTML = optsHtml;
        selB.innerHTML = optsHtml;
        if (!regionById.has(state.compare.regA) && sorted[0]) state.compare.regA = sorted[0].id;
        if (!regionById.has(state.compare.regB) && sorted[1]) state.compare.regB = sorted[1].id;
        selA.value = state.compare.regA || '';
        selB.value = state.compare.regB || '';

        const riA = state.regionItems.find(r => r.id === state.compare.regA);
        const riB = state.regionItems.find(r => r.id === state.compare.regB);
        const body = document.getElementById('compare-body');
        if (!riA || !riB) { body.innerHTML = ''; return; }

        const sumArea = Math.max(1, riA.areaKm2 + riB.areaKm2);
        const pctA = (riA.areaKm2 / sumArea) * 100;
        const pctB = 100 - pctA;
        const colA = state.theme === 'print-bw' ? '#111111' : getRegionFillPaint(riA.reg);
        const colB = state.theme === 'print-bw' ? '#6b7280' : getRegionFillPaint(riB.reg);

        const buildCol = ri => {
            const det = getRegionDetails(ri.id);
            const macro = MACROREGIONS.find(m => m.id === ri.reg.macro);
            const voivs = Array.from(new Set(ri.counties.map(c => c.wojNorm).filter(Boolean))).map(formatWojDisplayName);
            const topCities = (state.regionTopCities.get(ri.id) || []).slice(0, 4).map(c => c.name);
            const skanseny = SKANSENY.filter(s => getSkansenRegId(s) === ri.id);
            return `<div class="compare-col">` +
                `<div class="compare-col-head">${createSwatchMarkup(ri.reg, 15, 11)}<span>${escapeHtml(ri.name)}</span></div>` +
                `<div class="region-card-row"><strong>Makroregion:</strong> ${escapeHtml(macro ? macro.name : '—')}</div>` +
                `<div class="region-card-row"><strong>Powierzchnia:</strong> ~${Math.round(ri.areaKm2).toLocaleString('pl-PL')}\u00A0km² (${ri.counties.length}\u00A0pow.)</div>` +
                `<div class="region-card-row"><strong>Województwa:</strong> ${escapeHtml(voivs.join(', ') || '—')}</div>` +
                `<div class="region-card-row"><strong>Główne miasta:</strong> ${escapeHtml(topCities.join(', ') || '—')}</div>` +
                `<div class="region-card-row"><strong>Strój i folklor:</strong> ${escapeHtml(det.dress)}</div>` +
                `<div class="region-card-row"><strong>Kuchnia:</strong> ${escapeHtml(det.cuisine)}</div>` +
                `<div class="region-card-row"><strong>Skanseny:</strong> ${skanseny.length ? escapeHtml(skanseny.map(s => s.name).join(', ')) : 'brak w bazie'}</div>` +
                `</div>`;
        };

        body.innerHTML =
            `<div class="compare-stat-bar-wrap">` +
            `<div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--ui-muted);">Porównanie powierzchni</div>` +
            `<div class="compare-bar-track">` +
            `<div class="compare-bar-seg" style="width:${pctA.toFixed(1)}%;background:${colA};"></div>` +
            `<div class="compare-bar-seg" style="width:${pctB.toFixed(1)}%;background:${colB};"></div>` +
            `</div>` +
            `<div class="compare-bar-labels">` +
            `<span>${Math.round(riA.areaKm2).toLocaleString('pl-PL')}\u00A0km² (${pctA.toFixed(0)}%)</span>` +
            `<span>${Math.round(riB.areaKm2).toLocaleString('pl-PL')}\u00A0km² (${pctB.toFixed(0)}%)</span>` +
            `</div></div>` +
            `<div class="compare-grid">${buildCol(riA)}${buildCol(riB)}</div>` +
            `<div class="btn-row" style="margin-top:8px;">` +
            `<button type="button" id="btn-cmp-fit-both" class="btn btn-sm btn-primary" style="flex:1;">Pokaż oba na mapie</button>` +
            `</div>`;

        body.querySelector('#btn-cmp-fit-both').addEventListener('click', () => {
            const both = L.latLngBounds([]);
            both.extend(riA.bounds);
            both.extend(riB.bounds);
            if (both.isValid()) map.fitBounds(both, { padding: [45, 45], maxZoom: 8.2 });
        });
    }

    // Narzędzie pomiaru odległości (linijka geodezyjna Haversine)
    function formatDistanceKm(km) {
        if (km < 1) return `${Math.round(km * 1000)}\u00A0m`;
        if (km < 100) return `${km.toFixed(1).replace('.', ',')}\u00A0km`;
        return `${Math.round(km).toLocaleString('pl-PL')}\u00A0km`;
    }

    function updateMeasureGraphics(previewLatLng) {
        measureLayer.clearLayers();
        const pts = state.measure.points;
        const undoBtn = document.getElementById('btn-measure-undo');
        if (undoBtn) undoBtn.disabled = pts.length === 0;

        let totalKm = 0;
        if (pts.length >= 2) {
            const latlngs = pts.map(p => [p.lat, p.lng]);
            L.polyline(latlngs, {
                pane: 'measurePane',
                color: '#ffffff',
                weight: 4.5,
                opacity: 0.9,
                interactive: false
            }).addTo(measureLayer);
            L.polyline(latlngs, {
                pane: 'measurePane',
                color: '#1d4ed8',
                weight: 2.5,
                opacity: 0.95,
                interactive: false
            }).addTo(measureLayer);

            for (let i = 1; i < pts.length; i++) {
                const segKm = haversineKm(pts[i - 1].lat, pts[i - 1].lng, pts[i].lat, pts[i].lng);
                totalKm += segKm;
                const midLat = (pts[i - 1].lat + pts[i].lat) / 2;
                const midLng = (pts[i - 1].lng + pts[i].lng) / 2;
                L.marker([midLat, midLng], {
                    pane: 'measurePane',
                    interactive: false,
                    icon: L.divIcon({
                        className: 'measure-dist-icon',
                        html: `<div class="measure-dist-label">${formatDistanceKm(segKm)}</div>`,
                        iconSize: null,
                        iconAnchor: [0, 0]
                    })
                }).addTo(measureLayer);
            }
        }

        let liveExtraKm = 0;
        if (previewLatLng && pts.length >= 1) {
            const last = pts[pts.length - 1];
            liveExtraKm = haversineKm(last.lat, last.lng, previewLatLng.lat, previewLatLng.lng);
            L.polyline([[last.lat, last.lng], [previewLatLng.lat, previewLatLng.lng]], {
                pane: 'measurePane',
                color: '#2563eb',
                weight: 1.8,
                dashArray: '5, 5',
                opacity: 0.78,
                interactive: false
            }).addTo(measureLayer);
        }

        pts.forEach((p, idx) => {
            L.circleMarker([p.lat, p.lng], {
                pane: 'measurePane',
                radius: idx === 0 || idx === pts.length - 1 ? 5 : 4,
                fillColor: idx === 0 ? '#16a34a' : '#1d4ed8',
                color: '#ffffff',
                weight: 2,
                fillOpacity: 1,
                interactive: false
            }).addTo(measureLayer);
        });

        const txtEl = document.getElementById('measure-text');
        if (txtEl) {
            if (pts.length === 0) {
                txtEl.textContent = 'Pomiar: kliknij pierwszy punkt na mapie';
            } else if (pts.length === 1) {
                txtEl.textContent = liveExtraKm > 0.05
                    ? `Pomiar: 1 pkt → ${formatDistanceKm(liveExtraKm)}`
                    : 'Pomiar: kliknij kolejny punkt na mapie';
            } else {
                const liveStr = liveExtraKm > 0.05 ? ` (+${formatDistanceKm(liveExtraKm)})` : '';
                txtEl.textContent = `Dystans (${pts.length} pkt): ${formatDistanceKm(totalKm)}${liveStr}`;
            }
        }
    }

    function startMeasure() {
        if (state.quiz.active) {
            showToast('Zakończ quiz przed pomiarem odległości.');
            return;
        }
        if (state.measure.active) return;
        closeTransientPopovers();
        map.closePopup();
        state.measure.active = true;
        state.measure.points = [];
        document.body.classList.add('measure-active');
        document.getElementById('measure-banner').classList.add('is-open');
        const btn = document.getElementById('btn-hud-measure');
        if (btn) { btn.classList.add('is-active'); btn.setAttribute('aria-pressed', 'true'); }
        updateMeasureGraphics(null);
    }

    function stopMeasure() {
        if (!state.measure.active) return;
        state.measure.active = false;
        state.measure.points = [];
        measureLayer.clearLayers();
        document.body.classList.remove('measure-active');
        document.getElementById('measure-banner').classList.remove('is-open');
        const btn = document.getElementById('btn-hud-measure');
        if (btn) { btn.classList.remove('is-active'); btn.setAttribute('aria-pressed', 'false'); }
    }

    function addMeasurePoint(latlng) {
        if (!state.measure.active || !latlng) return;
        state.measure.points.push({ lat: latlng.lat, lng: latlng.lng });
        updateMeasureGraphics(null);
    }

    function undoMeasurePoint() {
        if (!state.measure.points.length) return;
        state.measure.points.pop();
        updateMeasureGraphics(null);
    }

    function clearMeasurePoints() {
        state.measure.points = [];
        updateMeasureGraphics(null);
    }

    // Własne pinezki i notatki na mapie (zapisywane i eksportowane do SVG/PNG/PDF)
    function syncPinBannerUI() {
        const txt = document.getElementById('pin-banner-text');
        const clr = document.getElementById('btn-pins-clear-all');
        const cnt = state.userPins.length;
        if (txt) {
            txt.textContent = cnt
                ? `Pinezki (${cnt}): kliknij mapę, aby dodać, lub kliknij pinezkę, aby edytować`
                : 'Pinezki: kliknij miejsce na mapie, aby dodać notatkę';
        }
        if (clr) clr.style.display = cnt ? 'inline-flex' : 'none';
    }

    function startPinMode() {
        if (state.quiz.active) {
            showToast('Zakończ quiz przed dodawaniem pinezek.');
            return;
        }
        if (state.pinMode.active) return;
        stopMeasure();
        closeTransientPopovers();
        map.closePopup();
        state.pinMode.active = true;
        document.body.classList.add('pin-mode-active');
        document.getElementById('pin-banner').classList.add('is-open');
        const btn = document.getElementById('btn-hud-pin');
        if (btn) { btn.classList.add('is-active'); btn.setAttribute('aria-pressed', 'true'); }
        syncPinBannerUI();
    }

    function stopPinMode() {
        if (!state.pinMode.active) return;
        state.pinMode.active = false;
        state.pinMode.editingId = null;
        state.pinMode.draftLatLng = null;
        document.body.classList.remove('pin-mode-active');
        document.getElementById('pin-banner').classList.remove('is-open');
        document.getElementById('pin-popover').classList.remove('is-open');
        const btn = document.getElementById('btn-hud-pin');
        if (btn) { btn.classList.remove('is-active'); btn.setAttribute('aria-pressed', 'false'); }
    }

    function syncPinColorDots(colorHex) {
        state.pinMode.selectedColor = colorHex || '#dc2626';
        document.querySelectorAll('#pin-popover .pin-color-dot').forEach(dot => {
            dot.classList.toggle('is-selected', dot.dataset.pinColor === state.pinMode.selectedColor);
        });
    }

    function openPinPopover(existingPin, latlng, containerPt) {
        closeTransientPopovers();
        map.closePopup();
        const pop = document.getElementById('pin-popover');
        const inp = document.getElementById('pin-pop-label');
        const delBtn = document.getElementById('pin-pop-delete');
        const titleEl = document.getElementById('pin-pop-title');
        if (existingPin) {
            state.pinMode.editingId = existingPin.id;
            state.pinMode.draftLatLng = { lat: existingPin.lat, lng: existingPin.lng };
            titleEl.textContent = 'Edytuj pinezkę';
            inp.value = existingPin.label || '';
            syncPinColorDots(existingPin.color || '#dc2626');
            delBtn.style.display = 'inline-flex';
        } else {
            state.pinMode.editingId = null;
            state.pinMode.draftLatLng = { lat: latlng.lat, lng: latlng.lng };
            titleEl.textContent = 'Nowa pinezka';
            inp.value = '';
            syncPinColorDots(state.pinMode.selectedColor || '#dc2626');
            delBtn.style.display = 'none';
        }
        pop.classList.add('is-open');
        const pt = containerPt || map.latLngToContainerPoint([state.pinMode.draftLatLng.lat, state.pinMode.draftLatLng.lng]);
        positionStagePopover(pop, pt.x, pt.y, 14, -20, 248, 175);
        setTimeout(() => inp.focus(), 20);
    }

    function savePinFromPopover() {
        const ll = state.pinMode.draftLatLng;
        if (!ll) return;
        const label = (document.getElementById('pin-pop-label').value || '').trim().slice(0, 60) || 'Punkt na mapie';
        const color = state.pinMode.selectedColor || '#dc2626';
        if (state.pinMode.editingId) {
            const existing = state.userPins.find(p => p.id === state.pinMode.editingId);
            if (existing) {
                existing.label = label;
                existing.color = color;
            }
        } else {
            state.userPins.push({
                id: `pin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                lat: Number(ll.lat.toFixed(5)),
                lng: Number(ll.lng.toFixed(5)),
                label,
                color
            });
        }
        document.getElementById('pin-popover').classList.remove('is-open');
        rebuildUserPinMarkers();
        syncPinBannerUI();
        scheduleSavePrefs();
        showToast(state.pinMode.editingId ? `Zaktualizowano pinezkę: ${label}` : `Dodano pinezkę: ${label}`);
        state.pinMode.editingId = null;
        state.pinMode.draftLatLng = null;
    }

    function deletePinById(pinId) {
        const idx = state.userPins.findIndex(p => p.id === pinId);
        if (idx < 0) return;
        const removed = state.userPins.splice(idx, 1)[0];
        document.getElementById('pin-popover').classList.remove('is-open');
        rebuildUserPinMarkers();
        syncPinBannerUI();
        scheduleSavePrefs();
        showToast(`Usunięto pinezkę: ${removed.label}`);
    }

    function rebuildUserPinMarkers() {
        userPinsLayer.clearLayers();
        const isBw = state.theme === 'print-bw';
        for (const pin of state.userPins) {
            const col = isBw ? '#111111' : (pin.color || '#dc2626');
            const pinSvg = `<svg width="22" height="28" viewBox="0 0 24 30" style="display:block;filter:drop-shadow(0 2px 3px rgba(15,23,42,0.32));">` +
                `<path d="M12,1 C6.2,1 1.5,5.7 1.5,11.5 C1.5,19.2 12,29 12,29 C12,29 22.5,19.2 22.5,11.5 C22.5,5.7 17.8,1 12,1 Z" fill="${col}" stroke="#ffffff" stroke-width="1.8"/>` +
                `<circle cx="12" cy="11.5" r="3.8" fill="#ffffff"/></svg>`;
            const html = `<div class="user-pin-wrap">` +
                (pin.label ? `<div class="user-pin-label">${escapeHtml(pin.label)}</div>` : '') +
                pinSvg + `</div>`;
            const m = L.marker([pin.lat, pin.lng], {
                pane: 'userPinsPane',
                draggable: true,
                icon: L.divIcon({
                    className: 'user-pin-icon',
                    html,
                    iconSize: null,
                    iconAnchor: [0, 0]
                })
            }).addTo(userPinsLayer);
            m.on('click', ev => {
                L.DomEvent.stopPropagation(ev);
                if (state.measure.active) { addMeasurePoint(ev.latlng); return; }
                if (state.quiz.active) return;
                openPinPopover(pin, m.getLatLng(), map.latLngToContainerPoint(m.getLatLng()));
            });
            m.on('dragend', () => {
                const ll = m.getLatLng();
                pin.lat = Number(ll.lat.toFixed(5));
                pin.lng = Number(ll.lng.toFixed(5));
                scheduleSavePrefs();
            });
        }
    }

    // Tryb ciemny interfejsu
    function applyUiMode(mode, save = true) {
        state.uiMode = mode === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-ui-mode', state.uiMode);
        const btn = document.getElementById('btn-ui-dark');
        if (btn) {
            const isDark = state.uiMode === 'dark';
            btn.setAttribute('aria-pressed', String(isDark));
            btn.title = isDark ? 'Przełącz na jasny interfejs' : 'Przełącz na ciemny interfejs';
            btn.innerHTML = isDark
                ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
                : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
        }
        if (save) scheduleSavePrefs();
    }

    // Udostępnianie linku do aktualnego widoku mapy (#v=1&...)
    function buildShareHash() {
        const c = map.getCenter();
        const params = new URLSearchParams();
        params.set('v', '1');
        params.set('lat', c.lat.toFixed(4));
        params.set('lng', c.lng.toFixed(4));
        params.set('z', map.getZoom().toFixed(2));
        const presetId = detectActiveViewPresetId();
        if (presetId !== 'custom') {
            params.set('preset', presetId);
        } else {
            params.set('theme', state.theme);
            params.set('sub', state.subdivisionMode);
            params.set('cities', state.cityPreset);
            const flags = [
                state.showEtnoAreas ? 'ea' : '',
                state.showEtnoLabels ? 'el' : '',
                state.showWojAreas ? 'wa' : '',
                state.showWojBorders ? 'wb' : '',
                state.showWojLabels ? 'wl' : '',
                state.showMacroBorders ? 'mb' : '',
                state.showCountyGrid ? 'cg' : '',
                state.showCityDots ? 'cd' : '',
                state.showCityLabels ? 'cl' : '',
                state.showContext ? 'ctx' : '',
                state.showRivers ? 'rv' : '',
                state.showMountains ? 'mt' : '',
                state.showGraticule ? 'gr' : '',
                state.showSkanseny ? 'sk' : '',
                state.showZabory ? 'zb' : '',
                state.showWw2 ? 'ww2' : ''
            ].filter(Boolean).join(',');
            params.set('layers', flags);
        }
        if (state.spotlightRegionId) params.set('spot', state.spotlightRegionId);
        if (state.spotlightMacroId) params.set('macro', state.spotlightMacroId);
        if (state.compare.open && state.compare.regA && state.compare.regB) {
            params.set('cmp', `${state.compare.regA},${state.compare.regB}`);
        }
        if (state.noGrayBg) params.set('ng', '1');
        return `#${params.toString()}`;
    }

    async function copyShareLink() {
        const hash = buildShareHash();
        const fullUrl = `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`;
        try {
            window.history.replaceState(null, '', hash);
        } catch (_) {}
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(fullUrl);
                showToast('Skopiowano link do aktualnego widoku mapy!');
                return;
            }
        } catch (_) {}
        showToast('Zaktualizowano adres URL — skopiuj go z paska przeglądarki.');
    }

    function applyStateFromUrlHash() {
        const rawHash = (window.location.hash || '').replace(/^#/, '');
        if (!rawHash || !rawHash.includes('v=1')) return null;
        try {
            const p = new URLSearchParams(rawHash);
            const patch = {};
            const presetId = p.get('preset');
            if (presetId) {
                const pr = VIEW_PRESETS.find(x => x.id === presetId);
                if (pr) {
                    const c = pr.config;
                    Object.assign(patch, {
                        theme: c.theme, subdivisionMode: c.subdivisionMode,
                        showEtnoAreas: c.showEtnoAreas, showEtnoLabels: c.showEtnoLabels,
                        showWojAreas: Boolean(c.showWojAreas) && !c.showEtnoAreas,
                        showWojBorders: c.showWojBorders, showWojLabels: c.showWojLabels,
                        showMacroBorders: c.showMacroBorders, showCountyGrid: c.showCountyGrid,
                        cityPreset: c.cityPreset, showCityDots: c.showCityDots, showCityLabels: c.showCityLabels,
                        showContext: c.showContext, showRivers: c.showRivers, showRiverCurved: c.showRiverCurved,
                        showMountains: c.showMountains, showGraticule: c.showGraticule,
                        showNorthArrow: c.showNorthArrow, showSkanseny: c.showSkanseny,
                        showSkansenLabels: c.showSkansenLabels, showZabory: c.showZabory,
                        showZaboryLabels: c.showZaboryLabels, showWw2: Boolean(c.showWw2),
                        showWw2Labels: c.showWw2Labels !== false, labelPriority: c.labelPriority,
                        opacity: { etno: c.opacityEtno },
                        saturation: { etno: c.saturationEtno },
                        fonts: { ...c.fonts },
                        sheetTitle: pr.sheetTitle
                    });
                }
            } else {
                const theme = p.get('theme');
                if (['screen', 'print-color', 'print-bw'].includes(theme)) patch.theme = theme;
                const sub = p.get('sub');
                if (['standard', 'extended'].includes(sub)) patch.subdivisionMode = sub;
                const cities = p.get('cities');
                if (['capitals', 'top30', 'extended42', 'top100', 'all'].includes(cities)) patch.cityPreset = cities;
                const layersParam = p.get('layers');
                if (layersParam !== null) {
                    const set = new Set(layersParam.split(',').filter(Boolean));
                    patch.showEtnoAreas = set.has('ea');
                    patch.showEtnoLabels = set.has('el');
                    patch.showWojAreas = set.has('wa') && !patch.showEtnoAreas;
                    patch.showWojBorders = set.has('wb');
                    patch.showWojLabels = set.has('wl');
                    patch.showMacroBorders = set.has('mb');
                    patch.showCountyGrid = set.has('cg');
                    patch.showCityDots = set.has('cd');
                    patch.showCityLabels = set.has('cl');
                    patch.showContext = set.has('ctx');
                    patch.showRivers = set.has('rv');
                    patch.showMountains = set.has('mt');
                    patch.showGraticule = set.has('gr');
                    patch.showSkanseny = set.has('sk');
                    patch.showZabory = set.has('zb');
                    patch.showWw2 = set.has('ww2');
                }
            }
            const lat = parseFloat(p.get('lat'));
            const lng = parseFloat(p.get('lng'));
            const z = parseFloat(p.get('z'));
            if (Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(z)) {
                patch.savedView = {
                    lat: Math.max(47, Math.min(57, lat)),
                    lng: Math.max(11, Math.min(27, lng)),
                    zoom: Math.max(4.8, Math.min(10.5, z))
                };
            }
            if (p.get('ng') === '1') patch.noGrayBg = true;
            if (Object.keys(patch).length) {
                applyPresetObj(patch, false);
            }
            const cmpRaw = p.get('cmp') || '';
            const cmpParts = cmpRaw.split(',').filter(Boolean);
            return {
                spot: p.get('spot') || null,
                macro: p.get('macro') || null,
                cmp: cmpParts.length === 2 ? cmpParts : null
            };
        } catch (_) {
            return null;
        }
    }

    function openCountyPopup(cObj, latlng) {
        if (cObj.layer && cObj.layer.closeTooltip) cObj.layer.closeTooltip();
        closeTransientPopovers();
        const regName = cObj.reg ? cObj.reg.name : 'Nieprzypisany';
        const det = cObj.reg ? getRegionDetails(cObj.reg.id) : null;
        const pos = latlng || getGuaranteedInteriorPoint(cObj.feature.geometry, cObj.bounds);
        L.popup()
            .setLatLng(pos)
            .setContent(
                `<div style="min-width:190px;">` +
                `<div style="font-weight:800;font-size:13px;">powiat ${escapeHtml(cObj.rawName)}</div>` +
                `<div style="font-size:11px;color:#475569;margin:2px 0;">Woj.: ${escapeHtml(cObj.wojNorm || '—')} · ~${Math.round(cObj.areaKm2).toLocaleString('pl-PL')} km²</div>` +
                `<div style="font-size:11.5px;margin-top:4px;"><strong>Region:</strong> ${escapeHtml(regName)}</div>` +
                (det ? `<div style="font-size:10.8px;color:#475569;margin-top:3px;">${escapeHtml(det.note)}</div>` : '') +
                (cObj.reg ? `<button type="button" class="popup-action-btn" data-open-region-card="${escapeHtml(cObj.reg.id)}">Otwórz kartę regionu</button>` : '') +
                `</div>`
            ).openOn(map);
    }

    // Przeliczenie pozycji popovera względem .stage (stałego kontenera niezależnego od scrolla arkusza)
    function positionStagePopover(pop, mapX, mapY, offX, offY, fallbackW, fallbackH) {
        if (isMobileViewport()) {
            pop.style.left = '';
            pop.style.top = '';
            return;
        }
        const stageEl = document.querySelector('.stage');
        const sr = stageEl.getBoundingClientRect();
        const mr = map.getContainer().getBoundingClientRect();
        const popW = pop.offsetWidth || fallbackW;
        const popH = pop.offsetHeight || fallbackH;
        const rawX = (mr.left - sr.left) + mapX + offX;
        const rawY = (mr.top - sr.top) + mapY + offY;
        const maxX = Math.max(10, sr.width - popW - 10);
        const maxY = Math.max(10, sr.height - popH - 10);
        pop.style.left = `${Math.max(10, Math.min(maxX, rawX))}px`;
        pop.style.top = `${Math.max(10, Math.min(maxY, rawY))}px`;
    }

    // Edytor przypisania powiatów
    function openCountyAssignPopover(cObj, containerPt) {
        if (cObj.layer && cObj.layer.closeTooltip) cObj.layer.closeTooltip();
        map.closePopup();
        if (state.inspectedLabelKey) closeLabelInspector();
        state.assignedCounty = cObj;
        const pop = document.getElementById('county-assign-popover');
        document.getElementById('cap-title').textContent = `Pow. ${cObj.rawName}`;
        document.getElementById('cap-sub').textContent = `Woj.: ${cObj.wojNorm || '—'} · Obecnie: ${cObj.reg ? cObj.reg.name : '—'}`;
        const sel = document.getElementById('cap-select');
        sel.innerHTML = Array.from(regionById.values())
            .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
            .map(r => `<option value="${escapeHtml(r.id)}" ${r.id === cObj.regId ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('');
        pop.classList.add('is-open');
        positionStagePopover(pop, containerPt.x, containerPt.y, 12, 12, 248, 165);
    }

    function updateCustomAssignUI() {
        const entries = Object.entries(state.customCountyMap || {});
        const inactive = entries.filter(([, regId]) => !regionById.has(regId)).length;
        const box = document.getElementById('custom-assign-box');
        const txt = document.getElementById('custom-assign-text');
        if (entries.length > 0) {
            box.style.display = 'block';
            txt.textContent = `Własne przypisania powiatów: ${entries.length}` + (inactive ? ` (nieaktywne w tym podziale: ${inactive}).` : '.');
        } else {
            box.style.display = 'none';
        }
    }

    function syncInspectedLabelClass() {
        document.querySelectorAll('#labels-overlay .map-label.is-inspected').forEach(node => {
            node.classList.remove('is-inspected');
        });
        if (!state.inspectedLabelKey) return;
        document.querySelectorAll('#labels-overlay .map-label').forEach(node => {
            if (node.dataset.labelKey === state.inspectedLabelKey) {
                node.classList.add('is-inspected');
            }
        });
    }

    // Inspektor pojedynczej etykiety (obrót, rozmiar, białe tło, reset)
    function openLabelInspector(task, cx, cy) {
        map.closePopup();
        document.getElementById('county-assign-popover').classList.remove('is-open');
        state.inspectedLabelKey = task.key;
        state.inspUndoArmed = true;
        const st = state.labelStyles[task.key] || {};
        const rot = typeof st.rot === 'number' ? st.rot : (task.rot || 0);
        const sc = Math.round((st.scale || 1) * 100);
        document.getElementById('insp-title').textContent = task.text.replace(/\n/g, ' ');
        document.getElementById('insp-rot').value = String(rot);
        document.getElementById('insp-rot-val').textContent = `${rot}°`;
        document.getElementById('insp-scale').value = String(sc);
        document.getElementById('insp-scale-val').textContent = `${sc}%`;
        document.getElementById('insp-bg').checked = st.bg !== undefined ? st.bg : task.hasBg;
        const pop = document.getElementById('label-inspector');
        pop.classList.add('is-open');
        positionStagePopover(pop, cx, cy, 16, -30, 248, 195);
        syncInspectedLabelClass();
    }

    function closeLabelInspector() {
        state.inspectedLabelKey = null;
        document.getElementById('label-inspector').classList.remove('is-open');
        syncInspectedLabelClass();
    }

    // Uniwersalna wyszukiwarka (województwa, regiony, powiaty, miasta, skanseny, rzeki, pasma górskie)
    function rebuildSearchIndex() {
        const idx = [];
        for (const w of state.wojFillLayers) {
            idx.push({ label: `woj. ${w.name}`, titleNorm: stripDiacritics(w.name), sub: 'Województwo', badgeCls: 'badge-woj', type: 'woj', boost: 55, norm: stripDiacritics(`wojewodztwo ${w.name}`), ref: w });
        }
        for (const r of state.regionItems) {
            idx.push({ label: r.name, titleNorm: stripDiacritics(r.name), sub: 'Region', badgeCls: 'badge-region', type: 'region', boost: 50, norm: stripDiacritics(r.name), ref: r });
        }
        for (const ct of CITIES) {
            idx.push({ label: ct.name, titleNorm: stripDiacritics(ct.name), sub: ct.cap ? 'Stolica woj.' : 'Miasto', badgeCls: 'badge-city', type: 'city', boost: ct.cap ? 48 : 35, norm: stripDiacritics(ct.name), ref: ct });
        }
        for (const c of state.countyLayers) {
            idx.push({ label: `pow. ${c.rawName}`, titleNorm: stripDiacritics(c.rawName), sub: c.wojNorm || 'Powiat', badgeCls: '', type: 'county', boost: 28, norm: stripDiacritics(`${c.rawName} ${c.wojNorm}`), ref: c });
        }
        for (const s of SKANSENY) {
            idx.push({ label: s.name, titleNorm: stripDiacritics(s.name), sub: 'Skansen', badgeCls: 'badge-skansen', type: 'skansen', boost: 32, norm: stripDiacritics(`${s.name} ${s.full}`), ref: s });
        }
        for (const rv of RIVERS) {
            idx.push({ label: rv.name, titleNorm: stripDiacritics(rv.name), sub: rv.tier === 1 ? 'Główna rzeka' : 'Rzeka', badgeCls: 'badge-river', type: 'river', boost: rv.tier === 1 ? 42 : 26, norm: stripDiacritics(`rzeka ${rv.name}`), ref: rv });
        }
        for (const mt of MOUNTAINS) {
            idx.push({ label: mt.name, titleNorm: stripDiacritics(mt.name), sub: 'Pasmo górskie', badgeCls: 'badge-mountain', type: 'mountain', boost: 30, norm: stripDiacritics(`gory ${mt.name}`), ref: mt });
        }
        state.searchIndex = idx;
    }

    function scoreSearchHit(item, q) {
        if (item.titleNorm === q) return 1000 + item.boost;
        if (item.titleNorm.startsWith(q)) return 600 + item.boost;
        if (item.titleNorm.includes(` ${q}`) || item.titleNorm.includes(`-${q}`)) return 350 + item.boost;
        if (item.titleNorm.includes(q)) return 200 + item.boost;
        if (item.norm.includes(q)) return 100 + item.boost;
        return 0;
    }

    function selectSearchItem(item) {
        document.getElementById('global-search-results').classList.remove('is-open');
        if (state.quiz.active) {
            showToast('Wyszukiwarka jest wyłączona na czas quizu.');
            return;
        }
        closeSidebarOnMobile();
        if (item.type === 'woj') {
            map.fitBounds(item.ref.bounds, { padding: isMobileViewport() ? [30, 30] : [50, 50], maxZoom: 8.2 });
            openVoivodeshipPopup(item.ref.id, item.ref.bounds.getCenter());
        } else if (item.type === 'region') {
            openRegionCard(item.ref.id);
            map.fitBounds(item.ref.bounds, getRegionCardFitOptions(8.2));
        } else if (item.type === 'county') {
            map.fitBounds(item.ref.bounds, { padding: isMobileViewport() ? [40, 40] : [60, 60], maxZoom: 8.9 });
            openCountyPopup(item.ref);
        } else if (item.type === 'city') {
            map.setView([item.ref.lat, item.ref.lng], Math.max(map.getZoom(), 8.1));
            L.popup().setLatLng([item.ref.lat, item.ref.lng]).setContent(buildCityPopupHtml(item.ref)).openOn(map);
        } else if (item.type === 'skansen') {
            if (!state.showSkanseny) {
                state.showSkanseny = true;
                document.getElementById('chk-skanseny').checked = true;
                document.getElementById('chk-skansen-labels').disabled = false;
                map.addLayer(skansenLayer);
                syncViewPresetSelector();
                renderLegendsAndSyncMapSize();
                scheduleLabelsUpdate();
                scheduleSavePrefs();
            }
            map.setView([item.ref.lat, item.ref.lng], Math.max(map.getZoom(), 8.4));
            L.popup().setLatLng([item.ref.lat, item.ref.lng]).setContent(`<strong>${escapeHtml(item.ref.name)}</strong><br>${escapeHtml(item.ref.full)}`).openOn(map);
        } else if (item.type === 'river') {
            const rv = item.ref;
            if (!state.showRivers) {
                state.showRivers = true;
                document.getElementById('chk-rivers').checked = true;
                document.getElementById('chk-river-curved').disabled = false;
                map.addLayer(riverLayer);
                syncViewPresetSelector();
                renderCurvedRiverLabels();
                renderLegendsAndSyncMapSize();
                scheduleLabelsUpdate();
                scheduleSavePrefs();
            }
            const rb = L.latLngBounds(rv.coords);
            map.fitBounds(rb, { padding: [50, 50], maxZoom: 8.2 });
            let lenKm = 0;
            for (let i = 1; i < rv.coords.length; i++) {
                lenKm += haversineKm(rv.coords[i - 1][0], rv.coords[i - 1][1], rv.coords[i][0], rv.coords[i][1]);
            }
            const mid = sampleLatLngAlongRiver(getSmoothedRiverCoords(rv), 0.5);
            const parentRv = rv.parentId ? RIVERS.find(x => x.id === rv.parentId) : null;
            L.popup()
                .setLatLng(mid)
                .setContent(
                    `<div style="min-width:170px;">` +
                    `<div style="font-weight:800;font-size:13px;">rzeka ${escapeHtml(rv.name)}</div>` +
                    `<div style="font-size:11px;color:#475569;margin-top:2px;">${parentRv ? `Dopływ rzeki: ${escapeHtml(parentRv.name)}` : 'Rzeka główna / przymorska'}</div>` +
                    `<div style="font-size:11px;color:#475569;">Przybliżony bieg na mapie: ~${Math.round(lenKm)}\u00A0km</div>` +
                    `</div>`
                ).openOn(map);
        } else if (item.type === 'mountain') {
            const mt = item.ref;
            if (!state.showMountains) {
                state.showMountains = true;
                document.getElementById('chk-mountains').checked = true;
                syncViewPresetSelector();
                scheduleLabelsUpdate();
                scheduleSavePrefs();
            }
            map.setView([mt.lat, mt.lng], Math.max(map.getZoom(), 8.1));
            L.popup().setLatLng([mt.lat, mt.lng]).setContent(`<strong>${escapeHtml(mt.name)}</strong><br><span style="font-size:11px;color:#475569;">Pasmo górskie w Polsce</span>`).openOn(map);
        }
    }

    // Quiz etnograficzny
    function getQuizEligibleRegions() { return state.regionItems.filter(r => r.counties.length > 0); }
    function getQuizEligibleCounties() { return state.countyLayers.filter(c => c.reg && c.regId); }

    function startQuiz() {
        if (!state.countyLayers.length || !getQuizEligibleRegions().length || !getQuizEligibleCounties().length) {
            document.getElementById('chk-quiz-toggle').checked = false;
            showToast('Brak przypisanych powiatów do uruchomienia quizu.');
            return;
        }
        closeRegionCard();
        closeComparePanel();
        stopMeasure();
        stopPinMode();
        closeSidebarOnMobile();
        closeLabelInspector();
        map.closePopup();
        document.getElementById('county-assign-popover').classList.remove('is-open');
        document.getElementById('spotlight-banner').classList.remove('is-open');
        if (state.reassignMode) { state.reassignMode = false; document.getElementById('chk-reassign-mode').checked = false; }
        if (state.labelEditMode) {
            state.labelEditMode = false;
            document.getElementById('chk-label-edit').checked = false;
            document.body.classList.remove('label-edit-active');
        }
        state.quiz.savedEtnoAreas = state.showEtnoAreas;
        state.quiz.savedWojAreas = state.showWojAreas;
        const chkWojAreas = document.getElementById('chk-woj-kolory');
        if (state.showWojAreas) {
            state.showWojAreas = false;
            if (chkWojAreas) chkWojAreas.checked = false;
            map.removeLayer(wojFillGroup);
        }
        if (chkWojAreas) chkWojAreas.disabled = true;
        const chkEtnoAreas = document.getElementById('chk-etno-obszary');
        if (!state.showEtnoAreas) {
            state.showEtnoAreas = true;
            chkEtnoAreas.checked = true;
            map.addLayer(etnoGroup);
            map.addLayer(etnoBorderGroup);
            renderLegendsAndSyncMapSize();
        }
        chkEtnoAreas.disabled = true;
        const chkEtno = document.getElementById('chk-etno-nazwy');
        state.quiz.savedEtnoLabels = chkEtno.checked;
        state.showEtnoLabels = false;
        chkEtno.checked = false;
        chkEtno.disabled = true;
        document.getElementById('chk-reassign-mode').disabled = true;
        document.getElementById('btn-reset-assign').disabled = true;
        document.getElementById('chk-label-edit').disabled = true;
        document.getElementById('btn-undo').disabled = true;
        document.getElementById('global-search-input').disabled = true;
        document.getElementById('view-preset-select').disabled = true;
        document.getElementById('btn-preset-prev').disabled = true;
        document.getElementById('btn-preset-next').disabled = true;
        document.getElementById('global-search-results').classList.remove('is-open');
        document.getElementById('global-search-input').setAttribute('aria-expanded', 'false');
        document.getElementById('chk-quiz-toggle').checked = true;
        const hq = document.getElementById('btn-header-quiz');
        if (hq) { hq.textContent = 'Zakończ quiz'; hq.setAttribute('aria-pressed', 'true'); hq.classList.remove('btn-accent'); hq.classList.add('btn-danger'); }
        state.quiz.active = true;
        state.quiz.collapsed = false;
        state.quiz.score = 0;
        state.quiz.streak = 0;
        state.quiz.maxStreak = 0;
        state.quiz.questionNum = 0;
        state.quiz.answeredCount = 0;
        state.quiz.correctFirstTry = 0;
        state.quiz.missedRegionIds = [];
        state.quiz.finished = false;
        state.quiz.lastTargetId = null;
        refreshCountyTooltipsForQuiz();
        syncVisibleCityTiers();
        scheduleLabelsUpdate();
        nextQuizQuestion();
        showToast('Quiz uruchomiony! Etykiety regionów zostały tymczasowo ukryte.');
    }

    function restartQuizSession() {
        if (!state.quiz.active) return;
        state.quiz.score = 0;
        state.quiz.streak = 0;
        state.quiz.maxStreak = 0;
        state.quiz.questionNum = 0;
        state.quiz.answeredCount = 0;
        state.quiz.correctFirstTry = 0;
        state.quiz.missedRegionIds = [];
        state.quiz.finished = false;
        state.quiz.lastTargetId = null;
        nextQuizQuestion();
    }

    function stopQuiz() {
        if (!state.quiz.active) return;
        state.quiz.active = false;
        state.quiz.question = null;
        document.getElementById('chk-quiz-toggle').checked = false;
        const hq = document.getElementById('btn-header-quiz');
        if (hq) { hq.textContent = 'Quiz'; hq.setAttribute('aria-pressed', 'false'); hq.classList.remove('btn-danger'); hq.classList.add('btn-accent'); }
        const chkEtnoAreas = document.getElementById('chk-etno-obszary');
        const chkWojAreas = document.getElementById('chk-woj-kolory');
        chkEtnoAreas.disabled = false;
        if (chkWojAreas) chkWojAreas.disabled = false;
        if (typeof state.quiz.savedEtnoAreas === 'boolean') {
            state.showEtnoAreas = state.quiz.savedEtnoAreas;
            chkEtnoAreas.checked = state.showEtnoAreas;
            if (state.showEtnoAreas) { map.addLayer(etnoGroup); map.addLayer(etnoBorderGroup); }
            else { map.removeLayer(etnoGroup); map.removeLayer(etnoBorderGroup); }
        }
        if (typeof state.quiz.savedWojAreas === 'boolean') {
            state.showWojAreas = state.quiz.savedWojAreas && !state.showEtnoAreas;
            if (chkWojAreas) chkWojAreas.checked = state.showWojAreas;
            if (state.showWojAreas) map.addLayer(wojFillGroup);
            else map.removeLayer(wojFillGroup);
        }
        document.getElementById('chk-etno-nazwy').disabled = false;
        document.getElementById('chk-reassign-mode').disabled = false;
        document.getElementById('btn-reset-assign').disabled = false;
        document.getElementById('chk-label-edit').disabled = false;
        document.getElementById('btn-undo').disabled = state.undoStack.length === 0;
        document.getElementById('global-search-input').disabled = false;
        document.getElementById('view-preset-select').disabled = false;
        document.getElementById('btn-preset-prev').disabled = false;
        document.getElementById('btn-preset-next').disabled = false;
        if (typeof state.quiz.savedEtnoLabels === 'boolean') {
            state.showEtnoLabels = state.quiz.savedEtnoLabels;
            document.getElementById('chk-etno-nazwy').checked = state.showEtnoLabels;
        }
        if (state.spotlightEnabled && state.spotlightRegionId && regionById.has(state.spotlightRegionId)) {
            document.getElementById('spotlight-text').textContent = `Podświetlenie: ${regionById.get(state.spotlightRegionId).name}`;
            document.getElementById('spotlight-banner').classList.add('is-open');
        }
        refreshCountyTooltipsForQuiz();
        applyRegionColors();
        renderQuizPanel();
        renderLegendsAndSyncMapSize();
        syncViewPresetSelector();
        syncVisibleCityTiers();
        scheduleLabelsUpdate();
        showToast(`Zakończono quiz. Wynik: ${state.quiz.score} pkt.`);
    }

    function nextQuizQuestion() {
        if (!state.quiz.active) return;
        if (state.quizSession === 'challenge10' && state.quiz.questionNum >= 10) {
            state.quiz.finished = true;
            state.quiz.question = null;
            applyRegionColors();
            renderQuizPanel();
            return;
        }
        state.quiz.finished = false;
        state.quiz.questionNum++;
        if (state.quizMode === 'find-region') {
            const eligible = getQuizEligibleRegions();
            if (!eligible.length) return;
            let pool = eligible.filter(r => r.id !== state.quiz.lastTargetId);
            if (!pool.length) pool = eligible;
            const target = pool[Math.floor(Math.random() * pool.length)];
            state.quiz.lastTargetId = target.id;
            state.quiz.question = {
                type: 'find-region', targetRegId: target.id, targetReg: target,
                solved: false, attempts: 0, hintLevel: 0, hintText: '', feedback: ''
            };
            applyRegionColors();
            renderQuizPanel();
            syncVisibleCityTiers();
            scheduleLabelsUpdate();
            map.fitBounds(POLAND_BOUNDS, getQuizFitOptions());
        } else if (state.quizMode === 'culture-trivia') {
            const eligibleRegs = getQuizEligibleRegions().filter(r => REGION_DETAILS[r.id]);
            if (eligibleRegs.length < 4) return;
            let pool = eligibleRegs.filter(r => r.id !== state.quiz.lastTargetId);
            if (!pool.length) pool = eligibleRegs;
            const target = pool[Math.floor(Math.random() * pool.length)];
            state.quiz.lastTargetId = target.id;
            const det = getRegionDetails(target.id);
            const nameTokens = stripDiacritics(target.name).split(/[^a-z]+/).filter(tok => tok.length >= 4);
            const leaksName = txt => {
                const norm = stripDiacritics(txt);
                return nameTokens.some(tok => norm.includes(tok.slice(0, Math.min(tok.length, 6))));
            };
            const candidates = [];
            if (det.cuisine) candidates.push({ kind: 'cuisine', prompt: 'Z którego regionu pochodzi ta tradycyjna kuchnia?', clue: det.cuisine, leaks: leaksName(det.cuisine) });
            if (det.dress) candidates.push({ kind: 'dress', prompt: 'Który region słynie z tego stroju i folkloru?', clue: det.dress, leaks: leaksName(det.dress) });
            const cleanCandidates = candidates.filter(c => !c.leaks);
            const picked = (cleanCandidates.length ? cleanCandidates : candidates)[Math.floor(Math.random() * (cleanCandidates.length ? cleanCandidates.length : candidates.length))];
            const others = shuffleArray(eligibleRegs.filter(r => r.id !== target.id));
            const opts = shuffleArray([target.reg, ...others.slice(0, 3).map(o => o.reg)]);
            state.quiz.question = {
                type: 'culture-trivia',
                targetRegId: target.id,
                targetReg: target,
                prompt: picked.prompt,
                clue: picked.clue,
                clueKind: picked.kind,
                options: opts,
                eliminatedIds: new Set(),
                solved: false,
                attempts: 0,
                hintLevel: 0,
                hintText: '',
                feedback: ''
            };
            applyRegionColors();
            renderQuizPanel();
            syncVisibleCityTiers();
            scheduleLabelsUpdate();
            map.fitBounds(POLAND_BOUNDS, getQuizFitOptions());
        } else {
            const eligibleCounties = getQuizEligibleCounties();
            const eligibleRegs = getQuizEligibleRegions();
            if (!eligibleCounties.length || !eligibleRegs.length) return;
            let pool = eligibleCounties.filter(c => c.countyKey !== state.quiz.lastTargetId);
            if (!pool.length) pool = eligibleCounties;
            const targetCounty = pool[Math.floor(Math.random() * pool.length)];
            state.quiz.lastTargetId = targetCounty.countyKey;
            const others = shuffleArray(eligibleRegs.filter(r => r.id !== targetCounty.regId));
            const opts = shuffleArray([targetCounty.reg, ...others.slice(0, 3).map(o => o.reg)]);
            state.quiz.question = {
                type: 'identify-county', targetCountyKey: targetCounty.countyKey, targetCounty,
                targetRegId: targetCounty.regId, options: opts, eliminatedIds: new Set(),
                solved: false, attempts: 0, hintLevel: 0, hintText: '', feedback: ''
            };
            applyRegionColors();
            renderQuizPanel();
            syncVisibleCityTiers();
            scheduleLabelsUpdate();
            map.fitBounds(targetCounty.bounds, getQuizFitOptions(7.7));
        }
    }

    function handleQuizCountyClick(cObj) {
        const q = state.quiz.question;
        if (!q || q.solved || q.type !== 'find-region') return;
        q.attempts++;
        if (cObj.regId === q.targetRegId) {
            const pts = q.attempts === 1 && q.hintLevel === 0 ? 10 : (q.attempts === 1 ? 6 : 4);
            state.quiz.score += pts;
            state.quiz.streak++;
            if (state.quiz.streak > state.quiz.maxStreak) state.quiz.maxStreak = state.quiz.streak;
            state.quiz.answeredCount++;
            if (q.attempts === 1) state.quiz.correctFirstTry++;
            else if (!state.quiz.missedRegionIds.includes(q.targetRegId)) state.quiz.missedRegionIds.push(q.targetRegId);
            if (state.quiz.score > state.quizBestScore) { state.quizBestScore = state.quiz.score; scheduleSavePrefs(); }
            q.solved = true;
            q.feedback = `Brawo! To ${q.targetReg.name} (+${pts} pkt).`;
            map.fitBounds(q.targetReg.bounds, getQuizFitOptions(8.1));
        } else {
            state.quiz.streak = 0;
            if (!state.quiz.missedRegionIds.includes(q.targetRegId)) state.quiz.missedRegionIds.push(q.targetRegId);
            q.feedback = `To nie ten region (kliknięto: pow. ${cObj.rawName}${cObj.reg ? ' — ' + cObj.reg.name : ''}). Spróbuj ponownie!`;
        }
        applyRegionColors();
        renderQuizPanel();
    }

    function handleQuizOptionAnswer(regId) {
        const q = state.quiz.question;
        if (!q || q.solved || (q.type !== 'identify-county' && q.type !== 'culture-trivia')) return;
        if (!q.options.some(o => o.id === regId)) {
            showToast('Wybierz jedną z czterech opcji w panelu quizu.');
            return;
        }
        if (q.eliminatedIds.has(regId)) return;
        q.attempts++;
        if (regId === q.targetRegId) {
            const pts = q.attempts === 1 && q.hintLevel === 0 ? 10 : (q.attempts === 1 ? 6 : 4);
            state.quiz.score += pts;
            state.quiz.streak++;
            if (state.quiz.streak > state.quiz.maxStreak) state.quiz.maxStreak = state.quiz.streak;
            state.quiz.answeredCount++;
            if (q.attempts === 1) state.quiz.correctFirstTry++;
            else if (!state.quiz.missedRegionIds.includes(q.targetRegId)) state.quiz.missedRegionIds.push(q.targetRegId);
            if (state.quiz.score > state.quizBestScore) { state.quizBestScore = state.quiz.score; scheduleSavePrefs(); }
            q.solved = true;
            if (q.type === 'culture-trivia') {
                q.feedback = `Brawo! To ${q.targetReg.name} (+${pts} pkt). Zobacz lokalizację na mapie!`;
                map.fitBounds(q.targetReg.bounds, getQuizFitOptions(8.1));
            } else {
                q.feedback = `Dobrze! Pow. ${q.targetCounty.rawName} należy do regionu ${q.targetCounty.reg.name} (+${pts} pkt).`;
            }
        } else {
            state.quiz.streak = 0;
            if (!state.quiz.missedRegionIds.includes(q.targetRegId)) state.quiz.missedRegionIds.push(q.targetRegId);
            q.eliminatedIds.add(regId);
            q.feedback = `Niestety nie — spróbuj jeszcze raz!`;
        }
        applyRegionColors();
        renderQuizPanel();
    }

    function showQuizHint() {
        const q = state.quiz.question;
        if (!state.quiz.active || !q || q.solved) return;
        q.hintLevel++;
        if (q.type === 'find-region') {
            const counties = state.countyLayers.filter(c => c.regId === q.targetRegId);
            const voivs = Array.from(new Set(counties.map(c => c.wojNorm).filter(Boolean))).slice(0, 3);
            if (q.hintLevel === 1) {
                q.hintText = `Podpowiedź: ${counties.length} pow.${voivs.length ? ` (m.in. woj. ${voivs.join(', ')})` : ''}.`;
            } else if (q.hintLevel === 2) {
                const mb = L.latLngBounds([]);
                const targetMacro = q.targetReg.reg ? q.targetReg.reg.macro : q.targetReg.macro;
                for (const c of state.countyLayers) if (c.reg && c.reg.macro === targetMacro) mb.extend(c.bounds);
                if (mb.isValid()) map.fitBounds(mb, getQuizFitOptions(7.4));
                if (!q.hintText.includes('Przybliżono')) q.hintText += ' Przybliżono widok do makroregionu.';
            }
        } else if (q.type === 'culture-trivia') {
            const maxEliminations = Math.max(0, q.options.length - 2);
            if (q.hintLevel === 1) {
                const macroName = MACROREGIONS.find(m => m.id === q.targetReg.reg.macro)?.name || '—';
                const det = getRegionDetails(q.targetRegId);
                const alt = q.clueKind === 'cuisine' ? `Strój/folklor: ${det.dress}` : `Kuchnia: ${det.cuisine}`;
                q.hintText = `Makroregion: ${macroName}. ${alt}`;
            } else if (q.eliminatedIds.size < maxEliminations) {
                const wrong = q.options.find(o => o.id !== q.targetRegId && !q.eliminatedIds.has(o.id));
                if (wrong) q.eliminatedIds.add(wrong.id);
            }
        } else {
            const maxEliminations = Math.max(0, q.options.length - 2);
            if (q.hintLevel === 1) {
                q.hintText = `Województwo: ${q.targetCounty.wojNorm || '—'} · Makroregion: ${MACROREGIONS.find(m => m.id === q.targetCounty.reg.macro)?.name || '—'}.`;
            } else if (q.eliminatedIds.size < maxEliminations) {
                const wrong = q.options.find(o => o.id !== q.targetRegId && !q.eliminatedIds.has(o.id));
                if (wrong) q.eliminatedIds.add(wrong.id);
            }
        }
        renderQuizPanel();
    }

    function renderQuizPanel() {
        const panel = document.getElementById('quiz-panel');
        panel.classList.toggle('is-open', state.quiz.active);
        if (!state.quiz.active) return;
        document.getElementById('quiz-score').textContent = `${state.quiz.score} pkt`;
        const accEl = document.getElementById('quiz-accuracy');
        if (accEl) {
            const pct = state.quiz.answeredCount ? Math.round((state.quiz.correctFirstTry / state.quiz.answeredCount) * 100) : 0;
            accEl.textContent = state.quiz.answeredCount ? `${state.quiz.correctFirstTry}/${state.quiz.answeredCount} (${pct}%)` : '0/0';
        }
        document.getElementById('quiz-streak').textContent = `Seria: ${state.quiz.streak}`;
        document.getElementById('quiz-best').textContent = `Rekord: ${state.quizBestScore}`;
        document.getElementById('quiz-body').style.display = state.quiz.collapsed ? 'none' : 'block';
        const qColBtn = document.getElementById('btn-quiz-collapse');
        qColBtn.textContent = state.quiz.collapsed ? '+' : '—';
        qColBtn.setAttribute('aria-expanded', String(!state.quiz.collapsed));

        const isChallenge = state.quizSession === 'challenge10';
        const progLbl = document.getElementById('quiz-progress-label');
        const progTrack = document.getElementById('quiz-progress-track');
        const progFill = document.getElementById('quiz-progress-fill');
        if (progLbl && progTrack && progFill) {
            progLbl.style.display = isChallenge ? 'inline' : 'none';
            progTrack.style.display = isChallenge ? 'block' : 'none';
            const shownNum = Math.min(10, Math.max(1, state.quiz.questionNum));
            progLbl.textContent = state.quiz.finished ? 'Ukończono 10 / 10' : `Pytanie ${shownNum} / 10`;
            const pctFill = state.quiz.finished ? 100 : ((state.quiz.questionNum - (state.quiz.question?.solved ? 0 : 1)) / 10) * 100;
            progFill.style.width = `${Math.max(0, Math.min(100, pctFill)).toFixed(0)}%`;
        }

        const qWrap = document.getElementById('quiz-question-wrap');
        const sumEl = document.getElementById('quiz-summary');
        if (state.quiz.finished && sumEl && qWrap) {
            qWrap.style.display = 'none';
            sumEl.style.display = 'block';
            const accPct = state.quiz.answeredCount ? Math.round((state.quiz.correctFirstTry / state.quiz.answeredCount) * 100) : 0;
            const rank = accPct >= 90 ? 'Mistrz etnografii Polski!' : (accPct >= 70 ? 'Świetna znajomość regionów!' : (accPct >= 45 ? 'Dobry wynik — warto powtórzyć kilka krain.' : 'Dobry start — kliknij regiony poniżej, aby je poznać!'));
            const missed = state.quiz.missedRegionIds.map(id => regionById.get(id)).filter(Boolean);
            sumEl.innerHTML =
                `<div class="quiz-summary-title">${escapeHtml(rank)}</div>` +
                `<div class="quiz-summary-stats">` +
                `<div class="quiz-summary-stat"><div class="quiz-summary-stat-val">${state.quiz.score} pkt</div><div class="quiz-summary-stat-lbl">Wynik</div></div>` +
                `<div class="quiz-summary-stat"><div class="quiz-summary-stat-val">${accPct}%</div><div class="quiz-summary-stat-lbl">Za 1. razem</div></div>` +
                `<div class="quiz-summary-stat"><div class="quiz-summary-stat-val">${state.quiz.maxStreak}</div><div class="quiz-summary-stat-lbl">Najdł. seria</div></div>` +
                `</div>` +
                (missed.length
                    ? `<div class="region-card-row"><strong>Do powtórki (kliknij, aby zobaczyć na mapie):</strong><div class="county-chips">` +
                      missed.map(r => `<button type="button" class="chip-btn" data-quiz-study="${escapeHtml(r.id)}">${escapeHtml(r.name)}</button>`).join('') +
                      `</div></div>`
                    : `<div class="region-card-row" style="color:#16a34a;font-weight:600;">Bezbłędna seria — wszystkie 10 pytań bez pomyłki!</div>`) +
                `<div class="btn-row" style="margin-top:8px;">` +
                `<button type="button" id="btn-quiz-restart" class="btn btn-sm btn-primary" style="flex:1;">Zagraj ponownie</button>` +
                `<button type="button" id="btn-quiz-summary-close" class="btn btn-sm">Zakończ</button>` +
                `</div>`;
            sumEl.querySelector('#btn-quiz-restart').addEventListener('click', restartQuizSession);
            sumEl.querySelector('#btn-quiz-summary-close').addEventListener('click', stopQuiz);
            sumEl.querySelectorAll('[data-quiz-study]').forEach(b => {
                b.addEventListener('click', () => {
                    const targetId = b.dataset.quizStudy;
                    stopQuiz();
                    const ri = state.regionItems.find(r => r.id === targetId);
                    if (ri) {
                        setSpotlightRegion(targetId);
                        openRegionCard(targetId);
                        map.fitBounds(ri.bounds, getRegionCardFitOptions(8.2));
                    }
                });
            });
            return;
        }
        if (qWrap) qWrap.style.display = 'block';
        if (sumEl) sumEl.style.display = 'none';

        const q = state.quiz.question;
        if (!q) return;
        const nextBtn = document.getElementById('btn-quiz-next');
        if (nextBtn) {
            nextBtn.textContent = (isChallenge && state.quiz.questionNum >= 10 && q.solved)
                ? 'Zobacz podsumowanie (Enter)'
                : 'Następne pytanie (Enter)';
        }
        const qEl = document.getElementById('quiz-question');
        const optEl = document.getElementById('quiz-options');
        const hintEl = document.getElementById('quiz-hint');
        const hintBtn = document.getElementById('btn-quiz-hint');
        document.getElementById('quiz-feedback').textContent = q.feedback || '';
        if (q.hintText) { hintEl.textContent = q.hintText; hintEl.classList.add('is-open'); }
        else hintEl.classList.remove('is-open');

        if (q.type === 'find-region') {
            qEl.textContent = `Wskaż na mapie region: ${q.targetReg.name}`;
            optEl.style.display = 'none';
            hintBtn.textContent = q.hintLevel >= 1 ? 'Przybliż makroregion (H)' : 'Pokaż podpowiedź (H)';
            hintBtn.disabled = q.solved || q.hintLevel >= 2;
        } else {
            if (q.type === 'culture-trivia') {
                qEl.innerHTML = `${escapeHtml(q.prompt)}<div style="margin-top:4px;font-weight:500;font-size:12px;color:var(--ui-muted);font-style:italic;">„${escapeHtml(q.clue)}”</div>`;
            } else {
                qEl.textContent = `Do jakiego regionu należy zaznaczony powiat (${q.targetCounty.rawName})?`;
            }
            optEl.style.display = 'grid';
            optEl.innerHTML = '';
            q.options.forEach((o, idx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'quiz-opt-btn';
                btn.textContent = `${idx + 1}. ${o.name}`;
                if (q.solved && o.id === q.targetRegId) btn.classList.add('is-correct');
                else if (q.eliminatedIds.has(o.id)) { btn.classList.add('is-wrong'); btn.disabled = true; }
                else if (q.solved) btn.disabled = true;
                btn.addEventListener('click', () => handleQuizOptionAnswer(o.id));
                optEl.appendChild(btn);
            });
            const maxEliminations = Math.max(0, q.options.length - 2);
            const eliminated = q.eliminatedIds.size;
            hintBtn.textContent = q.hintLevel >= 1 && eliminated < maxEliminations && !q.solved ? 'Odrzuć błędną opcję (H)' : 'Pokaż podpowiedź (H)';
            hintBtn.disabled = q.solved || (q.hintLevel >= 1 && eliminated >= maxEliminations);
        }
    }

    // Konwersja rgb()/rgba() (w tym składni CSS Color 4) -> SVG 1.1 rgb() + fill-opacity
    function cssColorToSvgFill(color, extraOpacity) {
        const raw = String(color || '').trim();
        if (!raw || raw === 'transparent' || raw === 'none') {
            return { fill: '#ffffff', opacity: 0 };
        }
        const m = raw.match(
            /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
        );
        if (!m) return { fill: raw, opacity: extraOpacity ?? 1 };
        let a = 1;
        if (m[4] !== undefined) {
            a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        }
        return {
            fill: `rgb(${Math.round(parseFloat(m[1]))},${Math.round(parseFloat(m[2]))},${Math.round(parseFloat(m[3]))})`,
            opacity: Math.max(0, Math.min(1, (Number.isFinite(a) ? a : 1) * (extraOpacity ?? 1)))
        };
    }

    // Dokładne linie łamania tekstu z przeglądarki (dla wąskiego tytułu i stopki w eksporcie SVG)
    function getWrappedTextLines(el, forceUpper) {
        const full = el?.textContent || '';
        if (!full.trim()) return [];
        try {
            const txtNode = el.firstChild;
            if (!txtNode || txtNode.nodeType !== 3 || el.childNodes.length !== 1) {
                return [forceUpper ? full.trim().toLocaleUpperCase('pl-PL') : full.trim()];
            }
            const nodeText = txtNode.nodeValue || '';
            const parts = nodeText.split(/(\s+)/);
            const lines = [];
            let curLine = '', curTop = null, pos = 0;
            const range = document.createRange();
            for (const tok of parts) {
                const len = tok.length;
                if (!tok.trim()) {
                    if (curLine) curLine += tok;
                    pos += len;
                    continue;
                }
                range.setStart(txtNode, pos);
                range.setEnd(txtNode, pos + len);
                const rect = range.getBoundingClientRect();
                if (curTop === null || Math.abs(rect.top - curTop) < 4) {
                    curLine += tok;
                    if (curTop === null) curTop = rect.top;
                } else {
                    lines.push(curLine.trim());
                    curLine = tok;
                    curTop = rect.top;
                }
                pos += len;
            }
            if (curLine.trim()) lines.push(curLine.trim());
            if (range.detach) range.detach();
            return forceUpper ? lines.map(l => l.toLocaleUpperCase('pl-PL')) : lines;
        } catch (_) {
            return [forceUpper ? full.trim().toLocaleUpperCase('pl-PL') : full.trim()];
        }
    }

    // Rysowanie pojedynczej lub podwójnej linii obramowania CSS w SVG
    function renderCssBorderLine(x1, y1, x2, y2, widthPx, style, color, isVertical) {
        if (!widthPx || !style || style === 'none') return '';
        const parsed = cssColorToSvgFill(color, 1);
        if (style === 'double' && widthPx >= 2.5) {
            const off = Math.max(1.2, widthPx * 0.36);
            const sw = Math.max(0.75, widthPx * 0.28);
            const ox = isVertical ? off : 0, oy = isVertical ? 0 : off;
            return `<line x1="${(x1 - ox).toFixed(1)}" y1="${(y1 - oy).toFixed(1)}" x2="${(x2 - ox).toFixed(1)}" y2="${(y2 - oy).toFixed(1)}" stroke="${parsed.fill}" stroke-width="${sw.toFixed(2)}"/>` +
                `<line x1="${(x1 + ox).toFixed(1)}" y1="${(y1 + oy).toFixed(1)}" x2="${(x2 + ox).toFixed(1)}" y2="${(y2 + oy).toFixed(1)}" stroke="${parsed.fill}" stroke-width="${sw.toFixed(2)}"/>`;
        }
        const dash = style === 'dashed' ? ' stroke-dasharray="4,2"' : '';
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${parsed.fill}" stroke-opacity="${parsed.opacity.toFixed(2)}" stroke-width="${widthPx.toFixed(2)}"${dash}/>`;
    }

    const xmlSerializer = new XMLSerializer();

    function serializeSvgChildren(svgContainer) {
        if (!svgContainer) return '';
        let result = '';
        for (const child of Array.from(svgContainer.childNodes)) {
            result += xmlSerializer.serializeToString(child);
        }
        return result;
    }

    function syncOverlaysNow() {
        clearTimeout(labelsTimer);
        map.stop();
        setDynamicOverlayOpacity('1');
        map.closePopup();
        updateCornerOverlaysForPopup();
        autoFitSheetLegend();
        map.invalidateSize({ animate: false });
        updateScaleBar();
        renderZaboryOverlay();
        renderWw2Overlay();
        renderCurvedRiverLabels();
        updateLabels();
    }

    // Kompletny eksport wektorowy SVG (zachowuje viewBox każdego pane oraz wybrany preset układu wydruku)
    function buildExportSvgString() {
        const frame = document.getElementById(state.layout === 'sheet' ? 'sheet-frame' : 'map-viewport-wrap');
        const mapWrap = document.getElementById('map-viewport-wrap');
        const frameRect = frame.getBoundingClientRect();
        const mapRect = map.getContainer().getBoundingClientRect();
        const fw = Math.round(frameRect.width), fh = Math.round(frameRect.height);
        const mapX = mapRect.left - frameRect.left, mapY = mapRect.top - frameRect.top;
        const mw = mapRect.width, mh = mapRect.height;
        const isSheet = state.layout === 'sheet';
        const isHeaderOverlay = isSheetHeaderOverlay();
        const hasSheetLegend = isSheet && state.showSheetLegend;

        const defsContent = state.theme === 'print-bw' ? serializeSvgChildren(document.getElementById('svg-hatch-defs')) : '';
        let extraClipDefs = `<clipPath id="export-map-clip"><rect x="${mapX.toFixed(1)}" y="${mapY.toFixed(1)}" width="${mw.toFixed(1)}" height="${mh.toFixed(1)}"/></clipPath>`;

        const legWrap = hasSheetLegend ? document.getElementById('sheet-legend-wrap') : null;
        const lwr = legWrap ? legWrap.getBoundingClientRect() : null;
        if (lwr && lwr.width > 0 && lwr.height > 0) {
            extraClipDefs += `<clipPath id="export-legend-clip"><rect x="${(lwr.left - frameRect.left).toFixed(1)}" y="${(lwr.top - frameRect.top).toFixed(1)}" width="${lwr.width.toFixed(1)}" height="${lwr.height.toFixed(1)}"/></clipPath>`;
        }

        const renderSheetHeaderSvg = () => {
            let seg = '';
            const hEl = document.getElementById('sheet-header');
            const tEl = document.getElementById('sheet-title-display');
            const sEl = document.getElementById('sheet-subtitle-display');
            const hr = hEl.getBoundingClientRect();
            if (!hr.width || !hr.height) return seg;
            const hcs = window.getComputedStyle(hEl);
            const hx1 = hr.left - frameRect.left, hx2 = hr.right - frameRect.left;
            const hy1 = hr.top - frameRect.top, hy2 = hr.bottom - frameRect.top;

            if (isHeaderOverlay) {
                const bgParsed = cssColorToSvgFill(hcs.backgroundColor, 1);
                const bCol = cssColorToSvgFill(hcs.borderTopColor, 1);
                const bw = parseFloat(hcs.borderTopWidth) || 1;
                const rx = parseFloat(hcs.borderRadius) || 7;
                seg += `<rect x="${hx1.toFixed(1)}" y="${hy1.toFixed(1)}" width="${hr.width.toFixed(1)}" height="${hr.height.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${bgParsed.fill}" fill-opacity="${bgParsed.opacity.toFixed(2)}" stroke="${bCol.fill}" stroke-opacity="${bCol.opacity.toFixed(2)}" stroke-width="${bw.toFixed(2)}"/>`;
            } else {
                seg += renderCssBorderLine(hx1, hy1, hx2, hy1, parseFloat(hcs.borderTopWidth) || 0, hcs.borderTopStyle, hcs.borderTopColor, false);
                seg += renderCssBorderLine(hx1, hy2, hx2, hy2, parseFloat(hcs.borderBottomWidth) || 0, hcs.borderBottomStyle, hcs.borderBottomColor, false);
            }

            const drawDomText = el => {
                const cs = window.getComputedStyle(el);
                const er = el.getBoundingClientRect();
                const fz = parseFloat(cs.fontSize) || 10;
                const lh = parseFloat(cs.lineHeight) || fz * 1.2;
                const align = cs.textAlign === 'center' ? 'center' : (cs.textAlign === 'right' ? 'end' : 'left');
                const anchor = align === 'center' ? 'middle' : (align === 'end' ? 'end' : 'start');
                const tx = align === 'center' ? (er.left - frameRect.left + er.width / 2) : (align === 'end' ? (er.right - frameRect.left) : (er.left - frameRect.left));
                const lines = getWrappedTextLines(el, cs.textTransform === 'uppercase');
                const ls = cs.letterSpacing && cs.letterSpacing !== 'normal' ? ` letter-spacing="${cs.letterSpacing}"` : '';
                const fst = cs.fontStyle === 'italic' ? ' font-style="italic"' : '';
                const col = cssColorToSvgFill(cs.color, 1);
                const baseStart = (er.top - frameRect.top) + fz * 0.9;
                lines.forEach((ln, idx) => {
                    seg += `<text x="${tx.toFixed(1)}" y="${(baseStart + idx * lh).toFixed(1)}" text-anchor="${anchor}" font-family="${escapeHtml(cs.fontFamily)}" font-size="${fz.toFixed(1)}" font-weight="${cs.fontWeight}"${fst}${ls} fill="${col.fill}" fill-opacity="${col.opacity.toFixed(2)}">${escapeHtml(ln)}</text>`;
                });
            };
            drawDomText(tEl);
            drawDomText(sEl);
            return seg;
        };

        let out = `<?xml version="1.0" encoding="UTF-8"?>` +
            `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${fw}" height="${fh}" viewBox="0 0 ${fw} ${fh}" preserveAspectRatio="xMidYMid meet">` +
            `<defs>${defsContent}${extraClipDefs}</defs>` +
            `<rect width="${fw}" height="${fh}" fill="#ffffff"/>`;

        if (isSheet && !isHeaderOverlay) {
            out += renderSheetHeaderSvg();
        }

        out += `<g clip-path="url(#export-map-clip)">`;
        const mapBgParsed = cssColorToSvgFill(window.getComputedStyle(mapWrap).backgroundColor, 1);
        out += `<rect x="${mapX.toFixed(1)}" y="${mapY.toFixed(1)}" width="${mw.toFixed(1)}" height="${mh.toFixed(1)}" fill="${mapBgParsed.fill}" fill-opacity="${mapBgParsed.opacity.toFixed(2)}"/>`;

        const panes = Array.from(mapWrap.querySelectorAll('.leaflet-pane svg'))
            .filter(svgEl => !svgEl.closest('.leaflet-marker-icon, .leaflet-popup, .leaflet-tooltip, .leaflet-measurePane-pane'))
            .map(svgEl => {
                const pane = svgEl.closest('.leaflet-pane');
                const cs = pane ? window.getComputedStyle(pane) : null;
                const svgCs = window.getComputedStyle(svgEl);
                const zi = cs && cs.zIndex !== 'auto' ? parseInt(cs.zIndex, 10) : 0;
                const paneOp = cs ? parseFloat(cs.opacity) : 1;
                const svgOp = parseFloat(svgCs.opacity);
                const totalOp = (Number.isNaN(paneOp) ? 1 : paneOp) * (Number.isNaN(svgOp) ? 1 : svgOp);
                const hasShapes = Boolean(svgEl.querySelector('path, circle, line, polyline, polygon, rect, text'));
                const content = hasShapes ? serializeSvgChildren(svgEl) : '';
                const hidden = !cs || cs.display === 'none' || cs.visibility === 'hidden' || svgCs.display === 'none' || svgCs.visibility === 'hidden' || totalOp <= 0.001 || !hasShapes || !content.trim();
                return { svgEl, content, zi: Number.isNaN(zi) ? 0 : zi, totalOp, hidden };
            })
            .filter(p => !p.hidden)
            .sort((a, b) => a.zi - b.zi);

        const renderSkansenySvg = () => {
            if (!state.showSkanseny) return '';
            const bg = state.theme === 'print-bw' ? '#111111' : '#b45309';
            let skOut = '';
            for (const s of SKANSENY) {
                const p = map.latLngToContainerPoint([s.lat, s.lng]);
                if (p.x < -20 || p.x > mw + 20 || p.y < -20 || p.y > mh + 20) continue;
                skOut += `<g transform="translate(${(mapX + p.x - 8).toFixed(1)},${(mapY + p.y - 8).toFixed(1)})"><rect width="16" height="16" rx="3.5" fill="${bg}" stroke="#fff" stroke-width="1.2"/><path d="M3.5,8.5 L8,4 L12.5,8.5 V12.5 H3.5 Z" fill="#fff"/></g>`;
            }
            return skOut;
        };

        let skansenyRendered = false;
        for (const { svgEl, content, zi, totalOp } of panes) {
            if (!skansenyRendered && zi > 580) {
                out += renderSkansenySvg();
                skansenyRendered = true;
            }
            const sr = svgEl.getBoundingClientRect();
            const dx = mapX + (sr.left - mapRect.left);
            const dy = mapY + (sr.top - mapRect.top);
            const vbAttr = svgEl.getAttribute('viewBox');
            const opAttr = totalOp < 0.999 ? ` opacity="${totalOp.toFixed(3)}"` : '';
            if (vbAttr && sr.width > 0 && sr.height > 0) {
                out += `<g${opAttr}><svg x="${dx.toFixed(1)}" y="${dy.toFixed(1)}" width="${sr.width.toFixed(1)}" height="${sr.height.toFixed(1)}" viewBox="${escapeHtml(vbAttr)}" overflow="visible">${content}</svg></g>`;
            } else {
                out += `<g${opAttr} transform="translate(${dx.toFixed(1)},${dy.toFixed(1)})">${content}</g>`;
            }
        }
        if (!skansenyRendered) out += renderSkansenySvg();

        // Etykiety HTML -> SVG <text>
        const labels = document.querySelectorAll('#labels-overlay .map-label');
        for (const el of labels) {
            const wasInspected = el.classList.contains('is-inspected');
            if (wasInspected) el.classList.remove('is-inspected');
            const lr = el.getBoundingClientRect();
            const cs = window.getComputedStyle(el);
            const cx = mapX + (lr.left - mapRect.left) + lr.width / 2;
            const cy = mapY + (lr.top - mapRect.top) + lr.height / 2;
            const rot = parseFloat(el.dataset.labelRot) || 0;
            const rawText = cs.textTransform === 'uppercase' ? el.textContent.toLocaleUpperCase('pl-PL') : el.textContent;
            const lines = rawText.split('\n');
            const fz = parseFloat(cs.fontSize) || 10;
            const fwTxt = cs.fontWeight || '600';
            const ff = cs.fontFamily || 'Inter, Arial, sans-serif';
            const ls = cs.letterSpacing && cs.letterSpacing !== 'normal' ? ` letter-spacing="${cs.letterSpacing}"` : '';
            const fontStyle = cs.fontStyle === 'italic' ? ' font-style="italic"' : '';
            const elOp = parseFloat(cs.opacity);
            const opAttr = (!Number.isNaN(elOp) && elOp < 0.999) ? ` opacity="${elOp.toFixed(2)}"` : '';
            const bgParsed = cssColorToSvgFill(cs.backgroundColor, 1);
            const hasBg = bgParsed.opacity > 0.01 && cs.backgroundColor !== 'transparent';
            const bwPx = parseFloat(cs.borderTopWidth) || 0;
            const bStyle = cs.borderTopStyle;
            const bCol = (bwPx > 0 && bStyle && bStyle !== 'none') ? cssColorToSvgFill(cs.borderTopColor, 1) : null;
            const hasBorder = Boolean(bCol && bCol.opacity > 0.01);
            const textFill = cssColorToSvgFill(cs.color, 1);

            out += `<g${opAttr} transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})${rot ? ` rotate(${rot})` : ''}">`;
            if (hasBg || hasBorder) {
                const pw = (el.offsetWidth || lr.width) + 2, ph = (el.offsetHeight || lr.height) + 1;
                const rx = parseFloat(cs.borderRadius) || 0;
                const bDash = bStyle === 'dashed' ? ' stroke-dasharray="3,2"' : '';
                const bStroke = hasBorder ? ` stroke="${bCol.fill}" stroke-opacity="${bCol.opacity.toFixed(2)}" stroke-width="${bwPx.toFixed(2)}"${bDash}` : '';
                const fAttr = hasBg ? `fill="${bgParsed.fill}" fill-opacity="${bgParsed.opacity.toFixed(2)}"` : 'fill="none"';
                out += `<rect x="${(-pw / 2).toFixed(1)}" y="${(-ph / 2).toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="${rx.toFixed(1)}" ${fAttr}${bStroke}/>`;
            }
            const lh = fz * 1.14;
            const startY = -((lines.length - 1) * lh) / 2 + fz * 0.35;
            const needsHalo = !hasBg && el.classList.contains('lbl-no-bg');
            lines.forEach((ln, idx) => {
                const y = startY + idx * lh;
                const halo = needsHalo ? ' stroke="#ffffff" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round"' : '';
                out += `<text x="0" y="${y.toFixed(1)}" text-anchor="middle" font-family="${escapeHtml(ff)}" font-size="${fz.toFixed(1)}" font-weight="${fwTxt}"${fontStyle}${ls} fill="${textFill.fill}" fill-opacity="${textFill.opacity.toFixed(2)}"${halo}>${escapeHtml(ln)}</text>`;
            });
            out += `</g>`;
            if (wasInspected) el.classList.add('is-inspected');
        }
        // Własne pinezki użytkownika -> wektorowe znaczniki w eksporcie SVG/PNG/PDF
        if (state.userPins.length) {
            const isBw = state.theme === 'print-bw';
            for (const pin of state.userPins) {
                const p = map.latLngToContainerPoint([pin.lat, pin.lng]);
                if (p.x < -30 || p.x > mw + 30 || p.y < -30 || p.y > mh + 30) continue;
                const px = mapX + p.x;
                const py = mapY + p.y;
                const col = isBw ? '#111111' : (pin.color || '#dc2626');
                out += `<g transform="translate(${(px - 11).toFixed(1)},${(py - 28).toFixed(1)})">` +
                    `<path d="M11,1 C5.5,1 1,5.5 1,11 C1,18.2 11,27.5 11,27.5 C11,27.5 21,18.2 21,11 C21,5.5 16.5,1 11,1 Z" fill="${col}" stroke="#ffffff" stroke-width="1.6"/>` +
                    `<circle cx="11" cy="11" r="3.5" fill="#ffffff"/>` +
                    `</g>`;
                if (pin.label) {
                    const estW = Math.max(36, pin.label.length * 6.2 + 14);
                    out += `<g transform="translate(${px.toFixed(1)},${(py - 33).toFixed(1)})">` +
                        `<rect x="${(-estW / 2).toFixed(1)}" y="-12" width="${estW.toFixed(1)}" height="16" rx="4" fill="#ffffff" fill-opacity="0.95" stroke="${isBw ? '#000000' : '#475569'}" stroke-width="0.8"/>` +
                        `<text x="0" y="-1" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="9.8" font-weight="700" fill="${isBw ? '#000000' : '#0f172a'}">${escapeHtml(pin.label)}</text>` +
                        `</g>`;
                }
            }
        }
        out += `</g>`;

        if (isSheet) {
            const mcs = window.getComputedStyle(mapWrap);
            const mr = mapWrap.getBoundingClientRect();
            const mx1 = mr.left - frameRect.left, my1 = mr.top - frameRect.top;
            const mx2 = mr.right - frameRect.left, my2 = mr.bottom - frameRect.top;
            const mbw = parseFloat(mcs.borderTopWidth) || 1;
            const mbCol = cssColorToSvgFill(mcs.borderTopColor, 1);
            if (mcs.borderTopStyle === 'double' && mbw >= 2.5) {
                out += `<rect x="${mx1.toFixed(1)}" y="${my1.toFixed(1)}" width="${(mx2 - mx1).toFixed(1)}" height="${(my2 - my1).toFixed(1)}" fill="none" stroke="${mbCol.fill}" stroke-width="1.1"/>`;
                out += `<rect x="${(mx1 + 2.4).toFixed(1)}" y="${(my1 + 2.4).toFixed(1)}" width="${(mx2 - mx1 - 4.8).toFixed(1)}" height="${(my2 - my1 - 4.8).toFixed(1)}" fill="none" stroke="${mbCol.fill}" stroke-width="0.9"/>`;
            } else {
                out += `<rect x="${mx1.toFixed(1)}" y="${my1.toFixed(1)}" width="${(mx2 - mx1).toFixed(1)}" height="${(my2 - my1).toFixed(1)}" fill="none" stroke="${mbCol.fill}" stroke-width="${mbw.toFixed(2)}"/>`;
            }
            if (isHeaderOverlay) {
                out += renderSheetHeaderSvg();
            }
        } else {
            // Dyskretny podpis autora w lewym dolnym rogu na eksporcie pełnoekranowym
            out += `<text x="${(mapX + 10).toFixed(1)}" y="${(mapY + mh - 9).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="9" fill="#0f172a" fill-opacity="0.58" stroke="#ffffff" stroke-width="2" paint-order="stroke" stroke-linejoin="round">${escapeHtml(AUTHOR_CREDIT_PRINT)}</text>`;
        }

        const widgetBorderStroke = state.theme === 'print-bw' ? '#000000' : '#334155';
        const widgetInk = state.theme === 'print-bw' ? '#000000' : '#0f172a';
        if (state.showNorthArrow) {
            const naEl = document.getElementById('north-arrow');
            const nar = naEl ? naEl.getBoundingClientRect() : null;
            const nx = nar && nar.width > 0 ? (nar.left - frameRect.left) : (mapX + mw - 42);
            const ny = nar && nar.height > 0 ? (nar.top - frameRect.top) : (mapY + mh - 86);
            out += `<g transform="translate(${nx.toFixed(1)},${ny.toFixed(1)})"><rect width="30" height="38" rx="6" fill="#ffffff" fill-opacity="0.88" stroke="${widgetBorderStroke}" stroke-width="0.8"/><text x="15" y="10" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="8.5" font-weight="800" fill="${widgetInk}">N</text><polygon points="15,12 22,33 15,28" fill="${widgetInk}"/><polygon points="15,12 8,33 15,28" fill="#ffffff" stroke="${widgetInk}" stroke-width="1.1"/></g>`;
        }

        const scaleBarEl = document.querySelector('.scale-bar');
        const sbr = scaleBarEl ? scaleBarEl.getBoundingClientRect() : null;
        const sLabel = document.getElementById('scale-bar-label').textContent || '100 km';
        const sW = parseFloat(document.getElementById('scale-bar-line').style.width) || 76;
        const sbW = Math.max(sbr ? sbr.width : 0, sW + 16);
        const sbH = Math.max(sbr ? sbr.height : 0, 24);
        const sbX = sbr ? (sbr.left - frameRect.left) : (mapX + mw - sbW - 12);
        const sbY = sbr ? (sbr.top - frameRect.top) : (mapY + mh - sbH - 12);
        const lineX = sbX + (sbW - sW) / 2;
        const lineY = sbY + sbH - 9;
        out += `<g><rect x="${sbX.toFixed(1)}" y="${sbY.toFixed(1)}" width="${sbW.toFixed(1)}" height="${sbH.toFixed(1)}" rx="5" fill="#ffffff" fill-opacity="0.9" stroke="${widgetBorderStroke}" stroke-width="0.8"/><text x="${(sbX + sbW / 2).toFixed(1)}" y="${(sbY + 11.5).toFixed(1)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="9" font-weight="700" fill="${widgetInk}">${escapeHtml(sLabel)}</text><rect x="${lineX.toFixed(1)}" y="${lineY.toFixed(1)}" width="${(sW / 2).toFixed(1)}" height="5" fill="${widgetInk}" stroke="${widgetInk}" stroke-width="0.8"/><rect x="${(lineX + sW / 2).toFixed(1)}" y="${lineY.toFixed(1)}" width="${(sW / 2).toFixed(1)}" height="5" fill="#ffffff" stroke="${widgetInk}" stroke-width="0.8"/></g>`;

        if (isSheet) {
            if (legWrap && lwr && lwr.width > 0 && lwr.height > 0) {
                const lwcs = window.getComputedStyle(legWrap);
                out += renderCssBorderLine(lwr.left - frameRect.left, lwr.top - frameRect.top, lwr.right - frameRect.left, lwr.top - frameRect.top, parseFloat(lwcs.borderTopWidth) || 0, lwcs.borderTopStyle, lwcs.borderTopColor, false);
                out += renderCssBorderLine(lwr.left - frameRect.left, lwr.bottom - frameRect.top, lwr.right - frameRect.left, lwr.bottom - frameRect.top, parseFloat(lwcs.borderBottomWidth) || 0, lwcs.borderBottomStyle, lwcs.borderBottomColor, false);

                out += `<g clip-path="url(#export-legend-clip)">`;
                const symsWrap = document.getElementById('sheet-symbols');
                const swr = symsWrap.getBoundingClientRect();
                const swcs = window.getComputedStyle(symsWrap);
                out += renderCssBorderLine(swr.left - frameRect.left, swr.bottom - frameRect.top, swr.right - frameRect.left, swr.bottom - frameRect.top, parseFloat(swcs.borderBottomWidth) || 0, swcs.borderBottomStyle, swcs.borderBottomColor, false);

                for (const sit of document.querySelectorAll('#sheet-symbols .sheet-symbol-item')) {
                    const r = sit.getBoundingClientRect();
                    if (!r.width || !r.height) continue;
                    const sx = r.left - frameRect.left, sy = r.top - frameRect.top;
                    const inlineSvg = sit.querySelector('svg');
                    const sw = inlineSvg ? (parseFloat(inlineSvg.getAttribute('width')) || 14) : 0;
                    const sh = inlineSvg ? (parseFloat(inlineSvg.getAttribute('height')) || 10) : 0;
                    if (inlineSvg) {
                        const vb = inlineSvg.getAttribute('viewBox') || `0 0 ${sw} ${sh}`;
                        out += `<svg x="${sx.toFixed(1)}" y="${(sy + (r.height - sh) / 2).toFixed(1)}" width="${sw}" height="${sh}" viewBox="${escapeHtml(vb)}">${serializeSvgChildren(inlineSvg)}</svg>`;
                    }
                    out += `<text x="${(sx + sw + 4).toFixed(1)}" y="${(sy + r.height / 2 + 2.6).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="7.6" fill="#222222">${escapeHtml((sit.textContent || '').trim())}</text>`;
                }
                const gridEl = document.getElementById('sheet-legend-grid');
                const legFz = gridEl ? (parseFloat(window.getComputedStyle(gridEl).fontSize) || 7.0) : 7.0;
                for (const it of document.querySelectorAll('#sheet-legend-grid .sheet-legend-item')) {
                    const r = it.getBoundingClientRect();
                    if (!r.width || !r.height) continue;
                    const ix = r.left - frameRect.left, iy = r.top - frameRect.top;
                    const svgSw = it.querySelector('svg rect');
                    const fill = svgSw ? (svgSw.getAttribute('fill') || '#e2e8f0') : '#e2e8f0';
                    const label = it.querySelector('span') ? it.querySelector('span').textContent : '';
                    const txtW = Math.max(10, r.width - 17);
                    out += `<rect x="${ix.toFixed(1)}" y="${(iy + Math.max(0, (r.height - 9) / 2)).toFixed(1)}" width="12" height="9" fill="${escapeHtml(fill)}" stroke="#334155" stroke-width="0.6"/>`;
                    out += `<svg x="${(ix + 15).toFixed(1)}" y="${iy.toFixed(1)}" width="${txtW.toFixed(1)}" height="${(r.height + 1).toFixed(1)}" overflow="hidden"><text x="0" y="${(r.height / 2 + legFz * 0.34).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="${legFz.toFixed(2)}" fill="#111111">${escapeHtml(label)}</text></svg>`;
                }
                out += `</g>`;
            }

            const footEl = document.querySelector('.sheet-footer');
            const fLeft = document.getElementById('sheet-footer-sources');
            const fRight = document.getElementById('sheet-footer-right');
            if (footEl && fLeft && fRight) {
                const footR = footEl.getBoundingClientRect();
                const footCs = window.getComputedStyle(footEl);
                out += renderCssBorderLine(footR.left - frameRect.left, footR.top - frameRect.top, footR.right - frameRect.left, footR.top - frameRect.top, parseFloat(footCs.borderTopWidth) || 0, footCs.borderTopStyle, footCs.borderTopColor, false);
                const flr = fLeft.getBoundingClientRect();
                const fFz = parseFloat(window.getComputedStyle(fLeft).fontSize) || 7.2;
                const fLh = fFz * 1.25;
                const fLines = getWrappedTextLines(fLeft, false);
                const fStartY = flr.top - frameRect.top + fFz;
                fLines.forEach((ln, idx) => {
                    out += `<text x="${(flr.left - frameRect.left).toFixed(1)}" y="${(fStartY + idx * fLh).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="${fFz.toFixed(1)}" fill="#475569">${escapeHtml(ln)}</text>`;
                });
                const frr = fRight.getBoundingClientRect();
                out += `<text x="${(frr.right - frameRect.left).toFixed(1)}" y="${(frr.top - frameRect.top + fFz).toFixed(1)}" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="${fFz.toFixed(1)}" fill="#475569">${escapeHtml((fRight.textContent || '').trim())}</text>`;
            }
        }
        out += `</svg>`;
        return { svg: out, w: fw, h: fh };
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    function buildExportFilename(ext) {
        const base = stripDiacritics(state.sheetTitle || 'mapa_polski_etnograficzna')
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 64) || 'mapa_polski';
        const parts = [base];
        if (state.layout === 'sheet') parts.push(`${state.paper}_${state.orientation === 'landscape' ? 'poziomo' : 'pionowo'}`);
        if (state.theme === 'print-bw') parts.push('bw');
        return `${parts.join('_')}.${ext}`;
    }

    function exportSvg() {
        if (!state.geoReady) {
            showToast('Poczekaj na załadowanie granic Polski.');
            return;
        }
        try {
            syncOverlaysNow();
            const { svg } = buildExportSvgString();
            const fname = buildExportFilename('svg');
            downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), fname);
            showToast(`Wyeksportowano ${fname}.`);
        } catch (err) {
            console.error(err);
            showToast('Błąd podczas eksportu SVG.');
        }
    }

    function renderMapToPngBlob(callback) {
        syncOverlaysNow();
        const { svg, w, h } = buildExportSvgString();
        const maxDim = Math.max(w, h) || 1;
        const targetScale = state.pngQuality === 'hd' ? 3.2 : 2.1;
        const maxPx = state.pngQuality === 'hd' ? 6800 : 4200;
        const scale = Math.min(targetScale, maxPx / maxDim);
        const img = new Image();
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(w * scale);
                canvas.height = Math.round(h * scale);
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('Brak kontekstu 2D canvas.');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(pngBlob => {
                    callback(null, pngBlob, canvas.width, canvas.height);
                }, 'image/png');
            } catch (err) {
                callback(err, null, 0, 0);
            } finally {
                URL.revokeObjectURL(url);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            callback(new Error('Błąd renderowania obrazu SVG->PNG'), null, 0, 0);
        };
        img.src = url;
    }

    function exportPng() {
        if (!state.geoReady) {
            showToast('Poczekaj na załadowanie granic Polski.');
            return;
        }
        try {
            renderMapToPngBlob((err, pngBlob, cw, ch) => {
                if (err || !pngBlob) {
                    if (err) console.error(err);
                    showToast('Nie udało się wygenerować pliku PNG — użyj eksportu SVG lub PDF.');
                    return;
                }
                const fname = buildExportFilename('png');
                downloadBlob(pngBlob, fname);
                showToast(`Wyeksportowano PNG (${cw}×${ch} px).`);
            });
        } catch (err) {
            console.error(err);
            showToast('Błąd podczas eksportu PNG.');
        }
    }

    function copyMapPngToClipboard() {
        if (!state.geoReady) {
            showToast('Poczekaj na załadowanie granic Polski.');
            return;
        }
        if (!navigator.clipboard || typeof window.ClipboardItem === 'undefined') {
            showToast('Przeglądarka nie obsługuje kopiowania obrazów — pobierz plik PNG.');
            return;
        }
        try {
            renderMapToPngBlob(async (err, pngBlob, cw, ch) => {
                if (err || !pngBlob) {
                    showToast('Nie udało się wyrenderować obrazu do schowka.');
                    return;
                }
                try {
                    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': pngBlob })]);
                    showToast(`Skopiowano mapę do schowka (${cw}×${ch} px) — wklej przez Ctrl+V!`);
                } catch (clipErr) {
                    console.warn(clipErr);
                    showToast('Brak uprawnień schowka — użyj przycisku „Pobierz PNG”.');
                }
            });
        } catch (err) {
            console.error(err);
            showToast('Błąd podczas kopiowania obrazu.');
        }
    }

    // wektorowy zrzut SVG dla druku i zapisu PDF (identyczny z podgladem i PNG, bez przesuwania napisow)
    const printSvgStage = document.createElement('div');
    printSvgStage.id = 'print-svg-stage';
    printSvgStage.className = 'print-svg-stage';
    printSvgStage.setAttribute('aria-hidden', 'true');
    document.body.appendChild(printSvgStage);
    let printSvgActive = false;

    function prefixSvgIdsForPrint(svgStr) {
        const clean = svgStr.replace(/^<\?xml[^?]*\?>\s*/i, '');
        const ids = new Set();
        clean.replace(/\bid="([^"]+)"/g, (m, id) => {
            ids.add(id);
            return m;
        });
        let out = clean.replace(/\bid="([^"]+)"/g, (m, id) => ids.has(id) ? `id="prn-${id}"` : m);
        out = out.replace(/url\(#([^)]+)\)/g, (m, id) => ids.has(id) ? `url(#prn-${id})` : m);
        out = out.replace(/(xlink:)?href="#([^"]+)"/g, (m, pfx, id) => ids.has(id) ? `${pfx || ''}href="#prn-${id}"` : m);
        return out;
    }

    function preparePrintSnapshot() {
        if (!state.geoReady) return false;
        syncOverlaysNow();
        const { svg } = buildExportSvgString();
        printSvgStage.innerHTML = prefixSvgIdsForPrint(svg);
        document.documentElement.setAttribute('data-print-svg', 'ready');
        printSvgActive = true;
        return true;
    }

    function cleanupPrintSnapshot() {
        if (!printSvgActive) return;
        printSvgActive = false;
        document.documentElement.removeAttribute('data-print-svg');
        printSvgStage.innerHTML = '';
    }

    function openPrintDialog() {
        if (!state.geoReady) {
            showToast('Poczekaj na załadowanie granic Polski.');
            return;
        }
        try {
            preparePrintSnapshot();
        } catch (err) {
            console.error(err);
            cleanupPrintSnapshot();
        }
        requestAnimationFrame(() => {
            setTimeout(() => window.print(), 40);
        });
    }

    // Aktualizacja podziałki liniowej, podtytułu arkusza i reguły @page
    function updateScaleBar() {
        const centerLat = map.getCenter().lat;
        const p1 = map.latLngToContainerPoint([centerLat, map.getCenter().lng]);
        const p2 = map.latLngToContainerPoint([centerLat, map.getCenter().lng + 1]);
        const pxPerDeg = Math.abs(p2.x - p1.x);
        const kmPerDeg = 111.32 * Math.cos(centerLat * Math.PI / 180);
        const kmPerPx = pxPerDeg > 0 ? kmPerDeg / pxPerDeg : 1;
        const nice = [5, 10, 20, 25, 50, 100, 150, 200, 250, 500, 1000];
        let picked = null;
        for (const v of nice) { if (v / kmPerPx >= 52 && v / kmPerPx <= 120) { picked = v; break; } }
        if (picked === null) {
            let bestDiff = Infinity;
            for (const v of nice) {
                const diff = Math.abs(v / kmPerPx - 80);
                if (diff < bestDiff) { bestDiff = diff; picked = v; }
            }
        }
        document.getElementById('scale-bar-label').textContent = `${picked} km`;
        document.getElementById('scale-bar-line').style.width = `${Math.max(40, Math.min(130, Math.round(picked / kmPerPx)))}px`;
    }

    function updateSheetSubtitle() {
        const sub = state.subdivisionMode === 'extended' ? `Podział rozszerzony (${STD_REGIONS.length + EXTRA_REGIONS.length} reg.)` : `Podział podstawowy (${STD_REGIONS.length} reg.)`;
        document.getElementById('sheet-subtitle-display').textContent = `${sub} · Granice PRG / GUGiK`;
        const orientTxt = state.orientation === 'landscape' ? 'Poziomo' : 'Pionowo';
        document.getElementById('sheet-footer-note').textContent = `Arkusz ${state.paper.toUpperCase()} · ${orientTxt}`;
        const tbInfo = document.getElementById('sheet-toolbar-info');
        if (tbInfo) tbInfo.textContent = `Arkusz ${state.paper.toUpperCase()} · ${orientTxt}`;
    }

    function updateDynamicPageRule() {
        document.getElementById('dynamic-page-style').textContent = `@page { size: ${state.paper.toUpperCase()} ${state.orientation}; margin: 0; }`;
        updateSheetSubtitle();
    }

    function updatePrintLayoutHint() {
        const el = document.getElementById('print-layout-hint');
        if (!el) return;
        if (state.printLayout === 'sidebar') {
            el.textContent = state.showSheetLegend
                ? 'Mapa po lewej, po prawej nowoczesny panel boczny z grubą belką, tytułem i legendą.'
                : 'Nowoczesny nagłówek bezszeryfowy z grubą belką u góry oraz pełnoszerokościowa mapa bez legendy.';
        } else if (state.printLayout === 'editorial') {
            el.textContent = state.showSheetLegend
                ? 'Wyśrodkowany tytuł atlasowy z podwójną linią, legenda nad mapą i podwójna ramka.'
                : 'Wyśrodkowany tytuł atlasowy z podwójną linią oraz duża mapa w podwójnej ramce kartograficznej.';
        } else {
            el.textContent = state.showSheetLegend
                ? 'Klasyczny nagłówek nad mapą, mapa pośrodku i kompaktowa legenda u dołu arkusza.'
                : 'Maksymalna mapa z tytułem w kartuszu w lewym górnym rogu (bez legendy).';
        }
    }

    function syncSegmentedButtons() {
        document.querySelectorAll('[data-set-theme]').forEach(b => b.classList.toggle('active', b.dataset.setTheme === state.theme));
        document.querySelectorAll('[data-set-layout]').forEach(b => b.classList.toggle('active', b.dataset.setLayout === state.layout));
        document.querySelectorAll('[data-set-paper]').forEach(b => b.classList.toggle('active', b.dataset.setPaper === state.paper));
        document.querySelectorAll('[data-set-orientation]').forEach(b => b.classList.toggle('active', b.dataset.setOrientation === state.orientation));
        document.querySelectorAll('[data-set-print-layout]').forEach(b => b.classList.toggle('active', b.dataset.setPrintLayout === state.printLayout));
        document.querySelectorAll('[data-set-subdivision]').forEach(b => b.classList.toggle('active', b.dataset.setSubdivision === state.subdivisionMode));
        document.querySelectorAll('[data-set-priority]').forEach(b => b.classList.toggle('active', b.dataset.setPriority === state.labelPriority));
        document.querySelectorAll('[data-set-quiz-mode]').forEach(b => b.classList.toggle('active', b.dataset.setQuizMode === state.quizMode));
        document.querySelectorAll('[data-set-quiz-session]').forEach(b => b.classList.toggle('active', b.dataset.setQuizSession === state.quizSession));
        document.querySelectorAll('[data-set-png-quality]').forEach(b => b.classList.toggle('active', b.dataset.setPngQuality === state.pngQuality));
    }

    function syncFontSliders() {
        for (const k of ['global', 'city', 'woj', 'etno']) {
            document.getElementById(`rng-font-${k}`).value = String(state.fonts[k]);
            document.getElementById(`val-font-${k}`).textContent = `${state.fonts[k]}%`;
        }
    }

    function syncZoomUI() {
        const z = map.getZoom();
        document.getElementById('rng-zoom').value = z.toFixed(2);
        document.getElementById('val-zoom').textContent = z.toFixed(2);
    }

    function populateViewPresetSelect() {
        const sel = document.getElementById('view-preset-select');
        const cnt = document.getElementById('view-preset-count');
        if (!sel) return;
        sel.innerHTML = '';
        const groups = new Map();
        for (const p of VIEW_PRESETS) {
            if (!groups.has(p.group)) groups.set(p.group, []);
            groups.get(p.group).push(p);
        }
        for (const [gName, items] of groups.entries()) {
            const og = document.createElement('optgroup');
            og.label = gName;
            for (const p of items) {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.label;
                og.appendChild(opt);
            }
            sel.appendChild(og);
        }
        const customOpt = document.createElement('option');
        customOpt.value = 'custom';
        customOpt.textContent = 'Własna konfiguracja (zmodyfikowano)';
        sel.appendChild(customOpt);
        if (cnt) cnt.textContent = `${VIEW_PRESETS.length} presetów`;
    }

    function detectActiveViewPresetId() {
        for (const p of VIEW_PRESETS) {
            const c = p.config;
            if (state.theme !== c.theme) continue;
            if (state.showEtnoAreas !== c.showEtnoAreas) continue;
            if (state.showEtnoLabels !== c.showEtnoLabels) continue;
            if (state.showWojAreas !== Boolean(c.showWojAreas)) continue;
            if (state.showWojBorders !== c.showWojBorders) continue;
            if (state.showWojLabels !== c.showWojLabels) continue;
            if (state.showMacroBorders !== c.showMacroBorders) continue;
            if (state.showCountyGrid !== c.showCountyGrid) continue;
            if (state.showCityDots !== c.showCityDots) continue;
            if (state.showCityLabels !== c.showCityLabels) continue;
            if (state.showContext !== c.showContext) continue;
            if (state.showRivers !== c.showRivers) continue;
            if (c.showRivers && state.showRiverCurved !== c.showRiverCurved) continue;
            if (state.showMountains !== c.showMountains) continue;
            if (state.showGraticule !== c.showGraticule) continue;
            if (state.showNorthArrow !== c.showNorthArrow) continue;
            if (state.showSkanseny !== c.showSkanseny) continue;
            if (c.showSkanseny && state.showSkansenLabels !== c.showSkansenLabels) continue;
            if (state.showZabory !== c.showZabory) continue;
            if (c.showZabory && state.showZaboryLabels !== c.showZaboryLabels) continue;
            if (state.showWw2 !== Boolean(c.showWw2)) continue;
            if (c.showWw2 && state.showWw2Labels !== (c.showWw2Labels !== false)) continue;
            if ((c.showEtnoAreas || c.showEtnoLabels) && state.subdivisionMode !== c.subdivisionMode) continue;
            if ((c.showCityDots || c.showCityLabels) && state.cityPreset !== c.cityPreset) continue;
            const labelGroupsOn = (c.showCityLabels ? 1 : 0) + (c.showWojLabels ? 1 : 0) + (c.showEtnoLabels ? 1 : 0);
            if (labelGroupsOn >= 2 && state.labelPriority !== c.labelPriority) continue;
            if ((c.showEtnoAreas || c.showWojAreas) && c.theme !== 'print-bw') {
                if (state.opacity.etno !== c.opacityEtno || state.saturation.etno !== c.saturationEtno) continue;
            }
            if (state.fonts.global !== c.fonts.global) continue;
            if (c.showCityLabels && state.fonts.city !== c.fonts.city) continue;
            if (c.showWojLabels && state.fonts.woj !== c.fonts.woj) continue;
            if (c.showEtnoLabels && state.fonts.etno !== c.fonts.etno) continue;
            return p.id;
        }
        return 'custom';
    }

    function syncViewPresetSelector() {
        const sel = document.getElementById('view-preset-select');
        const hint = document.getElementById('view-preset-hint');
        if (!sel) return;
        const matchedId = detectActiveViewPresetId();
        sel.value = matchedId;
        const idx = VIEW_PRESETS.findIndex(p => p.id === matchedId);
        if (idx >= 0) {
            state.lastViewPresetIdx = idx;
            if (hint) hint.textContent = VIEW_PRESETS[idx].desc;
        } else if (hint) {
            hint.textContent = 'Zmodyfikowano ręcznie — wybierz preset z listy lub użyj przycisków ‹ ›, aby przełączyć na gotowy widok.';
        }
    }

    function applyViewPreset(presetId) {
        if (state.quiz.active) {
            showToast('Zakończ quiz przed zmianą gotowego widoku mapy.');
            syncViewPresetSelector();
            return;
        }
        const idx = VIEW_PRESETS.findIndex(p => p.id === presetId);
        if (idx < 0) return;
        const preset = VIEW_PRESETS[idx];
        const c = preset.config;
        const prevSubdivision = state.subdivisionMode;
        const prevTheme = state.theme;

        state.lastViewPresetIdx = idx;
        state.theme = c.theme;
        state.subdivisionMode = c.subdivisionMode;
        state.showEtnoAreas = c.showEtnoAreas;
        state.showEtnoLabels = c.showEtnoLabels;
        state.showWojAreas = Boolean(c.showWojAreas) && !c.showEtnoAreas;
        state.showWojBorders = c.showWojBorders;
        state.showWojLabels = c.showWojLabels;
        state.showMacroBorders = c.showMacroBorders;
        state.showCountyGrid = c.showCountyGrid;
        state.cityPreset = c.cityPreset;
        state.showCityDots = c.showCityDots;
        state.showCityLabels = c.showCityLabels;
        state.showContext = c.showContext;
        state.showRivers = c.showRivers;
        state.showRiverCurved = c.showRiverCurved;
        state.showMountains = c.showMountains;
        state.showGraticule = c.showGraticule;
        state.showNorthArrow = c.showNorthArrow;
        state.showSkanseny = c.showSkanseny;
        state.showSkansenLabels = c.showSkansenLabels;
        state.showZabory = c.showZabory;
        state.showZaboryLabels = c.showZaboryLabels;
        state.showWw2 = Boolean(c.showWw2);
        state.showWw2Labels = c.showWw2Labels !== false;
        state.labelPriority = c.labelPriority;
        state.opacity.etno = c.opacityEtno;
        state.saturation.etno = c.saturationEtno;
        state.fonts = { ...c.fonts };

        if (!state.showEtnoAreas) {
            if (state.spotlightRegionId || state.spotlightMacroId) {
                state.spotlightRegionId = null;
                state.spotlightMacroId = null;
                document.getElementById('spotlight-banner').classList.remove('is-open');
            }
            if (state.reassignMode) {
                state.reassignMode = false;
                document.getElementById('chk-reassign-mode').checked = false;
            }
        }
        if (BUILT_IN_SHEET_TITLES.has((state.sheetTitle || '').trim())) {
            state.sheetTitle = preset.sheetTitle;
            document.getElementById('inp-sheet-title').value = state.sheetTitle;
            document.getElementById('sheet-title-display').textContent = state.sheetTitle;
        }

        // Synchronizacja kontrolek panelu bocznego
        const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = val; };
        setChk('chk-etno-obszary', state.showEtnoAreas);
        setChk('chk-etno-nazwy', state.showEtnoLabels);
        setChk('chk-woj-kolory', state.showWojAreas);
        setChk('chk-woj-granice', state.showWojBorders);
        setChk('chk-woj-nazwy', state.showWojLabels);
        setChk('chk-macro-granice', state.showMacroBorders);
        setChk('chk-powiaty-siatka', state.showCountyGrid);
        setChk('chk-miasta-kropki', state.showCityDots);
        setChk('chk-miasta-nazwy', state.showCityLabels);
        setChk('chk-context', state.showContext);
        setChk('chk-rivers', state.showRivers);
        setChk('chk-river-curved', state.showRiverCurved);
        document.getElementById('chk-river-curved').disabled = !state.showRivers;
        setChk('chk-mountains', state.showMountains);
        setChk('chk-graticule', state.showGraticule);
        setChk('chk-north-arrow', state.showNorthArrow);
        setChk('chk-skanseny', state.showSkanseny);
        setChk('chk-skansen-labels', state.showSkansenLabels);
        document.getElementById('chk-skansen-labels').disabled = !state.showSkanseny;
        setChk('chk-zabory', state.showZabory);
        setChk('chk-zabory-labels', state.showZaboryLabels);
        document.getElementById('chk-zabory-labels').disabled = !state.showZabory;
        setChk('chk-ww2', state.showWw2);
        setChk('chk-ww2-labels', state.showWw2Labels);
        document.getElementById('chk-ww2-labels').disabled = !state.showWw2;

        document.getElementById('city-preset').value = state.cityPreset;
        document.getElementById('rng-opacity').value = String(state.opacity.etno);
        document.getElementById('val-opacity').textContent = `${state.opacity.etno}%`;
        document.getElementById('rng-saturation').value = String(state.saturation.etno);
        document.getElementById('val-saturation').textContent = `${state.saturation.etno}%`;
        document.getElementById('north-arrow').classList.toggle('is-hidden', !state.showNorthArrow);
        document.documentElement.setAttribute('data-theme', state.theme);
        document.getElementById('county-assign-popover').classList.remove('is-open');
        if (state.inspectedLabelKey) closeLabelInspector();
        map.closePopup();

        syncThemeUI();
        syncFontSliders();
        syncSegmentedButtons();
        updateSheetSubtitle();

        if (state.lastWojData && state.lastPowData) {
            state.showEtnoAreas ? (map.addLayer(etnoGroup), map.addLayer(etnoBorderGroup)) : (map.removeLayer(etnoGroup), map.removeLayer(etnoBorderGroup));
            state.showWojAreas ? map.addLayer(wojFillGroup) : map.removeLayer(wojFillGroup);
            state.showWojBorders ? map.addLayer(wojBorderGroup) : map.removeLayer(wojBorderGroup);
            state.showCountyGrid ? map.addLayer(powiatyGridLayer) : map.removeLayer(powiatyGridLayer);
            state.showMacroBorders ? map.addLayer(macroBorderGroup) : map.removeLayer(macroBorderGroup);
            state.showRivers ? map.addLayer(riverLayer) : map.removeLayer(riverLayer);
            state.showSkanseny ? map.addLayer(skansenLayer) : map.removeLayer(skansenLayer);
            state.showContext ? map.addLayer(contextLayer) : map.removeLayer(contextLayer);
            state.showGraticule ? map.addLayer(graticuleLayer) : map.removeLayer(graticuleLayer);

            if (state.subdivisionMode !== prevSubdivision) {
                rebuildEtnoDerivedLayers(true);
            } else {
                applyRegionColors();
                renderLegendsAndSyncMapSize();
                refreshActiveCardSwatch();
                if (state.activeCardRegionId) {
                    const spotBtn = document.getElementById('rc-spot-btn');
                    if (spotBtn) {
                        spotBtn.textContent = state.spotlightRegionId === state.activeCardRegionId ? 'Cofnij podśw.' : 'Podświetl';
                    }
                }
            }
            rebuildCityMarkers();
            buildGraticule();
            if (state.theme !== prevTheme) {
                buildContextAndRivers();
            }
            renderZaboryOverlay();
            renderWw2Overlay();
            renderCurvedRiverLabels();
            if (presetId === 'ww2-1939') {
                map.fitBounds([[47.65, 13.85], [55.95, 28.2]], { padding: isMobileViewport() ? [12, 12] : [22, 22] });
            }
            scheduleLabelsUpdate();
        }

        syncViewPresetSelector();
        scheduleSavePrefs();
        showToast(`Widok: ${preset.label.replace(/^\d+\.\s*/, '')}`);
    }

    function syncThemeUI() {
        const isBw = state.theme === 'print-bw';
        document.getElementById('rng-opacity').disabled = isBw;
        document.getElementById('rng-saturation').disabled = isBw;
        const hint = document.getElementById('theme-hint');
        if (isBw) hint.innerHTML = 'Tryb <strong>Druk B&amp;W</strong> używa unikalnych wektorowych wzorów kreskowania SVG — ostrych na każdej domowej drukarce (suwaki krycia i nasycenia są w tym trybie nieaktywne).';
        else if (state.theme === 'print-color') hint.innerHTML = 'Tryb <strong>Druk kolor</strong> stosuje jasne pastelowe odcienie oszczędzające tusz oraz klasyczną czcionkę szeryfową.';
        else hint.innerHTML = 'Tryb <strong>Ekran</strong> jest zoptymalizowany pod czytelną pracę w przeglądarce i żywe kolory wektorowe.';
    }

    function applyThemeStyles() {
        document.documentElement.setAttribute('data-theme', state.theme);
        syncThemeUI();

        applyRegionColors();
        rebuildCityMarkers();
        rebuildUserPinMarkers();
        buildGraticule();
        if (state.lastWojData) buildContextAndRivers();
        renderZaboryOverlay();
        renderWw2Overlay();
        renderCurvedRiverLabels();
        renderLegendsAndSyncMapSize();
        refreshActiveCardSwatch();
        scheduleLabelsUpdate();
    }

    function applyNoGrayBg(enabled, save = true) {
        state.noGrayBg = Boolean(enabled);
        document.documentElement.setAttribute('data-no-gray', state.noGrayBg ? 'on' : 'off');
        const c1 = document.getElementById('chk-no-gray');
        const c2 = document.getElementById('chk-no-gray-print');
        if (c1) c1.checked = state.noGrayBg;
        if (c2) c2.checked = state.noGrayBg;
        initSvgPatterns();
        if (state.lastWojData) {
            applyRegionColors();
            buildGraticule();
            buildContextAndRivers();
            renderLegends();
            refreshActiveCardSwatch();
            scheduleLabelsUpdate();
        }
        if (save) scheduleSavePrefs();
    }

    let updateCornerOverlaysForPopup = () => {};
    let refreshTimer = null;
    function refreshLayoutAndLabels() {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
            renderLegends();
            map.invalidateSize({ animate: false });
            updateScaleBar();
            renderZaboryOverlay();
            renderWw2Overlay();
            renderCurvedRiverLabels();
            scheduleLabelsUpdate();
            updateCornerOverlaysForPopup();
        }, 60);
    }

    let toastTimer = null;
    function showToast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.add('is-open');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-open'), 2800);
    }

    // Zapis/odczyt w localStorage oraz presetach JSON
    let saveTimer = null;
    function scheduleSavePrefs() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(serializePreset())); } catch (_) {}
        }, 250);
    }

    function serializePreset() {
        const c = map.getCenter();
        return {
            version: 3,
            uiMode: state.uiMode,
            presetName: state.presetName,
            theme: state.theme,
            layout: state.layout,
            paper: state.paper,
            orientation: state.orientation,
            printLayout: state.printLayout,
            subdivisionMode: state.subdivisionMode,
            cityPreset: state.cityPreset,
            labelPriority: state.labelPriority,
            sheetTitle: state.sheetTitle,
            showEtnoAreas: state.quiz.active && typeof state.quiz.savedEtnoAreas === 'boolean' ? state.quiz.savedEtnoAreas : state.showEtnoAreas,
            showEtnoLabels: state.quiz.active && typeof state.quiz.savedEtnoLabels === 'boolean' ? state.quiz.savedEtnoLabels : state.showEtnoLabels,
            showWojAreas: state.quiz.active && typeof state.quiz.savedWojAreas === 'boolean' ? state.quiz.savedWojAreas : state.showWojAreas,
            showWojBorders: state.showWojBorders,
            noGrayBg: state.noGrayBg,
            showWojLabels: state.showWojLabels,
            showMacroBorders: state.showMacroBorders,
            showCountyGrid: state.showCountyGrid,
            showCityDots: state.showCityDots,
            showCityLabels: state.showCityLabels,
            autoCitiesOnZoom: state.autoCitiesOnZoom,
            pinnedCities: [...state.pinnedCities],
            showContext: state.showContext,
            showRivers: state.showRivers,
            showRiverCurved: state.showRiverCurved,
            showMountains: state.showMountains,
            showGraticule: state.showGraticule,
            showNorthArrow: state.showNorthArrow,
            showSkanseny: state.showSkanseny,
            showSkansenLabels: state.showSkansenLabels,
            showZabory: state.showZabory,
            showZaboryLabels: state.showZaboryLabels,
            showWw2: state.showWw2,
            showWw2Labels: state.showWw2Labels,
            spotlightEnabled: state.spotlightEnabled,
            wrapLabels: state.wrapLabels,
            autoFitLabels: state.autoFitLabels,
            leaderLines: state.leaderLines,
            autoScaleLabels: state.autoScaleLabels,
            showSheetLegend: state.showSheetLegend,
            cropLegendToView: state.cropLegendToView,
            opacity: { ...state.opacity },
            saturation: { ...state.saturation },
            fonts: { ...state.fonts },
            wheelPx: state.wheelPx,
            customCountyMap: { ...state.customCountyMap },
            labelOffsets: { ...state.labelOffsets },
            labelStyles: { ...state.labelStyles },
            forcedLabels: [...state.forcedLabels],
            userPins: state.userPins.map(p => ({ id: p.id, lat: p.lat, lng: p.lng, label: p.label, color: p.color })),
            pngQuality: state.pngQuality,
            quizMode: state.quizMode,
            quizSession: state.quizSession,
            quizBestScore: state.quizBestScore,
            savedView: (state.geoReady && !state.quiz.active)
                ? { lat: Number(c.lat.toFixed(4)), lng: Number(c.lng.toFixed(4)), zoom: Number(map.getZoom().toFixed(2)) }
                : (state.savedView ? { ...state.savedView } : null)
        };
    }

    function applyPresetObj(p, applyLiveLayers) {
        if (!p || typeof p !== 'object') return;
        if (applyLiveLayers) {
            if (state.quiz.active) stopQuiz();
            pushUndoSnapshot();
            state.customCountyMap = {};
            state.labelOffsets = {};
            state.labelStyles = {};
            state.forcedLabels = [];
            state.pinnedCities = [];
            state.userPins = [];
            document.getElementById('county-assign-popover').classList.remove('is-open');
            if (state.inspectedLabelKey) closeLabelInspector();
        }
        if (['light', 'dark'].includes(p.uiMode)) state.uiMode = p.uiMode;
        if (['screen', 'print-color', 'print-bw'].includes(p.theme)) state.theme = p.theme;
        if (['fullscreen', 'sheet'].includes(p.layout)) state.layout = p.layout;
        if (['a4', 'a3'].includes(p.paper)) state.paper = p.paper;
        if (['landscape', 'portrait'].includes(p.orientation)) state.orientation = p.orientation;
        if (['classic', 'sidebar', 'editorial'].includes(p.printLayout)) {
            state.printLayout = p.printLayout;
        }
        if (['standard', 'extended'].includes(p.subdivisionMode)) state.subdivisionMode = p.subdivisionMode;
        if (['capitals', 'top30', 'extended42', 'top100', 'all'].includes(p.cityPreset)) state.cityPreset = p.cityPreset;
        if (['miasta', 'regiony'].includes(p.labelPriority)) state.labelPriority = p.labelPriority;
        if (typeof p.sheetTitle === 'string') state.sheetTitle = p.sheetTitle;
        if (typeof p.presetName === 'string') state.presetName = p.presetName;

        for (const key of [
            'showEtnoAreas', 'showEtnoLabels', 'showWojAreas', 'showWojBorders', 'showWojLabels', 'noGrayBg',
            'showMacroBorders', 'showCountyGrid', 'showCityDots', 'showCityLabels', 'autoCitiesOnZoom',
            'showContext', 'showRivers', 'showRiverCurved', 'showMountains', 'showGraticule',
            'showNorthArrow', 'showSkanseny', 'showSkansenLabels', 'showZabory',
            'showZaboryLabels', 'showWw2', 'showWw2Labels', 'spotlightEnabled', 'wrapLabels', 'autoFitLabels',
            'leaderLines', 'autoScaleLabels', 'showSheetLegend', 'cropLegendToView'
        ]) {
            if (typeof p[key] === 'boolean') state[key] = p[key];
        }
        if (state.showEtnoAreas && state.showWojAreas) {
            state.showWojAreas = false;
        }
        if (p.printLayout === 'map-only') {
            state.printLayout = 'classic';
            state.showSheetLegend = false;
        }
        if (typeof p.wheelPx === 'number' && p.wheelPx >= 120 && p.wheelPx <= 500) {
            state.wheelPx = p.wheelPx;
            map.options.wheelPxPerZoomLevel = state.wheelPx;
        }
        const assignClamped = (target, src, min, max) => {
            if (!src || typeof src !== 'object' || Array.isArray(src)) return;
            for (const k of Object.keys(target)) {
                const v = src[k];
                if (typeof v === 'number' && Number.isFinite(v)) target[k] = Math.max(min, Math.min(max, v));
            }
        };
        assignClamped(state.opacity, p.opacity, 0, 100);
        assignClamped(state.saturation, p.saturation, 0, 180);
        assignClamped(state.fonts, p.fonts, 40, 250);
        if (p.customCountyMap && typeof p.customCountyMap === 'object' && !Array.isArray(p.customCountyMap)) {
            const cleanCustom = {};
            for (const [k, v] of Object.entries(p.customCountyMap)) {
                if (!isSafeObjectKey(k)) continue;
                if (typeof v === 'string' && v.trim()) cleanCustom[k] = v.trim();
            }
            state.customCountyMap = cleanCustom;
        }
        if (p.labelOffsets && typeof p.labelOffsets === 'object' && !Array.isArray(p.labelOffsets)) {
            const cleanOff = {};
            for (const [k, v] of Object.entries(p.labelOffsets)) {
                if (!isSafeObjectKey(k)) continue;
                if (v && typeof v === 'object' && typeof v.dx === 'number' && Number.isFinite(v.dx) && typeof v.dy === 'number' && Number.isFinite(v.dy)) {
                    const entry = { dx: v.dx, dy: v.dy };
                    if (typeof v.wrapped === 'boolean') entry.wrapped = v.wrapped;
                    if (typeof v.variantIdx === 'number' && Number.isInteger(v.variantIdx) && v.variantIdx >= 0) entry.variantIdx = v.variantIdx;
                    cleanOff[k] = entry;
                }
            }
            state.labelOffsets = cleanOff;
        }
        if (p.labelStyles && typeof p.labelStyles === 'object' && !Array.isArray(p.labelStyles)) {
            const cleanSt = {};
            for (const [k, v] of Object.entries(p.labelStyles)) {
                if (!isSafeObjectKey(k)) continue;
                if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
                const entry = {};
                if (typeof v.rot === 'number' && Number.isFinite(v.rot)) entry.rot = Math.max(-90, Math.min(90, v.rot));
                if (typeof v.scale === 'number' && Number.isFinite(v.scale)) entry.scale = Math.max(0.5, Math.min(2.0, v.scale));
                if (typeof v.bg === 'boolean') entry.bg = v.bg;
                if (Object.keys(entry).length) cleanSt[k] = entry;
            }
            state.labelStyles = cleanSt;
        }
        if (Array.isArray(p.forcedLabels)) state.forcedLabels = p.forcedLabels.filter(k => typeof k === 'string');
        if (Array.isArray(p.userPins)) {
            state.userPins = p.userPins
                .filter(pin => pin && typeof pin.lat === 'number' && Number.isFinite(pin.lat) && typeof pin.lng === 'number' && Number.isFinite(pin.lng))
                .slice(0, 100)
                .map((pin, idx) => ({
                    id: typeof pin.id === 'string' && pin.id ? pin.id : `pin_${Date.now()}_${idx}`,
                    lat: Math.max(-85, Math.min(85, pin.lat)),
                    lng: Math.max(-180, Math.min(180, pin.lng)),
                    label: typeof pin.label === 'string' ? pin.label.slice(0, 60) : '',
                    color: typeof pin.color === 'string' && /^#[0-9a-f]{6}$/i.test(pin.color) ? pin.color : '#dc2626'
                }));
        }
        if (p.pngQuality === 'standard' || p.pngQuality === 'hd') state.pngQuality = p.pngQuality;
        if (p.quizSession === 'endless' || p.quizSession === 'challenge10') state.quizSession = p.quizSession;
        if (Array.isArray(p.pinnedCities)) {
            const seenPinned = new Set();
            state.pinnedCities = p.pinnedCities.filter(n => {
                if (typeof n !== 'string' || !validCityNames.has(n) || seenPinned.has(n)) return false;
                seenPinned.add(n);
                return true;
            });
        }
        if (p.quizMode === 'find-region' || p.quizMode === 'identify-county' || p.quizMode === 'culture-trivia') state.quizMode = p.quizMode;
        if (typeof p.quizBestScore === 'number' && Number.isFinite(p.quizBestScore) && p.quizBestScore >= 0) {
            state.quizBestScore = Math.max(state.quizBestScore, Math.floor(p.quizBestScore));
        }
        let hasPresetView = false;
        if (
            p.savedView &&
            typeof p.savedView.lat === 'number' && Number.isFinite(p.savedView.lat) &&
            typeof p.savedView.lng === 'number' && Number.isFinite(p.savedView.lng) &&
            typeof p.savedView.zoom === 'number' && Number.isFinite(p.savedView.zoom)
        ) {
            state.savedView = {
                lat: Math.max(-85, Math.min(85, p.savedView.lat)),
                lng: Math.max(-180, Math.min(180, p.savedView.lng)),
                zoom: Math.max(4.8, Math.min(10.5, p.savedView.zoom))
            };
            hasPresetView = true;
        }

        const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = val; };
        setChk('chk-etno-obszary', state.showEtnoAreas);
        setChk('chk-etno-nazwy', state.showEtnoLabels);
        setChk('chk-woj-kolory', state.showWojAreas);
        setChk('chk-woj-granice', state.showWojBorders);
        setChk('chk-no-gray', state.noGrayBg);
        setChk('chk-no-gray-print', state.noGrayBg);
        setChk('chk-woj-nazwy', state.showWojLabels);
        setChk('chk-macro-granice', state.showMacroBorders);
        setChk('chk-powiaty-siatka', state.showCountyGrid);
        setChk('chk-miasta-kropki', state.showCityDots);
        setChk('chk-miasta-nazwy', state.showCityLabels);
        setChk('chk-context', state.showContext);
        setChk('chk-rivers', state.showRivers);
        setChk('chk-river-curved', state.showRiverCurved);
        document.getElementById('chk-river-curved').disabled = !state.showRivers;
        setChk('chk-mountains', state.showMountains);
        setChk('chk-graticule', state.showGraticule);
        setChk('chk-north-arrow', state.showNorthArrow);
        setChk('chk-skanseny', state.showSkanseny);
        setChk('chk-skansen-labels', state.showSkansenLabels);
        document.getElementById('chk-skansen-labels').disabled = !state.showSkanseny;
        setChk('chk-zabory', state.showZabory);
        setChk('chk-zabory-labels', state.showZaboryLabels);
        document.getElementById('chk-zabory-labels').disabled = !state.showZabory;
        setChk('chk-ww2', state.showWw2);
        setChk('chk-ww2-labels', state.showWw2Labels);
        document.getElementById('chk-ww2-labels').disabled = !state.showWw2;
        setChk('chk-spotlight', state.spotlightEnabled);
        setChk('chk-wrap-labels', state.wrapLabels);
        setChk('chk-autofit-labels', state.autoFitLabels);
        setChk('chk-leader-lines', state.leaderLines);
        setChk('chk-auto-scale-labels', state.autoScaleLabels);
        setChk('chk-miasta-auto-zoom', state.autoCitiesOnZoom);
        setChk('chk-sheet-legend', state.showSheetLegend);
        setChk('chk-legend-crop', state.cropLegendToView);
        document.getElementById('chk-legend-crop').disabled = !state.showSheetLegend;

        document.getElementById('city-preset').value = state.cityPreset;
        updateCityUIHints();
        document.getElementById('inp-sheet-title').value = state.sheetTitle;
        document.getElementById('inp-preset-name').value = state.presetName;
        document.getElementById('rng-opacity').value = String(state.opacity.etno);
        document.getElementById('val-opacity').textContent = `${state.opacity.etno}%`;
        document.getElementById('rng-saturation').value = String(state.saturation.etno);
        document.getElementById('val-saturation').textContent = `${state.saturation.etno}%`;
        document.getElementById('rng-wheel').value = String(state.wheelPx);
        document.getElementById('val-wheel').textContent = `${state.wheelPx} px`;
        document.documentElement.setAttribute('data-theme', state.theme);
        document.documentElement.setAttribute('data-no-gray', state.noGrayBg ? 'on' : 'off');
        initSvgPatterns();
        document.documentElement.setAttribute('data-layout', state.layout);
        document.documentElement.setAttribute('data-paper', state.paper);
        document.documentElement.setAttribute('data-orientation', state.orientation);
        document.documentElement.setAttribute('data-print-layout', state.printLayout);
        document.documentElement.setAttribute('data-sheet-legend', state.showSheetLegend ? 'on' : 'off');
        document.getElementById('north-arrow').classList.toggle('is-hidden', !state.showNorthArrow);
        document.getElementById('sheet-title-display').textContent = state.sheetTitle || 'Mapa Polski';
        syncThemeUI();
        updateDynamicPageRule();
        syncFontSliders();
        syncSegmentedButtons();
        updatePrintLayoutHint();
        syncViewPresetSelector();

        if (applyLiveLayers && state.lastWojData && state.lastPowData) {
            rebuildEtnoDerivedLayers(true);
            state.showEtnoAreas ? (map.addLayer(etnoGroup), map.addLayer(etnoBorderGroup)) : (map.removeLayer(etnoGroup), map.removeLayer(etnoBorderGroup));
            state.showWojAreas ? map.addLayer(wojFillGroup) : map.removeLayer(wojFillGroup);
            state.showWojBorders ? map.addLayer(wojBorderGroup) : map.removeLayer(wojBorderGroup);
            state.showRivers ? map.addLayer(riverLayer) : map.removeLayer(riverLayer);
            state.showSkanseny ? map.addLayer(skansenLayer) : map.removeLayer(skansenLayer);
            state.showContext ? map.addLayer(contextLayer) : map.removeLayer(contextLayer);
            state.showCountyGrid ? map.addLayer(powiatyGridLayer) : map.removeLayer(powiatyGridLayer);
            state.showMacroBorders ? map.addLayer(macroBorderGroup) : map.removeLayer(macroBorderGroup);
            state.showGraticule ? map.addLayer(graticuleLayer) : map.removeLayer(graticuleLayer);
            if (!state.showEtnoAreas && state.reassignMode) {
                state.reassignMode = false;
                document.getElementById('chk-reassign-mode').checked = false;
            }
            if (!state.spotlightEnabled || !state.showEtnoAreas) setSpotlightRegion(null);
            applyThemeStyles();
            if (hasPresetView && state.savedView) {
                map.invalidateSize({ animate: false });
                map.setView([state.savedView.lat, state.savedView.lng], state.savedView.zoom, { animate: false });
                syncVisibleCityTiers();
            }
            refreshLayoutAndLabels();
        }
    }

    // Podpięcie zdarzeń UI
    function bindEvents() {
        // Zakładki (z obsługą klawiatury WAI-ARIA: ArrowLeft/ArrowRight/Home/End)
        const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));
        const activateTab = (btn, shouldFocus = false) => {
            tabButtons.forEach(b => {
                const active = b === btn;
                b.classList.toggle('is-active', active);
                b.setAttribute('aria-selected', String(active));
                b.setAttribute('tabindex', active ? '0' : '-1');
            });
            document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('is-active', p.id === `tab-${btn.dataset.tab}`));
            if (shouldFocus) btn.focus();
        };
        tabButtons.forEach((btn, idx) => {
            btn.addEventListener('click', () => activateTab(btn, false));
            btn.addEventListener('keydown', ev => {
                if (ev.key === 'ArrowRight') {
                    ev.preventDefault();
                    activateTab(tabButtons[(idx + 1) % tabButtons.length], true);
                } else if (ev.key === 'ArrowLeft') {
                    ev.preventDefault();
                    activateTab(tabButtons[(idx - 1 + tabButtons.length) % tabButtons.length], true);
                } else if (ev.key === 'Home') {
                    ev.preventDefault();
                    activateTab(tabButtons[0], true);
                } else if (ev.key === 'End') {
                    ev.preventDefault();
                    activateTab(tabButtons[tabButtons.length - 1], true);
                }
            });
        });

        // Delegacja przycisków otwierania karty regionu z popupów (bez inline onclick i globalnych zmiennych)
        map.getContainer().addEventListener('click', ev => {
            const pinBtn = ev.target.closest('[data-toggle-pin-city]');
            if (pinBtn && !state.quiz.active) {
                ev.stopPropagation();
                togglePinCity(pinBtn.dataset.togglePinCity, pinBtn);
                return;
            }
            const btn = ev.target.closest('[data-open-region-card]');
            if (!btn || state.quiz.active) return;
            ev.stopPropagation();
            const targetRegId = btn.dataset.openRegionCard;
            map.closePopup();
            openRegionCard(targetRegId);
            const ri = state.regionItems.find(r => r.id === targetRegId);
            if (ri && !state.showEtnoAreas) {
                map.fitBounds(ri.bounds, getRegionCardFitOptions(8.2));
            }
        });

        // Zwijanie/rozwijanie panelu i tryb ciemny interfejsu
        document.getElementById('btn-ui-dark').addEventListener('click', () => {
            applyUiMode(state.uiMode === 'dark' ? 'light' : 'dark', true);
        });
        document.getElementById('btn-collapse-sidebar').addEventListener('click', () => setSidebarCollapsed(true));
        document.getElementById('btn-expand-sidebar').addEventListener('click', () => setSidebarCollapsed(false));
        const sidebarBackdrop = document.getElementById('sidebar-backdrop');
        if (sidebarBackdrop) {
            sidebarBackdrop.addEventListener('click', () => setSidebarCollapsed(true));
        }

        // Pływający pasek szybkich narzędzi mapy (HUD)
        document.getElementById('btn-hud-zoom-in').addEventListener('click', () => map.setZoom(Math.min(10.5, map.getZoom() + 0.45)));
        document.getElementById('btn-hud-zoom-out').addEventListener('click', () => map.setZoom(Math.max(4.8, map.getZoom() - 0.45)));
        document.getElementById('btn-hud-fit').addEventListener('click', () => {
            map.fitBounds(POLAND_BOUNDS, { padding: isMobileViewport() ? [12, 12] : [22, 22] });
        });
        document.getElementById('btn-hud-measure').addEventListener('click', () => {
            state.measure.active ? stopMeasure() : startMeasure();
        });
        document.getElementById('btn-hud-pin').addEventListener('click', () => {
            state.pinMode.active ? stopPinMode() : startPinMode();
        });
        document.getElementById('btn-hud-compare').addEventListener('click', () => {
            state.compare.open ? closeComparePanel() : openComparePanel(state.activeCardRegionId || state.spotlightRegionId || null);
        });
        document.getElementById('btn-hud-share').addEventListener('click', copyShareLink);

        const helpModal = document.getElementById('help-modal-backdrop');
        const closeHelpModal = () => helpModal.classList.remove('is-open');
        document.getElementById('btn-hud-help').addEventListener('click', () => helpModal.classList.toggle('is-open'));
        document.getElementById('btn-close-help').addEventListener('click', closeHelpModal);
        helpModal.addEventListener('click', ev => { if (ev.target === helpModal) closeHelpModal(); });

        // Baner i popover własnych pinezek
        document.getElementById('btn-pin-mode-close').addEventListener('click', stopPinMode);
        document.getElementById('btn-pins-clear-all').addEventListener('click', () => {
            if (!state.userPins.length) return;
            state.userPins = [];
            document.getElementById('pin-popover').classList.remove('is-open');
            rebuildUserPinMarkers();
            syncPinBannerUI();
            scheduleSavePrefs();
            showToast('Usunięto wszystkie własne pinezki.');
        });
        document.getElementById('pin-pop-close').addEventListener('click', () => {
            document.getElementById('pin-popover').classList.remove('is-open');
        });
        document.getElementById('pin-pop-save').addEventListener('click', savePinFromPopover);
        document.getElementById('pin-pop-label').addEventListener('keydown', ev => {
            if (ev.key === 'Enter') { ev.preventDefault(); savePinFromPopover(); }
        });
        document.getElementById('pin-pop-delete').addEventListener('click', () => {
            if (state.pinMode.editingId) deletePinById(state.pinMode.editingId);
        });
        document.querySelectorAll('#pin-popover .pin-color-dot').forEach(dot => {
            dot.addEventListener('click', () => syncPinColorDots(dot.dataset.pinColor));
        });

        // Baner pomiaru odległości
        document.getElementById('btn-measure-undo').addEventListener('click', undoMeasurePoint);
        document.getElementById('btn-measure-clear').addEventListener('click', clearMeasurePoints);
        document.getElementById('btn-measure-close').addEventListener('click', stopMeasure);

        // Panel porównania regionów
        document.getElementById('btn-close-compare').addEventListener('click', closeComparePanel);
        document.getElementById('cmp-select-a').addEventListener('change', e => {
            state.compare.regA = e.target.value;
            renderComparePanel();
            applyRegionColors();
        });
        document.getElementById('cmp-select-b').addEventListener('change', e => {
            state.compare.regB = e.target.value;
            renderComparePanel();
            applyRegionColors();
        });
        document.getElementById('btn-cmp-swap').addEventListener('click', () => {
            const tmp = state.compare.regA;
            state.compare.regA = state.compare.regB;
            state.compare.regB = tmp;
            renderComparePanel();
            applyRegionColors();
        });

        // Pasek szybkiego podglądu arkusza wydruku
        const sheetToggleSideBtn = document.getElementById('btn-sheet-toggle-sidebar');
        const syncSheetToggleLabel = () => {
            if (!sheetToggleSideBtn) return;
            const collapsed = document.getElementById('sidebar').classList.contains('is-collapsed');
            sheetToggleSideBtn.textContent = collapsed ? 'Pokaż panel' : 'Pełny podgląd';
        };
        if (sheetToggleSideBtn) {
            sheetToggleSideBtn.addEventListener('click', () => {
                const collapsed = document.getElementById('sidebar').classList.contains('is-collapsed');
                setSidebarCollapsed(!collapsed);
                syncSheetToggleLabel();
            });
        }
        document.getElementById('btn-collapse-sidebar').addEventListener('click', syncSheetToggleLabel);
        document.getElementById('btn-expand-sidebar').addEventListener('click', syncSheetToggleLabel);
        document.getElementById('btn-sheet-fit-poland').addEventListener('click', () => {
            map.fitBounds(POLAND_BOUNDS, { padding: [18, 18] });
        });
        document.getElementById('btn-sheet-quick-print').addEventListener('click', openPrintDialog);
        document.getElementById('btn-sheet-quick-svg').addEventListener('click', exportSvg);
        document.getElementById('btn-sheet-quick-png').addEventListener('click', exportPng);
        document.getElementById('btn-sheet-quick-copy').addEventListener('click', copyMapPngToClipboard);
        document.getElementById('btn-sheet-exit').addEventListener('click', () => {
            state.layout = 'fullscreen';
            document.documentElement.setAttribute('data-layout', 'fullscreen');
            syncSegmentedButtons();
            refreshLayoutAndLabels();
            scheduleSavePrefs();
        });

        // Wyszukiwarka uniwersalna
        const sInput = document.getElementById('global-search-input');
        const sRes = document.getElementById('global-search-results');
        const sClearBtn = document.getElementById('btn-clear-search');
        const closeSearchDropdown = () => {
            sRes.classList.remove('is-open');
            sInput.setAttribute('aria-expanded', 'false');
            state.activeSearchIdx = -1;
        };
        const syncSearchClearBtn = () => {
            if (sClearBtn) sClearBtn.classList.toggle('is-visible', Boolean(sInput.value));
        };
        const renderSearch = () => {
            syncSearchClearBtn();
            const q = stripDiacritics(sInput.value.trim());
            if (!q) { closeSearchDropdown(); return; }
            const scored = [];
            for (const item of state.searchIndex) {
                const sc = scoreSearchHit(item, q);
                if (sc > 0) scored.push({ item, sc });
            }
            scored.sort((a, b) => b.sc - a.sc || a.item.label.localeCompare(b.item.label, 'pl'));
            const hits = scored.slice(0, 14).map(x => x.item);
            state.activeSearchIdx = -1;
            sRes.innerHTML = hits.length
                ? hits.map((h, i) => `<button type="button" class="search-item" role="option" aria-selected="false" data-si="${i}"><span>${escapeHtml(h.label)}</span><span class="search-badge ${h.badgeCls || ''}">${escapeHtml(h.sub)}</span></button>`).join('')
                : `<div style="padding:8px 10px;font-size:11.5px;color:var(--ui-muted);">Brak wyników dla „${escapeHtml(sInput.value)}”.</div>`;
            sRes.querySelectorAll('[data-si]').forEach(b => {
                b.addEventListener('click', () => {
                    closeSearchDropdown();
                    selectSearchItem(hits[parseInt(b.dataset.si, 10)]);
                });
            });
            sRes.classList.add('is-open');
            sInput.setAttribute('aria-expanded', 'true');
        };
        if (sClearBtn) {
            sClearBtn.addEventListener('click', () => {
                sInput.value = '';
                syncSearchClearBtn();
                closeSearchDropdown();
                sInput.focus();
            });
        }
        sInput.addEventListener('input', renderSearch);
        sInput.addEventListener('focus', () => {
            if (sInput.value.trim()) renderSearch();
        });
        sInput.addEventListener('keydown', ev => {
            if (!sRes.classList.contains('is-open')) return;
            const btns = sRes.querySelectorAll('.search-item');
            if (!btns.length) return;
            if (ev.key === 'ArrowDown') {
                ev.preventDefault();
                state.activeSearchIdx = Math.min(btns.length - 1, state.activeSearchIdx + 1);
            } else if (ev.key === 'ArrowUp') {
                ev.preventDefault();
                state.activeSearchIdx = Math.max(0, state.activeSearchIdx - 1);
            } else if (ev.key === 'Enter') {
                ev.preventDefault();
                const targetIdx = state.activeSearchIdx >= 0 ? state.activeSearchIdx : 0;
                btns[targetIdx].click();
                return;
            } else if (ev.key === 'Escape') {
                ev.stopPropagation();
                closeSearchDropdown();
                return;
            } else {
                return;
            }
            btns.forEach((b, i) => {
                const active = i === state.activeSearchIdx;
                b.classList.toggle('is-active', active);
                b.setAttribute('aria-selected', String(active));
            });
            if (state.activeSearchIdx >= 0 && btns[state.activeSearchIdx]) {
                btns[state.activeSearchIdx].scrollIntoView({ block: 'nearest' });
            }
        });
        document.addEventListener('click', ev => {
            if (!ev.target.closest('.global-search-wrap')) closeSearchDropdown();
        });

        // Gotowe widoki mapy (presety)
        document.getElementById('view-preset-select').addEventListener('change', e => {
            if (e.target.value === 'custom') return;
            applyViewPreset(e.target.value);
        });
        document.getElementById('btn-preset-prev').addEventListener('click', () => {
            const cur = VIEW_PRESETS.findIndex(p => p.id === detectActiveViewPresetId());
            const base = cur >= 0 ? cur : state.lastViewPresetIdx;
            const prevIdx = (base - 1 + VIEW_PRESETS.length) % VIEW_PRESETS.length;
            applyViewPreset(VIEW_PRESETS[prevIdx].id);
        });
        document.getElementById('btn-preset-next').addEventListener('click', () => {
            const cur = VIEW_PRESETS.findIndex(p => p.id === detectActiveViewPresetId());
            const base = cur >= 0 ? cur : state.lastViewPresetIdx;
            const nextIdx = (base + 1) % VIEW_PRESETS.length;
            applyViewPreset(VIEW_PRESETS[nextIdx].id);
        });

        // Poziom podziału
        document.querySelectorAll('[data-set-subdivision]').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.dataset.setSubdivision;
                if (mode === state.subdivisionMode) return;
                state.subdivisionMode = mode;
                document.getElementById('county-assign-popover').classList.remove('is-open');
                syncSegmentedButtons();
                if (state.countyLayers.length) rebuildEtnoDerivedLayers(true);
                if (state.quiz.active) nextQuizQuestion();
                syncViewPresetSelector();
                scheduleSavePrefs();
            });
        });

        // Podstawowe warstwy
        document.getElementById('chk-etno-obszary').addEventListener('change', e => {
            state.showEtnoAreas = e.target.checked;
            if (state.showEtnoAreas) {
                if (state.showWojAreas) {
                    state.showWojAreas = false;
                    document.getElementById('chk-woj-kolory').checked = false;
                    map.removeLayer(wojFillGroup);
                }
                map.addLayer(etnoGroup);
                map.addLayer(etnoBorderGroup);
            } else {
                map.removeLayer(etnoGroup);
                map.removeLayer(etnoBorderGroup);
                if (state.spotlightRegionId) setSpotlightRegion(null);
                if (state.reassignMode) {
                    state.reassignMode = false;
                    document.getElementById('chk-reassign-mode').checked = false;
                }
                document.getElementById('county-assign-popover').classList.remove('is-open');
                map.closePopup();
            }
            syncViewPresetSelector();
            renderLegendsAndSyncMapSize();
            scheduleSavePrefs();
        });
        document.getElementById('chk-etno-nazwy').addEventListener('change', e => {
            state.showEtnoLabels = e.target.checked;
            syncViewPresetSelector();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-woj-granice').addEventListener('change', e => {
            state.showWojBorders = e.target.checked;
            state.showWojBorders ? map.addLayer(wojBorderGroup) : map.removeLayer(wojBorderGroup);
            syncViewPresetSelector();
            renderLegendsAndSyncMapSize();
            scheduleSavePrefs();
        });
        document.getElementById('chk-woj-kolory').addEventListener('change', e => {
            state.showWojAreas = e.target.checked;
            if (state.showWojAreas) {
                let disabledEtno = false;
                if (state.showEtnoAreas) {
                    state.showEtnoAreas = false;
                    document.getElementById('chk-etno-obszary').checked = false;
                    map.removeLayer(etnoGroup);
                    map.removeLayer(etnoBorderGroup);
                    if (state.spotlightRegionId) setSpotlightRegion(null);
                    if (state.reassignMode) {
                        state.reassignMode = false;
                        document.getElementById('chk-reassign-mode').checked = false;
                    }
                    document.getElementById('county-assign-popover').classList.remove('is-open');
                    map.closePopup();
                    disabledEtno = true;
                }
                map.addLayer(wojFillGroup);
                applyRegionColors();
                if (disabledEtno) showToast('Włączono kolory województw (wyłączono obszary regionów).');
            } else {
                map.removeLayer(wojFillGroup);
            }
            syncViewPresetSelector();
            renderLegendsAndSyncMapSize();
            scheduleSavePrefs();
        });
        document.getElementById('chk-woj-nazwy').addEventListener('change', e => {
            state.showWojLabels = e.target.checked;
            syncViewPresetSelector();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-macro-granice').addEventListener('change', e => {
            state.showMacroBorders = e.target.checked;
            state.showMacroBorders ? map.addLayer(macroBorderGroup) : map.removeLayer(macroBorderGroup);
            syncViewPresetSelector();
            renderLegendsAndSyncMapSize();
            scheduleSavePrefs();
        });
        document.getElementById('chk-powiaty-siatka').addEventListener('change', e => {
            state.showCountyGrid = e.target.checked;
            state.showCountyGrid ? map.addLayer(powiatyGridLayer) : map.removeLayer(powiatyGridLayer);
            syncViewPresetSelector();
            scheduleSavePrefs();
        });

        // Miasta
        document.getElementById('city-preset').addEventListener('change', e => { state.cityPreset = e.target.value; syncViewPresetSelector(); syncVisibleCityTiers(); scheduleLabelsUpdate(); scheduleSavePrefs(); });
        document.getElementById('chk-miasta-kropki').addEventListener('change', e => { state.showCityDots = e.target.checked; syncViewPresetSelector(); syncVisibleCityTiers(); renderLegendsAndSyncMapSize(); scheduleLabelsUpdate(); scheduleSavePrefs(); });
        document.getElementById('chk-miasta-nazwy').addEventListener('change', e => { state.showCityLabels = e.target.checked; syncViewPresetSelector(); updateCityUIHints(); scheduleLabelsUpdate(); scheduleSavePrefs(); });
        document.getElementById('chk-miasta-auto-zoom').addEventListener('change', e => { state.autoCitiesOnZoom = e.target.checked; syncVisibleCityTiers(); scheduleLabelsUpdate(); scheduleSavePrefs(); });
        document.getElementById('btn-clear-pinned-cities').addEventListener('click', () => {
            if (!state.pinnedCities.length) return;
            state.pinnedCities = [];
            rebuildCityMarkers();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
            showToast('Usunięto przypięte miasta.');
        });

        // Kontekst geograficzny
        document.getElementById('chk-context').addEventListener('change', e => {
            state.showContext = e.target.checked;
            state.showContext ? map.addLayer(contextLayer) : map.removeLayer(contextLayer);
            syncViewPresetSelector();
            renderLegendsAndSyncMapSize();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-rivers').addEventListener('change', e => {
            state.showRivers = e.target.checked;
            document.getElementById('chk-river-curved').disabled = !state.showRivers;
            state.showRivers ? map.addLayer(riverLayer) : map.removeLayer(riverLayer);
            syncViewPresetSelector();
            renderCurvedRiverLabels();
            renderLegendsAndSyncMapSize();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-river-curved').addEventListener('change', e => {
            state.showRiverCurved = e.target.checked;
            syncViewPresetSelector();
            renderCurvedRiverLabels();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-mountains').addEventListener('change', e => {
            state.showMountains = e.target.checked;
            syncViewPresetSelector();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-graticule').addEventListener('change', e => {
            state.showGraticule = e.target.checked;
            state.showGraticule ? map.addLayer(graticuleLayer) : map.removeLayer(graticuleLayer);
            syncViewPresetSelector();
            scheduleSavePrefs();
        });
        document.getElementById('chk-north-arrow').addEventListener('change', e => {
            state.showNorthArrow = e.target.checked;
            document.getElementById('north-arrow').classList.toggle('is-hidden', !state.showNorthArrow);
            syncViewPresetSelector();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });

        // Dziedzictwo i historia
        document.getElementById('chk-skanseny').addEventListener('change', e => {
            state.showSkanseny = e.target.checked;
            document.getElementById('chk-skansen-labels').disabled = !state.showSkanseny;
            state.showSkanseny ? map.addLayer(skansenLayer) : map.removeLayer(skansenLayer);
            syncViewPresetSelector();
            renderLegendsAndSyncMapSize();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-skansen-labels').addEventListener('change', e => {
            state.showSkansenLabels = e.target.checked;
            syncViewPresetSelector();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-zabory').addEventListener('change', e => {
            state.showZabory = e.target.checked;
            document.getElementById('chk-zabory-labels').disabled = !state.showZabory;
            if (state.showZabory && state.showWw2) {
                state.showWw2 = false;
                document.getElementById('chk-ww2').checked = false;
                document.getElementById('chk-ww2-labels').disabled = true;
                renderWw2Overlay();
            }
            syncViewPresetSelector();
            renderZaboryOverlay();
            renderLegendsAndSyncMapSize();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-zabory-labels').addEventListener('change', e => {
            state.showZaboryLabels = e.target.checked;
            syncViewPresetSelector();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-ww2').addEventListener('change', e => {
            state.showWw2 = e.target.checked;
            document.getElementById('chk-ww2-labels').disabled = !state.showWw2;
            if (state.showWw2 && state.showZabory) {
                state.showZabory = false;
                document.getElementById('chk-zabory').checked = false;
                document.getElementById('chk-zabory-labels').disabled = true;
                renderZaboryOverlay();
            }
            syncViewPresetSelector();
            renderWw2Overlay();
            renderLegendsAndSyncMapSize();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-ww2-labels').addEventListener('change', e => {
            state.showWw2Labels = e.target.checked;
            syncViewPresetSelector();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });

        // Narzędzia interaktywne
        document.getElementById('chk-spotlight').addEventListener('change', e => {
            state.spotlightEnabled = e.target.checked;
            if (!state.spotlightEnabled) setSpotlightRegion(null);
            scheduleSavePrefs();
        });
        document.getElementById('btn-clear-spotlight').addEventListener('click', () => setSpotlightRegion(null));
        document.getElementById('chk-reassign-mode').addEventListener('change', e => {
            state.reassignMode = e.target.checked;
            if (state.reassignMode) {
                if (!state.showEtnoAreas) {
                    state.showEtnoAreas = true;
                    document.getElementById('chk-etno-obszary').checked = true;
                    if (state.showWojAreas) {
                        state.showWojAreas = false;
                        document.getElementById('chk-woj-kolory').checked = false;
                        map.removeLayer(wojFillGroup);
                    }
                    map.addLayer(etnoGroup);
                    map.addLayer(etnoBorderGroup);
                    syncViewPresetSelector();
                    renderLegendsAndSyncMapSize();
                    scheduleSavePrefs();
                }
                map.closePopup();
                closeSidebarOnMobile();
                showToast('Tryb edytora powiatów włączony — kliknij dowolny powiat.');
            } else {
                document.getElementById('county-assign-popover').classList.remove('is-open');
            }
        });
        document.getElementById('btn-reset-assign').addEventListener('click', () => {
            if (Object.keys(state.customCountyMap).length) pushUndoSnapshot();
            state.customCountyMap = {};
            document.getElementById('county-assign-popover').classList.remove('is-open');
            rebuildEtnoDerivedLayers(true);
            scheduleSavePrefs();
            showToast('Przywrócono domyślne przypisania powiatów.');
        });

        // Popover przypisania powiatu
        document.getElementById('cap-close-btn').addEventListener('click', () => document.getElementById('county-assign-popover').classList.remove('is-open'));
        document.getElementById('cap-save-btn').addEventListener('click', () => {
            if (!state.assignedCounty) return;
            const county = state.assignedCounty;
            const chosenRegId = document.getElementById('cap-select').value;
            document.getElementById('county-assign-popover').classList.remove('is-open');
            if (chosenRegId === county.regId) return;
            pushUndoSnapshot();
            const defaultRegId = resolveDefaultCountyRegionId(county.countyKey, county.countyNorm);
            if (chosenRegId === defaultRegId) {
                delete state.customCountyMap[county.countyKey];
            } else {
                state.customCountyMap[county.countyKey] = chosenRegId;
            }
            rebuildEtnoDerivedLayers(true);
            scheduleSavePrefs();
            showToast(`Przeniesiono pow. ${county.rawName}.`);
        });
        document.getElementById('cap-reset-btn').addEventListener('click', () => {
            if (!state.assignedCounty) return;
            const county = state.assignedCounty;
            const key = county.countyKey;
            document.getElementById('county-assign-popover').classList.remove('is-open');
            if (!Object.prototype.hasOwnProperty.call(state.customCountyMap, key)) return;
            pushUndoSnapshot();
            delete state.customCountyMap[key];
            rebuildEtnoDerivedLayers(true);
            scheduleSavePrefs();
            showToast(`Przywrócono domyślny region dla pow. ${county.rawName}.`);
        });

        // Karta regionu
        document.getElementById('btn-close-card').addEventListener('click', closeRegionCard);

        // Quiz
        document.getElementById('btn-header-quiz').addEventListener('click', () => state.quiz.active ? stopQuiz() : startQuiz());
        document.getElementById('chk-quiz-toggle').addEventListener('change', e => e.target.checked ? startQuiz() : stopQuiz());
        document.getElementById('btn-quiz-close').addEventListener('click', stopQuiz);
        document.getElementById('btn-quiz-collapse').addEventListener('click', () => { state.quiz.collapsed = !state.quiz.collapsed; renderQuizPanel(); });
        document.getElementById('btn-quiz-hint').addEventListener('click', showQuizHint);
        document.getElementById('btn-quiz-next').addEventListener('click', nextQuizQuestion);
        document.querySelectorAll('[data-set-quiz-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setQuizMode === state.quizMode) return;
                state.quizMode = btn.dataset.setQuizMode;
                syncSegmentedButtons();
                if (state.quiz.active) restartQuizSession();
                scheduleSavePrefs();
            });
        });
        document.querySelectorAll('[data-set-quiz-session]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setQuizSession === state.quizSession) return;
                state.quizSession = btn.dataset.setQuizSession;
                syncSegmentedButtons();
                if (state.quiz.active) restartQuizSession();
                scheduleSavePrefs();
            });
        });

        // Szata graficzna i kolory
        document.querySelectorAll('[data-set-theme]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setTheme === state.theme) return;
                state.theme = btn.dataset.setTheme;
                syncSegmentedButtons();
                applyThemeStyles();
                syncViewPresetSelector();
                scheduleSavePrefs();
            });
        });
        document.getElementById('chk-no-gray').addEventListener('change', e => applyNoGrayBg(e.target.checked, true));
        document.getElementById('chk-no-gray-print').addEventListener('change', e => applyNoGrayBg(e.target.checked, true));
        document.getElementById('rng-opacity').addEventListener('input', e => {
            state.opacity.etno = parseInt(e.target.value, 10);
            document.getElementById('val-opacity').textContent = `${state.opacity.etno}%`;
            if (state.theme !== 'print-bw') {
                const rawOp = state.opacity.etno / 100;
                etnoPaneEl.style.opacity = String(state.quiz.active ? Math.max(0.35, rawOp) : rawOp);
                wojFillPaneEl.style.opacity = String(rawOp);
            }
            syncViewPresetSelector();
            scheduleSavePrefs();
        });
        document.getElementById('rng-saturation').addEventListener('input', e => {
            state.saturation.etno = parseInt(e.target.value, 10);
            document.getElementById('val-saturation').textContent = `${state.saturation.etno}%`;
            applyRegionColors();
            renderLegends();
            refreshActiveCardSwatch();
            syncViewPresetSelector();
            scheduleSavePrefs();
        });
        document.getElementById('btn-reset-colors').addEventListener('click', () => {
            state.opacity.etno = 82; state.saturation.etno = 100;
            document.getElementById('rng-opacity').value = '82'; document.getElementById('val-opacity').textContent = '82%';
            document.getElementById('rng-saturation').value = '100'; document.getElementById('val-saturation').textContent = '100%';
            applyRegionColors();
            renderLegends();
            refreshActiveCardSwatch();
            syncViewPresetSelector();
            scheduleSavePrefs();
        });

        // Czcionki
        for (const k of ['global', 'city', 'woj', 'etno']) {
            document.getElementById(`rng-font-${k}`).addEventListener('input', e => {
                state.fonts[k] = parseInt(e.target.value, 10);
                document.getElementById(`val-font-${k}`).textContent = `${state.fonts[k]}%`;
                if (k === 'global') renderCurvedRiverLabels();
                syncViewPresetSelector();
                scheduleLabelsUpdate();
                scheduleSavePrefs();
            });
        }
        document.getElementById('chk-auto-scale-labels').addEventListener('change', e => {
            state.autoScaleLabels = e.target.checked;
            renderCurvedRiverLabels();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('btn-reset-fonts').addEventListener('click', () => {
            state.fonts = { global: 100, city: 100, woj: 100, etno: 100 };
            syncFontSliders();
            syncViewPresetSelector();
            renderCurvedRiverLabels();
            scheduleLabelsUpdate();
            scheduleSavePrefs();
        });

        // Kolizje i edycja etykiet
        document.querySelectorAll('[data-set-priority]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setPriority === state.labelPriority) return;
                state.labelPriority = btn.dataset.setPriority;
                syncSegmentedButtons();
                syncViewPresetSelector();
                scheduleLabelsUpdate();
                scheduleSavePrefs();
            });
        });
        document.getElementById('chk-wrap-labels').addEventListener('change', e => { state.wrapLabels = e.target.checked; scheduleLabelsUpdate(); scheduleSavePrefs(); });
        document.getElementById('chk-autofit-labels').addEventListener('change', e => { state.autoFitLabels = e.target.checked; scheduleLabelsUpdate(); scheduleSavePrefs(); });
        document.getElementById('chk-leader-lines').addEventListener('change', e => { state.leaderLines = e.target.checked; scheduleLabelsUpdate(); scheduleSavePrefs(); });
        document.getElementById('chk-label-edit').addEventListener('change', e => {
            state.labelEditMode = e.target.checked;
            document.body.classList.toggle('label-edit-active', state.labelEditMode);
            if (!state.labelEditMode) closeLabelInspector();
            else {
                map.closePopup();
                closeSidebarOnMobile();
                showToast('Przeciągaj etykiety lub kliknij, aby obrócić/zmienić rozmiar.');
            }
        });
        document.getElementById('btn-undo').addEventListener('click', performUndo);
        document.getElementById('btn-reset-label-edits').addEventListener('click', () => {
            if (Object.keys(state.labelOffsets).length || Object.keys(state.labelStyles).length || state.forcedLabels.length) pushUndoSnapshot();
            state.labelOffsets = {}; state.labelStyles = {}; state.forcedLabels = [];
            closeLabelInspector();
            updateLabels();
            scheduleSavePrefs();
            showToast('Zresetowano wszystkie przesunięcia i obroty etykiet.');
        });
        document.getElementById('btn-clear-forced').addEventListener('click', () => {
            if (state.forcedLabels.length) pushUndoSnapshot();
            state.forcedLabels = [];
            updateLabels();
            scheduleSavePrefs();
        });

        // Inspektor etykiety
        document.getElementById('insp-close-btn').addEventListener('click', closeLabelInspector);
        const armInspUndo = () => { state.inspUndoArmed = true; };
        ['insp-rot', 'insp-scale'].forEach(id => {
            const el = document.getElementById(id);
            el.addEventListener('pointerdown', armInspUndo);
            el.addEventListener('focus', armInspUndo);
            el.addEventListener('change', armInspUndo);
        });
        const applyInspChange = () => {
            if (!state.inspectedLabelKey) return;
            if (state.inspUndoArmed) {
                pushUndoSnapshot();
                state.inspUndoArmed = false;
            }
            const rot = parseInt(document.getElementById('insp-rot').value, 10);
            const sc = parseInt(document.getElementById('insp-scale').value, 10);
            const bg = document.getElementById('insp-bg').checked;
            document.getElementById('insp-rot-val').textContent = `${rot}°`;
            document.getElementById('insp-scale-val').textContent = `${sc}%`;
            state.labelStyles[state.inspectedLabelKey] = { rot, scale: sc / 100, bg };
            if (!state.forcedLabels.includes(state.inspectedLabelKey) && !state.labelOffsets[state.inspectedLabelKey]) {
                state.forcedLabels.push(state.inspectedLabelKey);
            }
            updateLabels();
            scheduleSavePrefs();
        };
        document.getElementById('insp-rot').addEventListener('input', applyInspChange);
        document.getElementById('insp-scale').addEventListener('input', applyInspChange);
        document.getElementById('insp-bg').addEventListener('change', () => { state.inspUndoArmed = true; applyInspChange(); });
        document.getElementById('insp-reset-btn').addEventListener('click', () => {
            if (!state.inspectedLabelKey) return;
            pushUndoSnapshot();
            delete state.labelOffsets[state.inspectedLabelKey];
            delete state.labelStyles[state.inspectedLabelKey];
            state.forcedLabels = state.forcedLabels.filter(k => k !== state.inspectedLabelKey);
            closeLabelInspector();
            updateLabels();
            scheduleSavePrefs();
        });

        // Zoom i kółko
        document.getElementById('rng-zoom').addEventListener('input', e => map.setZoom(parseFloat(e.target.value), { animate: false }));
        document.getElementById('btn-zoom-in').addEventListener('click', () => map.setZoom(Math.min(10.5, map.getZoom() + 0.35)));
        document.getElementById('btn-zoom-out').addEventListener('click', () => map.setZoom(Math.max(4.8, map.getZoom() - 0.35)));
        document.getElementById('btn-reset-view').addEventListener('click', () => {
            closeSidebarOnMobile();
            map.fitBounds(POLAND_BOUNDS, { padding: isMobileViewport() ? [12, 12] : [22, 22] });
        });
        document.getElementById('rng-wheel').addEventListener('input', e => {
            state.wheelPx = parseInt(e.target.value, 10);
            map.options.wheelPxPerZoomLevel = state.wheelPx;
            document.getElementById('val-wheel').textContent = `${state.wheelPx} px`;
            scheduleSavePrefs();
        });

        // Druk i arkusz
        document.querySelectorAll('[data-set-layout]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setLayout === state.layout) return;
                closeTransientPopovers();
                state.layout = btn.dataset.setLayout;
                document.documentElement.setAttribute('data-layout', state.layout);
                syncSegmentedButtons();
                refreshLayoutAndLabels();
                scheduleSavePrefs();
            });
        });
        document.querySelectorAll('[data-set-paper]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setPaper === state.paper) return;
                closeTransientPopovers();
                state.paper = btn.dataset.setPaper;
                document.documentElement.setAttribute('data-paper', state.paper);
                updateDynamicPageRule();
                syncSegmentedButtons();
                refreshLayoutAndLabels();
                scheduleSavePrefs();
            });
        });
        document.querySelectorAll('[data-set-orientation]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setOrientation === state.orientation) return;
                closeTransientPopovers();
                state.orientation = btn.dataset.setOrientation;
                document.documentElement.setAttribute('data-orientation', state.orientation);
                updateDynamicPageRule();
                syncSegmentedButtons();
                refreshLayoutAndLabels();
                scheduleSavePrefs();
            });
        });
        document.querySelectorAll('[data-set-print-layout]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setPrintLayout === state.printLayout && state.layout === 'sheet') return;
                closeTransientPopovers();
                state.printLayout = btn.dataset.setPrintLayout;
                document.documentElement.setAttribute('data-print-layout', state.printLayout);
                if (state.layout !== 'sheet') {
                    state.layout = 'sheet';
                    document.documentElement.setAttribute('data-layout', 'sheet');
                }
                updatePrintLayoutHint();
                syncSegmentedButtons();
                refreshLayoutAndLabels();
                scheduleSavePrefs();
            });
        });
        document.getElementById('inp-sheet-title').addEventListener('input', e => {
            state.sheetTitle = e.target.value;
            document.getElementById('sheet-title-display').textContent = state.sheetTitle || 'Mapa Polski';
            if (isSheetHeaderOverlay()) scheduleLabelsUpdate();
            scheduleSavePrefs();
        });
        document.getElementById('chk-sheet-legend').addEventListener('change', e => {
            state.showSheetLegend = e.target.checked;
            document.documentElement.setAttribute('data-sheet-legend', state.showSheetLegend ? 'on' : 'off');
            document.getElementById('chk-legend-crop').disabled = !state.showSheetLegend;
            updatePrintLayoutHint();
            refreshLayoutAndLabels();
            scheduleSavePrefs();
        });
        document.getElementById('chk-legend-crop').addEventListener('change', e => {
            state.cropLegendToView = e.target.checked;
            renderLegendsAndSyncMapSize();
            scheduleSavePrefs();
        });
        document.querySelectorAll('[data-set-png-quality]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.setPngQuality === state.pngQuality) return;
                state.pngQuality = btn.dataset.setPngQuality;
                syncSegmentedButtons();
                scheduleSavePrefs();
            });
        });
        document.getElementById('btn-print').addEventListener('click', openPrintDialog);
        document.getElementById('btn-export-svg').addEventListener('click', exportSvg);
        document.getElementById('btn-export-png').addEventListener('click', exportPng);
        document.getElementById('btn-copy-png').addEventListener('click', copyMapPngToClipboard);

        // Presety JSON
        document.getElementById('inp-preset-name').addEventListener('input', e => { state.presetName = e.target.value; scheduleSavePrefs(); });
        document.getElementById('btn-export-preset').addEventListener('click', () => {
            const name = (state.presetName || '').replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'mapa_polski';
            downloadBlob(new Blob([JSON.stringify(serializePreset(), null, 2)], { type: 'application/json;charset=utf-8' }), `${name}.json`);
            showToast('Zapisano plik presetu JSON.');
        });
        document.getElementById('file-import-preset').addEventListener('change', e => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onerror = () => showToast('Nie udało się odczytać pliku presetu.');
            reader.onload = () => {
                try {
                    const parsed = JSON.parse(reader.result);
                    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                        throw new Error('Nieprawidłowa struktura presetu');
                    }
                    applyPresetObj(parsed, true);
                    scheduleSavePrefs();
                    showToast('Wczytano preset ustawień.');
                } catch (err) {
                    showToast('Nieprawidłowy plik presetu JSON.');
                }
            };
            reader.readAsText(file);
            e.target.value = '';
        });

        // Reset wszystkich ustawień (dwuetapowe potwierdzenie zamiast confirm())
        const resetBtn = document.getElementById('btn-reset-all');
        resetBtn.addEventListener('click', () => {
            if (!state.resetArmed) {
                state.resetArmed = true;
                resetBtn.textContent = 'Kliknij ponownie, aby potwierdzić reset';
                clearTimeout(state.resetArmTimer);
                state.resetArmTimer = setTimeout(() => { state.resetArmed = false; resetBtn.textContent = 'Zresetuj wszystkie ustawienia'; }, 3500);
                return;
            }
            clearTimeout(state.resetArmTimer);
            clearTimeout(saveTimer);
            try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
            window.location.reload();
        });

        // Wyszukiwarka legendy, losowy region i eksport CSV
        const legSearchInp = document.getElementById('inp-legend-search');
        const legClearBtn = document.getElementById('btn-clear-legend-search');
        legSearchInp.addEventListener('input', () => {
            if (legClearBtn) legClearBtn.classList.toggle('is-visible', Boolean(legSearchInp.value));
            renderLegends();
        });
        if (legClearBtn) {
            legClearBtn.addEventListener('click', () => {
                legSearchInp.value = '';
                legClearBtn.classList.remove('is-visible');
                renderLegends();
                legSearchInp.focus();
            });
        }
        document.getElementById('btn-random-region').addEventListener('click', () => {
            if (!state.regionItems.length) return;
            if (state.quiz.active) { showToast('Zakończ quiz, aby losować regiony.'); return; }
            const pool = state.regionItems.filter(r => r.id !== state.activeCardRegionId);
            const picked = (pool.length ? pool : state.regionItems)[Math.floor(Math.random() * (pool.length ? pool.length : state.regionItems.length))];
            closeSidebarOnMobile();
            if (state.spotlightEnabled) setSpotlightRegion(picked.id);
            openRegionCard(picked.id);
            map.fitBounds(picked.bounds, getRegionCardFitOptions(8.2));
            showToast(`Wylosowano: ${picked.name}`);
        });
        document.getElementById('btn-export-csv').addEventListener('click', exportRegionStatsCsv);

        // Ponowienie pobierania / lokalne pliki GeoJSON
        const handleLocalFile = (type, file) => {
            if (!file) return;
            const reader = new FileReader();
            reader.onerror = () => showToast('Nie udało się odczytać lokalnego pliku GeoJSON.');
            reader.onload = () => {
                const prevWoj = state.lastWojData;
                const prevPow = state.lastPowData;
                try {
                    const parsed = JSON.parse(reader.result);
                    if (!parsed || !Array.isArray(parsed.features) || !parsed.features.length) throw new Error('Brak tablicy features');
                    const isValidRing = ring =>
                        Array.isArray(ring) &&
                        ring.length >= 3 &&
                        ring.every(pt => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]));
                    const isValidPolyFeature = f => {
                        const g = f?.geometry;
                        if (!g || !Array.isArray(g.coordinates) || !g.coordinates.length) return false;
                        if (g.type === 'Polygon') return g.coordinates.every(isValidRing);
                        if (g.type === 'MultiPolygon') {
                            return g.coordinates.every(poly => Array.isArray(poly) && poly.length > 0 && poly.every(isValidRing));
                        }
                        return false;
                    };
                    const validFeatures = parsed.features.filter(isValidPolyFeature);
                    if (!validFeatures.length) throw new Error('Plik nie zawiera poprawnych poligonów (Polygon/MultiPolygon).');
                    const sanitized = { ...parsed, features: validFeatures };
                    state.geoLoadToken++;
                    const wData = type === 'woj' ? sanitized : (state.lastWojData || state.localWoj);
                    const pData = type === 'pow' ? sanitized : (state.lastPowData || state.localPow);
                    if (wData && pData) {
                        ingestGeoData(wData, pData);
                        if (type === 'woj') state.localWoj = sanitized;
                        else state.localPow = sanitized;
                        showToast(type === 'woj' ? 'Zaktualizowano lokalne województwa.' : 'Zaktualizowano lokalne powiaty.');
                    } else {
                        if (type === 'woj') state.localWoj = sanitized;
                        else state.localPow = sanitized;
                        showToast(`Wczytano plik ${type === 'woj' ? 'województw' : 'powiatów'} — dodaj jeszcze drugi plik.`);
                    }
                } catch (err) {
                    console.error(err);
                    if (prevWoj && prevPow && (state.lastWojData !== prevWoj || state.lastPowData !== prevPow)) {
                        try { ingestGeoData(prevWoj, prevPow); } catch (_) {}
                    }
                    showToast('Nieprawidłowy plik GeoJSON (wymagane poligony w tablicy features).');
                }
            };
            reader.readAsText(file);
        };
        document.getElementById('file-woj').addEventListener('change', e => { handleLocalFile('woj', e.target.files[0]); e.target.value = ''; });
        document.getElementById('file-pow').addEventListener('change', e => { handleLocalFile('pow', e.target.files[0]); e.target.value = ''; });
        document.getElementById('btn-retry-load').addEventListener('click', loadGeoData);
        document.getElementById('btn-retry-geo-side').addEventListener('click', loadGeoData);
        document.getElementById('btn-open-local').addEventListener('click', () => {
            document.getElementById('loading-overlay').classList.add('is-hidden');
            setSidebarCollapsed(false, false);
            document.querySelector('[data-tab="legenda"]').click();
            const det = document.getElementById('local-geo-details');
            if (det) det.open = true;
            refreshLayoutAndLabels();
        });

        // Ukrywanie nakładek narożnych wyłącznie wtedy, gdy fizycznie nachodzi na nie otwarty popup
        let activePopupEl = null;
        const sheetHeaderEl = document.getElementById('sheet-header');
        const cornerOverlayEls = [
            document.getElementById('north-arrow'),
            document.querySelector('.scale-bar'),
            document.getElementById('map-author-credit'),
            sheetHeaderEl
        ].filter(Boolean);
        updateCornerOverlaysForPopup = () => {
            if (!activePopupEl || !document.body.contains(activePopupEl)) {
                for (const el of cornerOverlayEls) el.classList.remove('is-obscured-by-popup');
                return;
            }
            const pr = activePopupEl.getBoundingClientRect();
            const pad = 4;
            for (const el of cornerOverlayEls) {
                if (el === sheetHeaderEl && !isSheetHeaderOverlay()) {
                    el.classList.remove('is-obscured-by-popup');
                    continue;
                }
                const cs = window.getComputedStyle(el);
                if (cs.display === 'none') {
                    el.classList.remove('is-obscured-by-popup');
                    continue;
                }
                const er = el.getBoundingClientRect();
                const overlaps = !(pr.right + pad <= er.left || er.right + pad <= pr.left || pr.bottom + pad <= er.top || er.bottom + pad <= pr.top);
                el.classList.toggle('is-obscured-by-popup', overlaps);
            }
        };

        document.getElementById('stage-scroll').addEventListener('scroll', () => {
            document.getElementById('county-assign-popover').classList.remove('is-open');
            if (state.inspectedLabelKey) closeLabelInspector();
        }, { passive: true });
        map.on('popupopen', ev => {
            activePopupEl = ev.popup ? ev.popup.getElement() : null;
            requestAnimationFrame(updateCornerOverlaysForPopup);
        });
        map.on('popupclose', ev => {
            const closedEl = ev.popup ? ev.popup.getElement() : null;
            if (!closedEl || closedEl === activePopupEl) {
                activePopupEl = null;
                updateCornerOverlaysForPopup();
            }
        });

        // Synchronizacja etykiet i nakładek podczas przesuwania/zoomu
        // (#labels-overlay jest wewnątrz labelsPane, więc przesuwa się natywnie wraz z mapPane)
        const telemetryCoordsEl = document.getElementById('telemetry-coords');
        map.on('mousemove', ev => {
            if (telemetryCoordsEl && ev.latlng) {
                const latStr = `${Math.abs(ev.latlng.lat).toFixed(2)}° ${ev.latlng.lat >= 0 ? 'N' : 'S'}`;
                const lngStr = `${Math.abs(ev.latlng.lng).toFixed(2)}° ${ev.latlng.lng >= 0 ? 'E' : 'W'}`;
                telemetryCoordsEl.textContent = `${latStr}, ${lngStr}`;
            }
            if (state.measure.active && state.measure.points.length >= 1 && ev.latlng) {
                updateMeasureGraphics(ev.latlng);
            }
        });
        map.on('click', ev => {
            if (state.measure.active && ev.latlng) {
                addMeasurePoint(ev.latlng);
                return;
            }
            if (state.pinMode.active && ev.latlng) {
                openPinPopover(null, ev.latlng, ev.containerPoint);
                return;
            }
            document.getElementById('county-assign-popover').classList.remove('is-open');
            document.getElementById('pin-popover').classList.remove('is-open');
            if (state.inspectedLabelKey) closeLabelInspector();
        });
        map.on('dblclick', ev => {
            if (state.measure.active) {
                L.DomEvent.stop(ev);
                updateMeasureGraphics(null);
            }
        });
        const resetHoveredCounty = () => {
            if (state.hoveredCounty) {
                const hc = state.hoveredCounty;
                state.hoveredCounty = null;
                hc.layer.setStyle(getCountyStyle(hc));
            }
        };
        map.on('movestart', () => {
            resetHoveredCounty();
            document.getElementById('county-assign-popover').classList.remove('is-open');
            document.getElementById('pin-popover').classList.remove('is-open');
            if (state.inspectedLabelKey) closeLabelInspector();
        });
        map.on('move', () => {
            if (activePopupEl) updateCornerOverlaysForPopup();
        });
        map.on('zoomstart', () => {
            resetHoveredCounty();
            document.getElementById('county-assign-popover').classList.remove('is-open');
            document.getElementById('pin-popover').classList.remove('is-open');
            if (state.inspectedLabelKey) closeLabelInspector();
            setDynamicOverlayOpacity('0');
            clearTimeout(state.zoomOpacityTimer);
            state.zoomOpacityTimer = setTimeout(() => setDynamicOverlayOpacity('1'), 900);
        });
        map.on('moveend zoomend viewreset', () => {
            clearTimeout(state.zoomOpacityTimer);
            setDynamicOverlayOpacity('1');
            if (state.geoReady && !state.quiz.active) {
                const c = map.getCenter();
                state.savedView = {
                    lat: Number(c.lat.toFixed(4)),
                    lng: Number(c.lng.toFixed(4)),
                    zoom: Number(map.getZoom().toFixed(2))
                };
            }
            if (getEffectiveMaxCityTier() !== state.lastCityEffectiveTier) syncVisibleCityTiers();
            syncZoomUI();
            updateScaleBar();
            renderZaboryOverlay();
            renderWw2Overlay();
            renderCurvedRiverLabels();
            if (state.cropLegendToView) renderLegendsAndSyncMapSize();
            scheduleLabelsUpdate();
            updateCornerOverlaysForPopup();
            scheduleSavePrefs();
        });

        document.addEventListener('keydown', ev => {
            const activeEl = document.activeElement;
            const isTextInput = Boolean(
                activeEl && (
                    activeEl.isContentEditable ||
                    activeEl.tagName === 'TEXTAREA' ||
                    activeEl.tagName === 'SELECT' ||
                    (activeEl.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'file'].includes((activeEl.type || '').toLowerCase()))
                )
            );
            if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'p') {
                ev.preventDefault();
                openPrintDialog();
                return;
            }
            if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'z' && !isTextInput) {
                ev.preventDefault();
                performUndo();
                return;
            }
            if (ev.key === 'Escape') {
                closeSearchDropdown();
                if (helpModal.classList.contains('is-open')) { closeHelpModal(); return; }
                const pinPop = document.getElementById('pin-popover');
                if (pinPop && pinPop.classList.contains('is-open')) { pinPop.classList.remove('is-open'); return; }
                if (state.measure.active) { stopMeasure(); return; }
                if (state.pinMode.active) { stopPinMode(); return; }
                document.getElementById('county-assign-popover').classList.remove('is-open');
                if (state.inspectedLabelKey) closeLabelInspector();
                else if (state.compare.open) closeComparePanel();
                else if (isMobileViewport() && !document.getElementById('sidebar').classList.contains('is-collapsed')) setSidebarCollapsed(true);
                else if (state.activeCardRegionId) closeRegionCard();
                return;
            }
            if (isTextInput || ev.ctrlKey || ev.metaKey || ev.altKey) return;

            const k = ev.key.toLowerCase();
            if (ev.key === '/' && !state.quiz.active) {
                ev.preventDefault();
                setSidebarCollapsed(false);
                sInput.focus();
                sInput.select();
                return;
            }
            if (ev.key === '?') {
                ev.preventDefault();
                helpModal.classList.toggle('is-open');
                return;
            }
            if (ev.key === '+' || ev.key === '=') {
                ev.preventDefault();
                map.setZoom(Math.min(10.5, map.getZoom() + 0.45));
                return;
            }
            if (ev.key === '-') {
                ev.preventDefault();
                map.setZoom(Math.max(4.8, map.getZoom() - 0.45));
                return;
            }
            if (ev.key === '0') {
                ev.preventDefault();
                map.fitBounds(POLAND_BOUNDS, { padding: isMobileViewport() ? [12, 12] : [22, 22] });
                return;
            }
            if (k === 'm') {
                ev.preventDefault();
                state.measure.active ? stopMeasure() : startMeasure();
                return;
            }
            if (k === 'p') {
                ev.preventDefault();
                state.pinMode.active ? stopPinMode() : startPinMode();
                return;
            }
            if (k === 'c') {
                ev.preventDefault();
                state.compare.open ? closeComparePanel() : openComparePanel(state.activeCardRegionId || state.spotlightRegionId || null);
                return;
            }
            if (k === 'q') {
                ev.preventDefault();
                state.quiz.active ? stopQuiz() : startQuiz();
                return;
            }
            if (state.quiz.active && state.quiz.question) {
                if (k === 'h') {
                    ev.preventDefault();
                    showQuizHint();
                    return;
                }
                if (ev.key === 'Enter' && state.quiz.question.solved) {
                    ev.preventDefault();
                    nextQuizQuestion();
                    return;
                }
                if (/^[1-4]$/.test(ev.key) && Array.isArray(state.quiz.question.options)) {
                    const opt = state.quiz.question.options[parseInt(ev.key, 10) - 1];
                    if (opt) {
                        ev.preventDefault();
                        handleQuizOptionAnswer(opt.id);
                    }
                }
            }
        });

        const syncForPrint = () => {
            if (printSvgActive) return;
            try {
                if (!preparePrintSnapshot()) syncOverlaysNow();
            } catch (err) {
                console.error(err);
                cleanupPrintSnapshot();
                syncOverlaysNow();
            }
        };
        const handleAfterPrint = () => {
            cleanupPrintSnapshot();
            refreshLayoutAndLabels();
        };
        window.addEventListener('resize', refreshLayoutAndLabels);
        window.addEventListener('beforeprint', syncForPrint);
        window.addEventListener('afterprint', handleAfterPrint);
        if (window.matchMedia) {
            const printMql = window.matchMedia('print');
            const onPrintMediaChange = e => (e.matches ? syncForPrint() : handleAfterPrint());
            if (printMql.addEventListener) printMql.addEventListener('change', onPrintMediaChange);
            else if (printMql.addListener) printMql.addListener(onPrintMediaChange);
        }
    }

    // Start aplikacji
    function init() {
        initSvgPatterns();
        populateViewPresetSelect();
        populateCityPresetSelect();
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) applyPresetObj(JSON.parse(saved), false);
        } catch (_) {}
        const hashInfo = applyStateFromUrlHash();
        if (hashInfo) {
            state.pendingHashUi = hashInfo;
        }
        // Zawsze otwieraj stronę w trybie pełnego ekranu (niezależnie od ostatniego podglądu wydruku)
        state.layout = 'fullscreen';
        applyUiMode(state.uiMode, false);
        rebuildActiveRegions();
        document.documentElement.setAttribute('data-theme', state.theme);
        document.documentElement.setAttribute('data-no-gray', state.noGrayBg ? 'on' : 'off');
        document.getElementById('chk-no-gray').checked = state.noGrayBg;
        document.getElementById('chk-no-gray-print').checked = state.noGrayBg;
        document.getElementById('chk-woj-kolory').checked = state.showWojAreas;
        syncThemeUI();
        document.documentElement.setAttribute('data-layout', state.layout);
        document.documentElement.setAttribute('data-paper', state.paper);
        document.documentElement.setAttribute('data-orientation', state.orientation);
        document.documentElement.setAttribute('data-print-layout', state.printLayout);
        document.documentElement.setAttribute('data-sheet-legend', state.showSheetLegend ? 'on' : 'off');
        document.getElementById('chk-sheet-legend').checked = state.showSheetLegend;
        document.getElementById('chk-legend-crop').disabled = !state.showSheetLegend;
        document.getElementById('north-arrow').classList.toggle('is-hidden', !state.showNorthArrow);
        document.getElementById('sheet-title-display').textContent = state.sheetTitle || 'Mapa Polski';
        updatePrintLayoutHint();
        syncSegmentedButtons();
        syncFontSliders();
        syncViewPresetSelector();
        updateCityUIHints();
        bindEvents();
        updateDynamicPageRule();
        if (isMobileViewport()) {
            setSidebarCollapsed(true, false);
            map.invalidateSize({ animate: false });
        }
        loadGeoData();
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                renderCurvedRiverLabels();
                scheduleLabelsUpdate();
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
