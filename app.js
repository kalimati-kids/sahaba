/* قصص الصحابة — router, player, install */
(function () {
    'use strict';

    var app = document.getElementById('app');
    var installBtn = document.getElementById('installBtn');
    var sheet = document.getElementById('sheet');
    var sheetClose = document.getElementById('sheetClose');

    var audio = null;
    var state = {
        playing: false,
        continuous: localStorage.getItem('sahaba.continuous') === '1',
        rate: 1
    };

    function ar(n) {
        var d = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
        return String(n).replace(/[0-9]/g, function (c) { return d[+c]; });
    }

    function fmt(s) {
        if (!isFinite(s) || s < 0) return '0:00';
        var t = Math.floor(s), m = Math.floor(t / 60), x = t % 60;
        return m + ':' + (x < 10 ? '0' : '') + x;
    }

    function esc(t) {
        return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function bySlug(slug) {
        for (var i = 0; i < STORIES.length; i++) if (STORIES[i].slug === slug) return STORIES[i];
        return null;
    }

    function nextOf(slug) {
        for (var i = 0; i < STORIES.length; i++) if (STORIES[i].slug === slug) return STORIES[i + 1] || null;
        return null;
    }

    function prevOf(slug) {
        for (var i = 0; i < STORIES.length; i++) if (STORIES[i].slug === slug) return STORIES[i - 1] || null;
        return null;
    }

    /* ---------- views ---------- */

    function homeView() {
        var cards = STORIES.map(function (s) {
            return '' +
                '<a class="card" href="#/story/' + s.slug + '">' +
                    '<img src="img/' + s.cover + '" alt="' + esc(s.coverAlt) + '" loading="lazy">' +
                    '<span class="card-body">' +
                        '<span class="card-meta"><span class="num">' + ar(s.number) + '</span>' +
                        '<span>' + ar(s.minutes) + ' دقايق</span>' +

                        '</span>' +
                        '<span class="card-title">' + esc(s.title) + '</span>' +
                        '<span class="card-hook">' + esc(s.intro[0]) + '</span>' +
                    '</span>' +
                '</a>';
        }).join('');

        app.innerHTML =
            '<h1 class="lede">قصص الصحابة</h1>' +
            '<p class="sub">خمس قصص · بصوت مصري · بمصادرها</p>' +
            '<p class="intro">حكايات من سيرة أصحاب النبي، بالمصري البسيط. كل قصة بمصدرها، وكل صورة فيها للمكان والجو، من غير أي رسم لأي شخص.</p>' +
            '<h2 class="section-label">اختار قصة</h2>' +
            '<div class="cards">' + cards + '</div>' +
            '<h2 class="section-label">إفصاح</h2>' +
            '<p class="note">الصوت في الحلقات راوي آلي، مولّد بالذكاء الاصطناعي، مش صوت إنسان. والنصوص مكتوبة بمساعدة الذكاء الاصطناعي ومراجَعة على المصادر المكتوبة تحت كل قصة. الصور كلها مولّدة وبتوضّح المكان والجو بس: مفيش أي صورة لشخص ولا رسم لوجه.</p>';
    }

    function storyView(slug) {
        var s = bySlug(slug);
        if (!s) { location.hash = '#/'; return; }
        var body = s.intro.concat(s.body).map(function (p) {
            return '<p class="body">' + esc(p) + '</p>';
        }).join('');
        var sources = s.sources.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
        var prev = prevOf(slug), next = nextOf(slug);

        app.innerHTML =
            '<a class="back" href="#/">→ كل القصص</a>' +
            '<p class="story-label">قصة ' + ar(s.number) + '</p>' +
            '<h1 class="story-title">' + esc(s.title) + '</h1>' +
            '<img class="cover" src="img/' + s.cover + '" alt="' + esc(s.coverAlt) + '">' +
            (s.audio ? playerMarkup(s) : '') +
            body +
            '<div class="key">' + esc(s.summary) + '</div>' +
            '<h2 class="section-label">المصادر</h2>' +
            '<ul class="sources">' + sources + '</ul>' +
            (s.note ? '<p class="note">' + esc(s.note) + '</p>' : '') +
            '<p class="note">الصوت راوي آلي مولّد بالذكاء الاصطناعي. والنص مكتوب بمساعدة الذكاء الاصطناعي، ومراجَع على المصادر اللي فوق.</p>' +
            '<div class="pager">' +
                (prev ? '<a href="#/story/' + prev.slug + '">القصة اللي قبلها: ' + esc(prev.title) + '</a>' : '') +
                (next ? '<a href="#/story/' + next.slug + '">القصة اللي بعدها: ' + esc(next.title) + '</a>' : '') +
            '</div>';

        if (s.audio) mountPlayer(s);
        window.scrollTo(0, 0);
    }

    function playerMarkup(s) {
        return '' +
            '<div class="player" data-slug="' + s.slug + '">' +
                '<div class="player-row controls">' +
                    '<button type="button" class="play" aria-label="شغّل">▶</button>' +
                    '<button type="button" class="skip" data-jump="-15">−١٥</button>' +
                    '<button type="button" class="skip" data-jump="15">+١٥</button>' +
                    '<span class="grow"></span>' +
                    '<button type="button" class="rate" aria-label="سرعة القراءة">١×</button>' +
                    '<button type="button" class="cont' + (state.continuous ? ' on' : '') + '" aria-label="تشغيل متواصل">متواصل</button>' +
                '</div>' +
                '<div class="player-row">' +
                    '<div class="track"><input type="range" min="0" max="0" step="0.5" value="0" aria-label="مقدار اللي اتسمع"></div>' +
                    '<span class="time">0:00 / 0:00</span>' +
                '</div>' +
                '<p class="player-note" hidden></p>' +
                '<p class="player-title">الحلقة الصوتية: ' + esc(s.title) + '</p>' +
            '</div>';
    }

    function mountPlayer(s) {
        var box = app.querySelector('.player');
        if (!box) return;
        var play = box.querySelector('.play');
        var range = box.querySelector('input[type="range"]');
        var time = box.querySelector('.time');
        var note = box.querySelector('.player-note');
        var rateBtn = box.querySelector('.rate');
        var contBtn = box.querySelector('.cont');

        if (audio) { audio.pause(); }
        audio = new Audio('audio/' + s.audio);
        audio.preload = 'metadata';
        audio.playbackRate = state.rate;

        function paint() {
            var d = audio.duration || 0;
            range.max = d || 0;
            range.value = audio.currentTime || 0;
            var pct = d ? (audio.currentTime / d) * 100 : 0;
            range.style.background = 'linear-gradient(to right, var(--teal) ' + pct + '%, var(--hair) ' + pct + '%)';
            time.textContent = fmt(audio.currentTime) + ' / ' + fmt(d);
        }

        play.addEventListener('click', function () {
            if (audio.paused) {
                var pr = audio.play();
                if (pr && pr.catch) pr.catch(function () {
                    note.hidden = false;
                    note.textContent = 'المتصفح وقف التشغيل. دوس على زرار التشغيل تاني.';
                });
            } else {
                audio.pause();
            }
        });

        audio.addEventListener('play', function () { play.textContent = '❚❚'; play.setAttribute('aria-label', 'وقّف'); });
        audio.addEventListener('pause', function () { play.textContent = '▶'; play.setAttribute('aria-label', 'شغّل'); });
        audio.addEventListener('timeupdate', paint);
        audio.addEventListener('loadedmetadata', paint);
        audio.addEventListener('durationchange', paint);
        audio.addEventListener('ended', function () {
            if (!state.continuous) return;
            var nx = nextOf(s.slug);
            if (nx && nx.audio) {
                location.hash = '#/story/' + nx.slug;
                setTimeout(function () { if (audio) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } }, 400);
            }
        });

        range.addEventListener('input', function () {
            audio.currentTime = Number(range.value);
            paint();
        });

        Array.prototype.forEach.call(box.querySelectorAll('.skip'), function (b) {
            b.addEventListener('click', function () {
                var d = audio.duration || 0;
                audio.currentTime = Math.max(0, Math.min(d - 1, audio.currentTime + Number(b.getAttribute('data-jump'))));
                paint();
            });
        });

        rateBtn.addEventListener('click', function () {
            state.rate = state.rate === 1 ? 1.25 : state.rate === 1.25 ? 0.85 : 1;
            audio.playbackRate = state.rate;
            rateBtn.textContent = state.rate === 1 ? '١×' : state.rate === 1.25 ? '١٫٢٥×' : '٠٫٨٥×';
        });

        contBtn.addEventListener('click', function () {
            state.continuous = !state.continuous;
            localStorage.setItem('sahaba.continuous', state.continuous ? '1' : '0');
            contBtn.classList.toggle('on', state.continuous);
        });

        paint();
    }

    /* ---------- router ---------- */

    function route() {
        var hash = location.hash || '#/';
        var m = hash.match(/^#\/story\/([a-z-]+)$/);
        if (m) { storyView(m[1]); return; }
        if (audio) { audio.pause(); }
        homeView();
    }

    window.addEventListener('hashchange', route);
    route();

    /* ---------- install ---------- */

    var deferred = null;
    window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferred = e;
        installBtn.hidden = false;
    });

    installBtn.addEventListener('click', function () {
        if (deferred) {
            deferred.prompt();
            deferred = null;
            installBtn.hidden = true;
        } else {
            sheet.hidden = false;
        }
    });

    sheetClose.addEventListener('click', function () { sheet.hidden = true; });
    sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.hidden = true; });

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('sw.js').catch(function () {});
        });
    }
})();
