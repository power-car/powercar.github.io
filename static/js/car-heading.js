/* Real precomputed power-cell training states; no geometry tweening. */
(function () {
    'use strict';
    var data = window.PowerCARHeading;
    var poster = document.querySelector('.publication-wordmark');
    if (!data || !poster || !data.frames.length) return;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'publication-wordmark publication-wordmark-animated publication-wordmark-full');
    svg.setAttribute('viewBox', data.viewBox.join(' '));
    svg.setAttribute('width', data.viewBox[2]);
    svg.setAttribute('height', data.viewBox[3]);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'PowerCAR: optimized power-diagram reconstruction and convex decomposition');
    svg.setAttribute('focusable', 'false');
    var title = document.createElementNS(ns, 'title');
    title.textContent = 'PowerCAR: power-diagram optimization followed by convex decomposition';
    svg.appendChild(title);
    var group = document.createElementNS(ns, 'g');
    svg.appendChild(group);
    if (poster.parentElement.tagName === 'PICTURE') poster.parentElement.replaceWith(svg);
    else poster.replaceWith(svg);
    var media = window.matchMedia('(prefers-reduced-motion: reduce)');
    var total = data.optimization_ms + data.reveal_ms;
    var elapsed = 0, lastTimestamp = null;
    var request = null, visible = true, lastIndex = -1, lastPaint = -1;
    var parts = [];
    function draw(index, reveal) {
        if (index !== lastIndex) {
            group.replaceChildren();
            parts = data.frames[index].map(function (part) {
                var polygon = document.createElementNS(ns, 'polygon');
                polygon.setAttribute('points', part.points);
                polygon.setAttribute('data-glyph', part.glyph);
                polygon.setAttribute('data-site', part.site);
                polygon.setAttribute('stroke', '#fff');
                polygon.setAttribute('stroke-width', '.0008');
                polygon.setAttribute('stroke-linejoin', 'round');
                group.appendChild(polygon);
                return polygon;
            });
            lastIndex = index;
            lastPaint = -1;
        }
        var paint = Math.round(reveal * 100);
        if (paint !== lastPaint) {
            parts.forEach(function (polygon, i) {
                polygon.setAttribute('fill', data.frames[index][i].fill);
                polygon.setAttribute('stroke-opacity', .35 + .65 * reveal);
            });
            lastPaint = paint;
        }
        svg.dataset.iteration = data.iterations[index];
    }
    function tick(now) {
        request = null;
        if (media.matches || document.hidden || !visible) {
            lastTimestamp = null;
            return;
        }
        if (lastTimestamp !== null) elapsed += Math.max(0, now - lastTimestamp);
        lastTimestamp = now;
        var time = Math.min(elapsed, total);
        if (time < data.optimization_ms) {
            var index = Math.min(data.frames.length - 1, Math.floor(time / data.optimization_ms * data.frames.length));
            draw(index, 0);
            svg.dataset.stage = 'optimization';
        } else {
            var fraction = Math.min(1, (time - data.optimization_ms) / data.reveal_ms);
            var smooth = fraction * fraction * (3 - 2 * fraction);
            draw(data.frames.length - 1, smooth);
            svg.dataset.stage = fraction < 1 ? 'decomposition' : 'complete';
        }
        if (svg.dataset.stage !== 'complete') request = requestAnimationFrame(tick);
    }
    function resume() {
        if (request !== null) cancelAnimationFrame(request);
        request = null;
        lastTimestamp = null;
        if (media.matches) {
            draw(data.frames.length - 1, 1);
            svg.dataset.stage = 'complete';
        } else if (visible && !document.hidden) {
            request = requestAnimationFrame(tick);
        }
    }
    draw(0, 0);
    svg.dataset.stage = 'optimization';
    if (media.addEventListener) media.addEventListener('change', resume);
    else media.addListener(resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pagehide', function () {
        if (request !== null) cancelAnimationFrame(request);
        request = null;
        lastTimestamp = null;
    });
    window.addEventListener('pageshow', function (event) {
        if (event.persisted) {
            elapsed = 0;
            draw(0, 0);
            svg.dataset.stage = 'optimization';
        }
        resume();
    });
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            visible = entries[0].isIntersecting;
            resume();
        }).observe(svg);
    }
    resume();
})();
