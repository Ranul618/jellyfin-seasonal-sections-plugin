/* Jellyfin Seasonal Section: web client part.
   Adds a row (or two) of seasonal movies and shows to the home page.
   Settings come from the plugin (admin only); this script never changes them. */
(function () {
    'use strict';
    if (window.__seasonalLoaded) return;
    window.__seasonalLoaded = true;

    const REFRESH_MS = 10 * 60 * 1000;   // re-check a visible home page this often
    const CACHE_MS = 15 * 60 * 1000;     // remember search results this long
    const PREVIEW_KEY = 'seasonalPreview';
    const LAYOUTS = ['both', 'movies', 'shows', 'separate'];

    const config = Object.assign({ Enabled: true, Position: 'middle', MaxItems: 20, Seasons: [] }, window.__seasonalConfig);
    let configLoadedAt = Date.now();
    const states = new WeakMap();        // home container -> { loadedAt, token }
    let timer = null;

    /* ---------- seasons ---------- */
    function isActive(season, now) {
        const today = (now.getMonth() + 1) * 100 + now.getDate();
        const start = Number(season.StartMonth) * 100 + Number(season.StartDay);
        const end = Number(season.EndMonth) * 100 + Number(season.EndDay);
        if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
        // A range such as Dec 27 - Jan 3 wraps around the new year.
        return start <= end ? (today >= start && today <= end) : (today >= start || today <= end);
    }

    function previewId() {
        try { return localStorage.getItem(PREVIEW_KEY); } catch (e) { return null; }
    }

    function activeSeasons(now) {
        const seasons = Array.isArray(config.Seasons) ? config.Seasons : [];
        const forced = previewId();
        if (forced) {
            const season = seasons.find(s => s.Id === forced);
            if (season) return [season];
        }
        if (!config.Enabled) return [];
        return seasons.filter(s => s.Enabled && isActive(s, now));
    }

    function layoutOf(season) {
        return LAYOUTS.includes(season.Layout) ? season.Layout : 'both';
    }

    function keywordsOf(season) {
        const seen = new Set();
        String(season.Keywords || '').split(',').forEach(word => {
            const w = normalise(word.trim());
            if (w) seen.add(w);
        });
        return Array.from(seen).slice(0, 12);
    }

    function titleFor(season, kind) {
        const name = String(season.Name || '').trim() || 'Seasonal';
        const raw = kind === 'movies' ? season.TitleMovies : kind === 'shows' ? season.TitleShows : season.TitleBoth;
        let title = String(raw || '').trim();
        if (!title) title = kind === 'movies' ? name + ' Movies' : kind === 'shows' ? name + ' Shows' : name;
        title = title.replace(/\{season\}/gi, name);
        return previewId() === season.Id ? title + ' (preview)' : title;
    }

    function maxItems() {
        const n = Math.round(Number(config.MaxItems));
        return Number.isFinite(n) ? Math.min(100, Math.max(1, n)) : 20;
    }

    /* ---------- finding items ---------- */
    function normalise(text) {
        return String(text).toLowerCase().replace(/[\u2018\u2019]/g, "'");
    }

    function wordPattern(word) {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp('(?:^|[^\\p{L}\\p{N}])' + escaped, 'u');
    }

    async function queryItems(types, extra) {
        const api = window.ApiClient;
        const params = Object.assign({
            userId: api.getCurrentUserId(),
            recursive: true,
            includeItemTypes: types,
            fields: 'PrimaryImageAspectRatio,CommunityRating,ProductionYear',
            enableImageTypes: 'Primary',
            imageTypeLimit: 1,
            enableTotalRecordCount: false,
            limit: 60
        }, extra);
        try {
            const result = await api.getJSON(api.getUrl('Items', params));
            return (result && result.Items) || [];
        } catch (e) {
            console.warn('[Seasonal] search failed', e);
            return [];
        }
    }

    // Tag and genre matches count for more than a title match, so real Christmas films come first.
    async function findItems(season, types) {
        const words = keywordsOf(season);
        if (!words.length) return [];
        const found = new Map();
        const add = (items, points, accept) => {
            for (const item of items) {
                if (accept && !accept(item)) continue;
                const entry = found.get(item.Id);
                if (entry) entry.score += points; else found.set(item.Id, { item, score: points });
            }
        };
        const jobs = [
            queryItems(types, { tags: words.join('|') }).then(items => add(items, 3)),
            queryItems(types, { genres: words.join('|'), sortBy: 'CommunityRating', sortOrder: 'Descending' })
                .then(items => add(items, 1))
        ];
        words.slice(0, 8).forEach(word => {
            const pattern = wordPattern(word);
            jobs.push(queryItems(types, { searchTerm: word })
                .then(items => add(items, 2, item => pattern.test(normalise(item.Name || '')))));
        });
        await Promise.all(jobs);
        return Array.from(found.values())
            .sort((a, b) => b.score - a.score
                || (b.item.CommunityRating || 0) - (a.item.CommunityRating || 0)
                || String(a.item.Name).localeCompare(String(b.item.Name)))
            .slice(0, 100)
            .map(entry => ({
                Id: entry.item.Id,
                ServerId: entry.item.ServerId,
                Name: entry.item.Name,
                Type: entry.item.Type,
                Year: entry.item.ProductionYear || null,
                Tag: (entry.item.ImageTags && entry.item.ImageTags.Primary) || null
            }));
    }

    function cacheKey(season, layout) {
        const api = window.ApiClient;
        return ['seasonal:v1', api.getCurrentUserId(), season.Id, layout, keywordsOf(season).join(',')].join('|');
    }

    async function itemsFor(season) {
        const layout = layoutOf(season);
        const key = cacheKey(season, layout);
        try {
            const saved = JSON.parse(sessionStorage.getItem(key));
            if (saved && Date.now() - saved.time < CACHE_MS) return saved.items;
        } catch (e) { /* no cache */ }
        const types = layout === 'movies' ? 'Movie' : layout === 'shows' ? 'Series' : 'Movie,Series';
        const items = await findItems(season, types);
        try { sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), items })); } catch (e) { /* full or private */ }
        return items;
    }

    function rowsFor(season, items) {
        const limit = maxItems();
        const movies = items.filter(i => i.Type === 'Movie');
        const shows = items.filter(i => i.Type === 'Series');
        switch (layoutOf(season)) {
            case 'movies': return [{ title: titleFor(season, 'movies'), items: movies.slice(0, limit) }];
            case 'shows': return [{ title: titleFor(season, 'shows'), items: shows.slice(0, limit) }];
            case 'separate': return [
                { title: titleFor(season, 'movies'), items: movies.slice(0, limit) },
                { title: titleFor(season, 'shows'), items: shows.slice(0, limit) }
            ];
            default: return [{ title: titleFor(season, 'both'), items: items.slice(0, limit) }];
        }
    }

    /* ---------- drawing ---------- */
    function esc(text) {
        return String(text == null ? '' : text).replace(/[&<>"']/g, c => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function cardHtml(item, index) {
        const api = window.ApiClient;
        const serverId = item.ServerId || api.serverId();
        const href = '#/details?id=' + item.Id + '&serverId=' + serverId;
        const isFolder = item.Type === 'Series';
        const data = 'data-id="' + esc(item.Id) + '" data-serverid="' + esc(serverId) + '" data-type="' + esc(item.Type)
            + '" data-isfolder="' + isFolder + '"';
        let image = '';
        let imageClass = 'cardImageContainer coveredImage cardContent itemAction';
        let fallback = '';
        if (item.Tag) {
            const url = api.getUrl('Items/' + item.Id + '/Images/Primary', { maxHeight: 450, quality: 90, tag: item.Tag });
            image = ' style="background-image:url(&quot;' + esc(url) + '&quot;)"';
        } else {
            imageClass += ' defaultCardBackground defaultCardBackground1';
            fallback = '<div class="cardText cardDefaultText">' + esc(item.Name) + '</div>';
        }
        const prefix = esc(String(item.Name || '').substring(0, 3).toUpperCase());
        return '<div class="card overflowPortraitCard card-hoverable card-withuserdata" data-index="' + index + '" '
            + data + ' data-prefix="' + prefix + '" data-context="home">'
            + '<div class="cardBox cardBox-bottompadded"><div class="cardScalable">'
            + '<div class="cardPadder cardPadder-overflowPortrait"></div>'
            + '<a href="' + esc(href) + '" data-action="link" class="' + imageClass + '"' + image
            + ' aria-label="' + esc(item.Name) + '" role="img">' + fallback + '</a>'
            + '<div class="cardOverlayContainer itemAction" data-action="link">'
            + '<button is="paper-icon-button-light" class="cardOverlayButton cardOverlayButton-hover itemAction paper-icon-button-light cardOverlayFab-primary" data-action="resume" title="Play">'
            + '<span class="material-icons cardOverlayButtonIcon cardOverlayButtonIcon-hover play_arrow" aria-hidden="true"></span></button>'
            + '<div class="cardOverlayButton-br flex">'
            + '<button is="paper-icon-button-light" class="cardOverlayButton cardOverlayButton-hover itemAction paper-icon-button-light" data-action="menu" title="More">'
            + '<span class="material-icons cardOverlayButtonIcon cardOverlayButtonIcon-hover more_vert" aria-hidden="true"></span></button>'
            + '</div></div></div>'
            + '<div class="cardFooter cardFooter-transparent">'
            + '<div class="cardText cardTextCentered cardText-first"><bdi><a href="' + esc(href) + '" ' + data
            + ' class="itemAction textActionButton" title="' + esc(item.Name) + '" data-action="link">' + esc(item.Name) + '</a></bdi></div>'
            + (item.Year ? '<div class="cardText cardTextCentered cardText-secondary"><bdi>' + esc(item.Year) + '</bdi></div>' : '')
            + '</div></div></div>';
    }

    function rowHtml(row) {
        return '<div class="verticalSection seasonalRow">'
            + '<div class="sectionTitleContainer sectionTitleContainer-cards padded-left">'
            + '<h2 class="sectionTitle sectionTitle-cards">' + esc(row.title) + '</h2></div>'
            + '<div is="emby-scroller" class="padded-top-focusscale padded-bottom-focusscale" data-centerfocus="true">'
            + '<div is="emby-itemscontainer" class="itemsContainer scrollSlider focuscontainer-x">'
            + row.items.map(cardHtml).join('')
            + '</div></div></div>';
    }

    function place(container, wrap) {
        const sections = Array.from(container.children).filter(c => c.classList.contains('verticalSection'));
        if (config.Position === 'top' || !sections.length) {
            container.insertBefore(wrap, container.firstChild);
        } else if (config.Position === 'bottom') {
            container.appendChild(wrap);
        } else {
            // Default layout: libraries, then continue watching ... next up is the sixth slot.
            const anchor = container.querySelector(':scope > .section5') || sections[Math.min(5, sections.length - 1)];
            anchor.after(wrap);
        }
    }

    /* ---------- keeping the home page up to date ---------- */
    async function refreshConfig() {
        if (Date.now() - configLoadedAt < REFRESH_MS) return;
        configLoadedAt = Date.now();
        try {
            const api = window.ApiClient;
            const response = await fetch(api.getUrl('Seasonal/config.json'), { cache: 'no-store' });
            if (response.ok) Object.assign(config, await response.json());
        } catch (e) { /* keep the settings we have */ }
    }

    async function update(container) {
        const api = window.ApiClient;
        if (!api || !api.getCurrentUserId() || !container.isConnected || !container.getClientRects().length) return;
        const state = states.get(container) || { loadedAt: 0, busy: false, empty: false };
        states.set(container, state);
        if (state.busy) return;
        const fresh = Date.now() - state.loadedAt < REFRESH_MS;
        if (fresh && (state.empty || container.querySelector(':scope > .seasonalWrap'))) return;

        state.busy = true;
        try {
            await refreshConfig();
            const results = [];
            for (const season of activeSeasons(new Date())) {
                try { results.push({ season, items: await itemsFor(season) }); } catch (e) { console.warn('[Seasonal]', e); }
            }
            if (!container.isConnected) return;

            const rows = results.flatMap(r => rowsFor(r.season, r.items)).filter(row => row.items.length);
            let wrap = container.querySelector(':scope > .seasonalWrap');
            state.empty = !rows.length;
            state.loadedAt = Date.now();
            if (!rows.length) {
                if (wrap) wrap.remove();
                return;
            }
            if (!wrap) {
                wrap = document.createElement('div');
                wrap.className = 'seasonalWrap';
                place(container, wrap);
            }
            wrap.innerHTML = rows.map(rowHtml).join('');
        } finally {
            state.busy = false;
        }
    }

    function check() {
        timer = null;
        document.querySelectorAll('.homeSectionsContainer').forEach(c => { update(c).catch(e => console.warn('[Seasonal]', e)); });
    }

    function schedule() {
        if (timer === null) timer = setTimeout(check, 250);
    }

    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('hashchange', schedule);
    document.addEventListener('visibilitychange', schedule);
    schedule();
})();
