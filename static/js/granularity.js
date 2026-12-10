import '../vendor/model-viewer/model-viewer.min.js';

const section = document.querySelector('#granularity');
const slider = section?.querySelector('#granularity-budget');
const input = section?.querySelector('#granularity-input');
const prediction = section?.querySelector('#granularity-result');
const acd = section?.querySelector('#granularity-acd');
const summary = section?.querySelector('#granularity-summary');
const status = section?.querySelector('#granularity-status');
const base = new URL(`../models/granularity/${section?.dataset.shape || 'toroid'}/`, import.meta.url);

if (section && slider && input && prediction && acd) {
    let catalog;
    const initialBudget = Number(section.dataset.defaultBudget || slider.defaultValue || 6);
    let requested = initialBudget;
    let timer;
    let camera;
    let synchronizing = false;
    let failed = false;
    const viewers = [input, prediction, acd];
    const expected = new Map();
    const pending = new Set();
    slider.value = initialBudget;
    window.addEventListener('pageshow', () => {
        clearTimeout(timer);
        slider.value = initialBudget;
        if (catalog && camera) setBudget(initialBudget);
    });
    const snapshot = viewer => {
        const orbit = viewer.getCameraOrbit();
        const target = viewer.getCameraTarget();
        return {
            orbit: `${orbit.theta}rad ${orbit.phi}rad ${orbit.radius}m`,
            target: `${target.x}m ${target.y}m ${target.z}m`,
            fieldOfView: `${viewer.getFieldOfView()}deg`
        };
    };
    function applyCamera(viewer, view) {
        viewer.cameraOrbit = view.orbit;
        viewer.cameraTarget = view.target;
        viewer.fieldOfView = view.fieldOfView;
        viewer.jumpCameraToGoal();
    }
    function showSummary(level, loading = false) {
        summary.textContent = `${level.budget} ${level.budget === 1 ? 'site' : 'sites'} · CAR: ${level.parts} parts · ACD: ${level.acd_parts} parts`;
        slider.setAttribute('aria-valuetext', `${level.budget} interior sites, ${level.parts} CAR parts, ${level.acd_parts} ACD parts`);
        status.textContent = loading ? `Loading ${level.budget}-site results…` : '';
    }
    function load(viewer, filename) {
        const url = new URL(filename, base).href;
        expected.set(viewer, url);
        if (viewer.src === url && viewer.loaded) {
            pending.delete(viewer);
            viewer.setAttribute('aria-busy', 'false');
            return;
        }
        pending.add(viewer);
        viewer.setAttribute('aria-busy', 'true');
        viewer.src = url;
    }
    function setBudget(budget) {
        const level = catalog.levels.find(item => item.budget === budget);
        if (!level) return;
        requested = budget;
        slider.value = budget;
        failed = false;
        showSummary(level, true);
        prediction.alt = `${catalog.shape} PowerCAR result with ${level.budget} interior sites and ${level.parts} parts. Drag to rotate; scroll to zoom.`;
        acd.alt = `${catalog.shape} PowerACD conversion of the ${level.budget}-site result, with ${level.acd_parts} convex parts.`;
        load(prediction, level.src);
        load(acd, level.acd_src);
        if (!pending.size) showSummary(level);
    }
    try {
        const response = await fetch(new URL('catalog.json', base));
        if (!response.ok) throw new Error('Unable to load the mesh catalog.');
        catalog = await response.json();
        catalog.levels = catalog.levels.filter(level => level.budget >= Number(section.dataset.minBudget || 1) && level.budget <= Number(section.dataset.maxBudget || Infinity));
        catalog.default_budget = Math.max(catalog.levels[0].budget, Math.min(initialBudget, catalog.levels.at(-1).budget));
        await customElements.whenDefined('model-viewer');
        slider.min = catalog.levels[0].budget;
        slider.max = catalog.levels.at(-1).budget;
        slider.value = catalog.default_budget;
        camera = { orbit: catalog.camera.orbit, target: catalog.camera.target, fieldOfView: catalog.camera.field_of_view };
        for (const viewer of viewers) {
            applyCamera(viewer, camera);
            viewer.addEventListener('camera-change', event => {
                if (synchronizing || event.detail.source !== 'user-interaction') return;
                camera = snapshot(viewer);
                synchronizing = true;
                for (const peer of viewers) if (peer !== viewer) applyCamera(peer, camera);
                synchronizing = false;
            });
            viewer.addEventListener('load', () => {
                if (viewer.src !== expected.get(viewer)) return;
                applyCamera(viewer, camera);
                pending.delete(viewer);
                viewer.setAttribute('aria-busy', 'false');
                if (!pending.size && !failed && Number(slider.value) === requested) {
                    showSummary(catalog.levels.find(item => item.budget === requested));
                }
            });
            viewer.addEventListener('error', () => {
                failed = true;
                status.textContent = 'Could not load a mesh. Try another slider position or reload.';
                viewer.setAttribute('aria-busy', 'false');
            });
        }
        load(input, catalog.input);
        setBudget(catalog.default_budget);
        slider.disabled = false;
        slider.addEventListener('input', () => {
            const budget = Number(slider.value);
            showSummary(catalog.levels.find(item => item.budget === budget), true);
            clearTimeout(timer);
            timer = setTimeout(() => setBudget(budget), 65);
        });
        slider.addEventListener('change', () => {
            clearTimeout(timer);
            setBudget(Number(slider.value));
        });
    } catch (error) {
        status.textContent = error.message || 'The 3D viewer could not be loaded.';
        summary.textContent = 'Viewer unavailable';
        slider.disabled = true;
    }
}
