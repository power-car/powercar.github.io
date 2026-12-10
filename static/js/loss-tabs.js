/* Each animation stage plays independently; selection always restarts it. */
document.querySelectorAll('[data-loss-tabs], [data-animation-tabs]').forEach(group => {
    const tabs = [...group.querySelectorAll('[role="tab"]')];
    const panel = group.querySelector('[role="tabpanel"]');
    let restart = 0;
    function select(tab, focus = false) {
        tabs.forEach(item => {
            const active = item === tab;
            item.setAttribute('aria-selected', String(active));
            item.tabIndex = active ? 0 : -1;
        });
        panel.setAttribute('aria-labelledby', tab.id);
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const picture = document.createElement('picture');
        const source = document.createElement('source');
        source.media = '(prefers-reduced-motion: reduce)';
        source.srcset = tab.dataset.poster;
        const image = document.createElement('img');
        image.width = Number(group.dataset.width || 1440);
        image.height = Number(group.dataset.height || 900);
        const previous = panel.querySelector('img');
        if (previous?.id) image.id = previous.id;
        image.alt = `${group.dataset.animationTabs || group.dataset.lossTabs}: ${tab.dataset.title}.`;
        // A fresh URL restarts even a previously selected, browser-cached GIF.
        image.src = `${tab.dataset.gif}?v=animation-sections-10&play=${++restart}`;
        picture.append(source, image);
        panel.replaceChildren(picture);
        if (focus) tab.focus();
    }
    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => select(tab));
        tab.addEventListener('keydown', event => {
            let next;
            if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
            if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = tabs.length - 1;
            if (next === undefined) return;
            event.preventDefault();
            select(tabs[next], true);
        });
    });
});
