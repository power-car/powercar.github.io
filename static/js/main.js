(function () {
    "use strict";

    var PALETTE = [
        [138, 106, 214],
        [106, 166, 232],
        [226, 90, 150],
        [240, 177, 92],
        [103, 194, 154],
        [224, 112, 112]
    ];

    var INITIAL = [
        { x: 0.28, y: 0.34, r: 0.20 },
        { x: 0.55, y: 0.30, r: 0.16 },
        { x: 0.74, y: 0.46, r: 0.15 },
        { x: 0.36, y: 0.64, r: 0.18 },
        { x: 0.62, y: 0.68, r: 0.17 }
    ];

    function cloneSites(list) {
        return list.map(function (s) {
            return { x: s.x, y: s.y, r: s.r };
        });
    }

    function setupAnchors() {
        document.querySelectorAll("section[id] h2.title.is-3").forEach(function (heading) {
            var section = heading.closest("section[id]");
            if (!section || heading.querySelector(".heading-anchor")) return;
            var link = document.createElement("a");
            link.className = "heading-anchor";
            link.href = "#" + section.id;
            link.setAttribute("aria-label", "Permalink to " + heading.textContent.trim());
            link.textContent = "#";
            heading.insertBefore(link, heading.firstChild);
        });
    }

    function setupToc() {
        var sections = Array.prototype.slice.call(document.querySelectorAll("section[id]"));
        var tocLinks = document.querySelectorAll(".side-toc a[data-section]");
        var toc = document.querySelector("[data-toc]");
        if (!sections.length) return;

        var visibility = {};

        function setActive(id) {
            tocLinks.forEach(function (link) {
                link.classList.toggle("is-active", link.dataset.section === id);
            });
        }

        if ("IntersectionObserver" in window) {
            var observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    visibility[entry.target.id] = entry.intersectionRatio;
                });
                var bestId = null;
                var best = 0;
                Object.keys(visibility).forEach(function (id) {
                    if (visibility[id] > best) {
                        best = visibility[id];
                        bestId = id;
                    }
                });
                if (bestId && best > 0) setActive(bestId);
            }, {
                rootMargin: "-20% 0px -20% 0px",
                threshold: [0, 0.1, 0.25, 0.5, 0.75, 1]
            });
            sections.forEach(function (section) { observer.observe(section); });
        }

        if (toc) {
            var onScroll = function () {
                var hero = document.querySelector(".hero");
                var threshold = ((hero && hero.offsetHeight) || 400) * 0.6;
                toc.classList.toggle("is-visible", window.pageYOffset > threshold);
            };
            window.addEventListener("scroll", onScroll, { passive: true });
            onScroll();
        }
    }

    function setupBackToTop() {
        var button = document.querySelector("[data-back-to-top]");
        if (!button) return;
        var onScroll = function () {
            var hero = document.querySelector(".hero");
            var threshold = (hero && hero.offsetHeight) || 400;
            button.classList.toggle("is-visible", window.pageYOffset > threshold);
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        button.addEventListener("click", function () {
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
        onScroll();
    }

    function setupBibtex() {
        var button = document.querySelector(".bibtex-copy-btn");
        if (!button) return;
        var resetTimer = null;
        button.addEventListener("click", function () {
            var target = document.getElementById(button.dataset.target);
            if (!target) return;
            var text = target.innerText;
            var finish = function (ok) {
                button.classList.remove("is-success", "is-error");
                button.classList.add(ok ? "is-success" : "is-error");
                var label = button.querySelector(".bibtex-copy-text");
                if (label) label.textContent = ok ? "Copied" : "Copy failed";
                if (resetTimer) clearTimeout(resetTimer);
                resetTimer = setTimeout(function () {
                    button.classList.remove("is-success", "is-error");
                    if (label) label.textContent = "Copy";
                }, 1800);
            };
            var fallbackCopy = function () {
                try {
                    var area = document.createElement("textarea");
                    area.value = text;
                    area.setAttribute("readonly", "");
                    area.style.position = "fixed";
                    area.style.opacity = "0";
                    document.body.appendChild(area);
                    area.select();
                    var ok = document.execCommand("copy");
                    document.body.removeChild(area);
                    return ok;
                } catch (error) {
                    return false;
                }
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(function () { finish(true); }, function () { finish(fallbackCopy()); });
            } else {
                finish(fallbackCopy());
            }
        });
    }

    function setupComparison() {
        var rows = Array.prototype.slice.call(document.querySelectorAll("#comparisonRows .comparison-row"));
        var prev = document.getElementById("comparisonPrev");
        var next = document.getElementById("comparisonNext");
        var status = document.getElementById("comparisonStatus");
        if (!rows.length || !prev || !next || !status) return;

        var index = 0;

        function show(nextIndex) {
            index = (nextIndex + rows.length) % rows.length;
            rows.forEach(function (row, i) {
                row.classList.toggle("is-active", i === index);
            });
            var name = rows[index].dataset.scene || "Scene";
            status.textContent = name + " · " + (index + 1) + " / " + rows.length;
        }

        prev.addEventListener("click", function () { show(index - 1); });
        next.addEventListener("click", function () { show(index + 1); });
        show(0);
    }

    function setupDiagram() {
        var canvases = Array.prototype.slice.call(document.querySelectorAll(".diagram-canvas"));
        var reset = document.getElementById("diagram-reset");
        if (!canvases.length) return;

        var sites = cloneSites(INITIAL);
        var drag = null;

        function owner(kind, x, y) {
            var best = -1;
            var bestScore = Infinity;
            for (var i = 0; i < sites.length; i++) {
                var s = sites[i];
                var dx = x - s.x;
                var dy = y - s.y;
                var d2 = dx * dx + dy * dy;
                if (kind === "bounded" && d2 > s.r * s.r) continue;
                var score = kind === "voronoi" ? Math.sqrt(d2) : d2 - s.r * s.r;
                if (score < bestScore) {
                    bestScore = score;
                    best = i;
                }
            }
            return best;
        }

        function draw(canvas) {
            var kind = canvas.dataset.kind;
            var css = canvas.clientWidth;
            if (!css) return;
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            var size = Math.round(css * dpr);
            if (canvas.width !== size) {
                canvas.width = size;
                canvas.height = size;
            }
            var ctx = canvas.getContext("2d", { alpha: false });
            var image = ctx.createImageData(size, size);
            var data = image.data;
            var owners = new Uint8Array(size * size);

            for (var y = 0; y < size; y++) {
                var ny = (y + 0.5) / size;
                for (var x = 0; x < size; x++) {
                    var nx = (x + 0.5) / size;
                    var id = owner(kind, nx, ny);
                    var pixel = y * size + x;
                    owners[pixel] = id + 1;
                    var offset = pixel * 4;
                    if (id < 0) {
                        data[offset] = 247;
                        data[offset + 1] = 247;
                        data[offset + 2] = 248;
                    } else {
                        var color = PALETTE[id % PALETTE.length];
                        data[offset] = color[0];
                        data[offset + 1] = color[1];
                        data[offset + 2] = color[2];
                    }
                    data[offset + 3] = 255;
                }
            }

            for (var py = 1; py < size - 1; py++) {
                for (var px = 1; px < size - 1; px++) {
                    var here = owners[py * size + px];
                    if (!here) continue;
                    if (here !== owners[py * size + px + 1] || here !== owners[(py + 1) * size + px]) {
                        var edge = (py * size + px) * 4;
                        data[edge] = 60;
                        data[edge + 1] = 60;
                        data[edge + 2] = 60;
                    }
                }
            }

            ctx.putImageData(image, 0, 0);

            sites.forEach(function (site) {
                var cx = site.x * size;
                var cy = site.y * size;
                var radius = site.r * size;
                ctx.beginPath();
                ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                ctx.strokeStyle = kind === "voronoi" ? "rgba(220, 50, 50, 0.45)" : "rgb(220, 50, 50)";
                ctx.lineWidth = Math.max(1.5, size / 180);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(cx, cy, Math.max(4, size / 55), 0, Math.PI * 2);
                ctx.fillStyle = "rgb(220, 50, 50)";
                ctx.fill();
            });
        }

        function redraw() {
            canvases.forEach(draw);
        }

        function pointerToNorm(canvas, event) {
            var rect = canvas.getBoundingClientRect();
            return {
                x: (event.clientX - rect.left) / rect.width,
                y: (event.clientY - rect.top) / rect.height
            };
        }

        function hit(point) {
            var siteHit = null;
            var edgeHit = null;
            sites.forEach(function (site, index) {
                var dist = Math.hypot(point.x - site.x, point.y - site.y);
                if (dist < 0.045 && (!siteHit || dist < siteHit.dist)) {
                    siteHit = { index: index, dist: dist };
                }
                var edge = Math.abs(dist - site.r);
                if (edge < 0.03 && dist > 0.05 && (!edgeHit || edge < edgeHit.edge)) {
                    edgeHit = { index: index, edge: edge };
                }
            });
            if (siteHit) return { mode: "site", index: siteHit.index };
            if (edgeHit) return { mode: "radius", index: edgeHit.index };
            return null;
        }

        function clampSite(index, x, y) {
            x = Math.max(0.08, Math.min(0.92, x));
            y = Math.max(0.08, Math.min(0.92, y));
            for (var pass = 0; pass < 3; pass++) {
                for (var j = 0; j < sites.length; j++) {
                    if (j === index) continue;
                    var dx = x - sites[j].x;
                    var dy = y - sites[j].y;
                    var dist = Math.hypot(dx, dy);
                    if (dist < 0.1) {
                        if (dist < 1e-4) {
                            x = sites[j].x + 0.1;
                        } else {
                            x = sites[j].x + (dx / dist) * 0.1;
                            y = sites[j].y + (dy / dist) * 0.1;
                        }
                    }
                }
            }
            return {
                x: Math.max(0.08, Math.min(0.92, x)),
                y: Math.max(0.08, Math.min(0.92, y))
            };
        }

        canvases.forEach(function (canvas) {
            canvas.addEventListener("pointerdown", function (event) {
                var point = pointerToNorm(canvas, event);
                var target = hit(point);
                if (!target) return;
                drag = target;
                canvas.setPointerCapture(event.pointerId);
                event.preventDefault();
            });
            canvas.addEventListener("pointermove", function (event) {
                if (!drag) {
                    canvas.style.cursor = hit(pointerToNorm(canvas, event)) ? "grab" : "default";
                    return;
                }
                var point = pointerToNorm(canvas, event);
                var site = sites[drag.index];
                if (drag.mode === "site") {
                    var next = clampSite(drag.index, point.x, point.y);
                    site.x = next.x;
                    site.y = next.y;
                } else {
                    site.r = Math.max(0.06, Math.min(0.42, Math.hypot(point.x - site.x, point.y - site.y)));
                }
                redraw();
            });
            function endDrag(event) {
                if (!drag) return;
                drag = null;
                if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
                    canvas.releasePointerCapture(event.pointerId);
                }
            }
            canvas.addEventListener("pointerup", endDrag);
            canvas.addEventListener("pointercancel", endDrag);
        });

        if (reset) {
            reset.addEventListener("click", function () {
                sites = cloneSites(INITIAL);
                redraw();
            });
        }

        window.addEventListener("resize", redraw);
        redraw();
    }

    function setupTeaserAnimation(imageId, toggleId) {
        var img = document.getElementById(imageId);
        var toggle = document.getElementById(toggleId);
        if (!img) return;
        var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        var playing = !motion.matches;
        function update() {
            var figure = img.closest('.car-acd-figure');
            if (figure) {
                figure.classList.remove('is-playing');
                img.onload = function () {
                    if (playing) {
                        // Start the HTML label clock with the GIF playback.
                        void figure.offsetWidth;
                        figure.classList.add('is-playing');
                    }
                };
            }
            img.src = playing ? img.dataset.animation : img.dataset.poster;
            var label = playing ? "Pause animation" : "Play animation";
            if (toggle) {
            toggle.setAttribute("aria-label", label);
            toggle.title = label;
            toggle.querySelector("i").className = playing ? "fas fa-pause" : "fas fa-play";
            }
        }
        if (toggle) toggle.addEventListener("click", function () {
            playing = !playing;
            update();
        });
        motion.addEventListener("change", function (event) {
            playing = !event.matches;
            update();
        });
        update();
    }

    // Chrome blocks ES modules and mesh fetches when index.html is opened as a file.
    if (window.location.protocol === "file:") {
        [
            ["granularity-status", "granularity"],
            ["comparison-load-status", "qualitative"]
        ].forEach(function (entry) {
            var message = document.getElementById(entry[0]);
            if (!message) return;
            message.textContent = "Open the HTTP preview to use the 3D viewer: ";
            var previewLink = document.createElement("a");
            previewLink.href = "http://127.0.0.1:8765/#" + entry[1];
            previewLink.textContent = "Open interactive preview";
            message.appendChild(previewLink);
        });
    }

    setupTeaserAnimation("car-acd-animation", "car-acd-toggle");
    setupTeaserAnimation("qualitative-animation", "qualitative-toggle");
    setupAnchors();
    setupToc();
    setupBackToTop();
    setupBibtex();
    setupComparison();
    setupDiagram();
})();
