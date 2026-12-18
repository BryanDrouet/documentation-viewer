document.addEventListener("DOMContentLoaded", () => {
    const CONSENT_KEY = "md_reader_consent_v1";
    const THEME_KEY = "md_reader_theme_v1";
    const LAST_DOC_KEY = "md_reader_last_doc_v1";
    const FALLBACK_FILES = [
        "Cours/Workflow.md",
        "Cours/APIs.md",
        "Cours/Pentest-Active-Directory.md",
        "Tutos/Connexion-Domaine-CIEL.md",
        "Tutos/Creer-GUI-commun-C++.md",
        "Tutos/Espace-Disque-VMs.md",
        "ClubRadio-Mauléon/Une-Famille-en-Or_Les-réponses.tsv",
        "ClubRadio-Mauléon/Une-Famille-en-Or_Le-Brief.md"
    ];
    const SUPPORTED_EXTENSIONS = new Set(["md", "txt", "csv", "tsv"]);
    const CANDIDATE_DIRS = ["./", "Cours/", "Tutos/", "ClubRadio-Mauléon/"];

    const appShell = document.getElementById("app-shell");
    const sidebar = document.getElementById("sidebar");
    const sidebarResizer = document.getElementById("sidebar-resizer");
    const mobileDim = document.getElementById("mobile-dim");
    const docsTree = document.getElementById("docs-tree");
    const sidebarTabButtons = document.querySelectorAll(".sidebar-tab");
    const sidebarPanels = document.querySelectorAll(".sidebar-panel");
    const renderArea = document.getElementById("markdown-render");
    const docTitle = document.getElementById("doc-title");
    const menuToggle = document.getElementById("menu-toggle");
    const sidebarToggle = document.getElementById("sidebar-toggle");
    const closeDocumentButton = document.getElementById("close-document");
    const themeCycle = document.getElementById("theme-cycle");
    const consentBanner = document.getElementById("consent-banner");
    const consentAllow = document.getElementById("consent-allow");
    const consentDeny = document.getElementById("consent-deny");
    const legalModal = document.getElementById("legal-modal");
    const legalContent = document.getElementById("legal-content");
    const legalTitle = document.getElementById("legal-title");
    const hljsLightTheme = document.getElementById("hljs-light-theme");
    const hljsDarkTheme = document.getElementById("hljs-dark-theme");
    const openLegal = document.getElementById("open-legal");
    const openPrivacy = document.getElementById("open-privacy");
    const openAccessibility = document.getElementById("open-accessibility");
    const openCookies = document.getElementById("open-cookies");
    const openLegalHub = document.getElementById("open-legal-hub");
    const closeLegal = document.getElementById("close-legal");
    const eraseLocalData = document.getElementById("erase-local-data");
    const copyright = document.getElementById("copyright");
    const closeMenuButton = document.getElementById("close-menu");

    let allFiles = [];
    let activePath = "";
    let hasConsent = false;
    let directoryListingAvailable = false;
    const collapsedGroups = new Set();
    const THEME_MODES = ["system", "light", "dark"];
    const SIDEBAR_WIDTH_KEY = "md_reader_sidebar_width_v1";
    const SIDEBAR_COLLAPSED_KEY = "md_reader_sidebar_collapsed_v1";
    const SCROLL_POSITION_KEY = "md_reader_scroll_position_v1";
    const MENU_OPEN_KEY = "md_reader_menu_open_v1";
    const CLOSED_DOC_SENTINEL = "__closed__";
    let currentThemeMode = "system";
    let isDesktopSidebarCollapsed = false;
    let isResizingSidebar = false;
    let scrollSaveTimeout;

    // Garde-fou : si le CDN de marked est injoignable, l'application doit
    // continuer à fonctionner (affichage en texte brut) au lieu de planter.
    if (window.marked) {
        marked.setOptions({
            gfm: true,
            breaks: false
        });
    }

    // Cache mémoire des documents déjà téléchargés. Avant, chaque fichier
    // était récupéré jusqu'à 3 fois en cache:"no-store" au démarrage
    // (sonde, vérification, crawl des liens) puis encore à l'ouverture.
    // Désormais : un seul téléchargement par document et par session, et
    // le cache HTTP du navigateur est respecté (GitHub Pages sert avec
    // un cache court, les mises à jour restent visibles rapidement).
    const documentCache = new Map();

    function fetchDocumentText(path) {
        const safePath = sanitizePath(path);
        if (!documentCache.has(safePath)) {
            const promise = (async () => {
                const response = await fetch(encodePath(safePath));
                if (!response.ok) {
                    const error = new Error("Fichier introuvable");
                    error.status = response.status;
                    throw error;
                }
                return response.text();
            })();
            // Ne pas garder un échec en cache : un nouvel essai doit
            // pouvoir retenter le téléchargement (retour du réseau...).
            promise.catch(() => documentCache.delete(safePath));
            documentCache.set(safePath, promise);
        }
        return documentCache.get(safePath);
    }

    // Icônes Lucide (licence ISC) embarquées localement : seules les 22
    // icônes réellement utilisées sont incluses (~3,4 Ko), au lieu de la
    // librairie complète chargée depuis un CDN (528 Ko, ~125 Ko gzip).
    // Tracés repris de lucide@1.94.0, rendu identique à createIcons().
    const ICONS = {
        "accessibility": '<path d="M13.76 17.5a5 5 0 0 0-6.88-6"/><path d="M18 19v-5.78a1 1 0 0 0-1.196-.98L13 13"/><path d="M4.24 14.5a5 5 0 0 0 6.88 6"/><path d="m5 8 2.527-2.527a1 1 0 0 1 1.091-.215l4.802 2a.5.5 0 0 1 .215.753L11.14 11.5"/><circle cx="16" cy="4" r="1" fill="currentColor"/>',
        "check": '<path d="M20 6 9 17l-5-5"/>',
        "copy": '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
        "download": '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
        "eye": '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
        "folder": '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
        "loader-circle": '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
        "menu": '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
        "palette": '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
        "panel-left-close": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
        "panel-left-open": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',
        "rotate-ccw": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
        "sun-moon": '<path d="M12 2v2"/><path d="M14.837 16.385a6 6 0 1 1-7.223-7.222c.624-.147.97.66.715 1.248a4 4 0 0 0 5.26 5.259c.589-.255 1.396.09 1.248.715"/><path d="M16 12a4 4 0 0 0-4-4"/><path d="m19 5-1.256 1.256"/><path d="M20 12h2"/>',
        "type": '<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>',
        "x": '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        "chevron-down": '<path d="m6 9 6 6 6-6"/>',
        "chevron-right": '<path d="m9 18 6-6-6-6"/>',
        "file": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/>',
        "file-search": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="11.5" cy="14.5" r="2.5"/><path d="M13.3 16.3 15 18"/>',
        "file-text": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
        "file-x-2": '<path d="M11 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="m15 17 5 5"/><path d="m20 17-5 5"/>',
        "table-properties": '<path d="M15 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M21 9H3"/><path d="M21 15H3"/>',
    };

    function refreshIcons(container) {
        const root = container || document;
        root.querySelectorAll("i[data-lucide]").forEach((placeholder) => {
            const name = placeholder.getAttribute("data-lucide");
            const inner = ICONS[name];
            if (!inner) {
                return;
            }
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
            svg.setAttribute("viewBox", "0 0 24 24");
            svg.setAttribute("fill", "none");
            svg.setAttribute("stroke", "currentColor");
            svg.setAttribute("stroke-width", "2");
            svg.setAttribute("stroke-linecap", "round");
            svg.setAttribute("stroke-linejoin", "round");
            const extraClasses = placeholder.getAttribute("class");
            svg.setAttribute("class", `lucide lucide-${name}${extraClasses ? ` ${extraClasses}` : ""}`);
            svg.setAttribute("data-lucide", name);
            svg.innerHTML = inner;
            placeholder.replaceWith(svg);
        });
    }

    function sanitizePath(path) {
        return path
            .replace(/\\/g, "/")
            .replace(/^\.\//, "")
            .replace(/\/+/g, "/")
            .replace(/^\//, "");
    }

    function getFileExtension(path) {
        const file = sanitizePath(path).split("/").pop() || "";
        const match = file.toLowerCase().match(/\.([a-z0-9]+)$/);
        return match ? match[1] : "";
    }

    function isSupportedFile(path) {
        return SUPPORTED_EXTENSIONS.has(getFileExtension(path));
    }

    function iconByExtension(path) {
        const ext = getFileExtension(path);
        if (ext === "csv" || ext === "tsv") {
            return "table-properties";
        }
        if (ext === "txt") {
            return "file";
        }
        return "file-text";
    }

    function escapeHtml(text) {
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function encodePath(path) {
        return sanitizePath(path)
            .split("/")
            .map((segment) => encodeURIComponent(segment))
            .join("/");
    }

    function formatDocLabel(path) {
        const fileName = path.split("/").pop() || path;
        return fileName.replace(/\.(md|txt|csv|tsv)$/i, "").replace(/[_-]+/g, " ").trim();
    }

    function getGroupName(path) {
        const parts = path.split("/");
        return parts.length > 1 ? parts[0] : "racine";
    }

    function resolveRelativePath(baseFilePath, relativeHref) {
        const safeBase = sanitizePath(baseFilePath);
        const baseParts = safeBase.split("/").slice(0, -1);
        const relativeParts = sanitizePath(relativeHref).split("/");
        const merged = [...baseParts];

        relativeParts.forEach((part) => {
            if (!part || part === ".") {
                return;
            }
            if (part === "..") {
                merged.pop();
                return;
            }
            merged.push(part);
        });

        return sanitizePath(merged.join("/"));
    }

    function extractLinkedDocuments(markdownText, sourcePath) {
        const linked = new Set();
        const regex = /\[[^\]]*\]\(([^)]+)\)/g;
        let match;

        while ((match = regex.exec(markdownText)) !== null) {
            const rawHref = (match[1] || "").trim();
            if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
                continue;
            }
            if (/^https?:\/\//i.test(rawHref)) {
                continue;
            }
            const hrefNoQuery = rawHref.split("?")[0].split("#")[0].trim();
            if (!hrefNoQuery) {
                continue;
            }
            const resolved = hrefNoQuery.startsWith("/")
                ? sanitizePath(hrefNoQuery)
                : resolveRelativePath(sourcePath, hrefNoQuery);
            if (isSupportedFile(resolved)) {
                linked.add(resolved);
            }
        }

        return Array.from(linked);
    }

    function hasIgnoreMarkerAtTop(text) {
        const normalized = (text || "").replace(/^\uFEFF/, "").trimStart();
        const topChunk = normalized.slice(0, 700);
        const firstLines = topChunk.split(/\r?\n/).slice(0, 8).join("\n").toLowerCase();
        if (firstLines.includes("fichier à ignorer") || firstLines.includes("fichier a ignorer")) {
            return true;
        }

        if (topChunk.startsWith("```")) {
            const endFence = topChunk.indexOf("```", 3);
            if (endFence > 3) {
                const fencedContent = topChunk.slice(3, endFence).toLowerCase();
                if (fencedContent.includes("fichier à ignorer") || fencedContent.includes("fichier a ignorer")) {
                    return true;
                }
            }
        }

        return false;
    }

    function normalizeIgnoreValue(value) {
        return (value || "")
            .replace(/^\uFEFF/, "")
            .trim()
            .toLowerCase()
            .replace(/à/g, "a");
    }

    function shouldIgnoreDocumentContent(ext, text) {
        const normalizedExt = (ext || "").toLowerCase();
        const source = text || "";

        if (normalizedExt === "md") {
            return hasIgnoreMarkerAtTop(source);
        }

        if (normalizedExt === "txt") {
            const firstMeaningfulLine = source
                .replace(/^\uFEFF/, "")
                .split(/\r?\n/)
                .map((line) => line.trim())
                .find((line) => line.length > 0) || "";
            return normalizeIgnoreValue(firstMeaningfulLine) === "||fichier a ignorer||";
        }

        if (normalizedExt === "csv" || normalizedExt === "tsv") {
            const firstDataLine = source
                .replace(/^\uFEFF/, "")
                .split(/\r?\n/)
                .map((line) => line.trim())
                .find((line) => line.length > 0) || "";

            if (!firstDataLine) {
                return false;
            }

            const commaCount = (firstDataLine.match(/,/g) || []).length;
            const semicolonCount = (firstDataLine.match(/;/g) || []).length;
            const tabCount = (firstDataLine.match(/\t/g) || []).length;
            const delimiter = normalizedExt === "tsv"
                ? "\t"
                : (semicolonCount > commaCount && semicolonCount >= tabCount ? ";" : tabCount > commaCount ? "\t" : ",");
            const firstCell = (parseCsvLine(firstDataLine, delimiter)[0] || "").trim();
            return normalizeIgnoreValue(firstCell) === "fichier a ignorer";
        }

        return false;
    }

    function createStatus(type, title, message) {
        const icon = type === "error-state" ? "file-x-2" : "file-search";
        renderArea.innerHTML = `
            <div class="${type}">
                <i data-lucide="${icon}"></i>
                <h3>${escapeHtml(title)}</h3>
                <p>${escapeHtml(message)}</p>
            </div>
        `;
        refreshIcons(renderArea);
    }

    function renderLoading(message) {
        renderArea.innerHTML = `
            <div class="status">
                <i data-lucide="loader-circle"></i>
                <p>${message}</p>
            </div>
        `;
        refreshIcons(renderArea);
    }

    function applyTheme(theme) {
        if (theme === "dark" || theme === "light") {
            document.body.setAttribute("data-theme", theme);
        } else {
            document.body.removeAttribute("data-theme");
        }
        syncCodeTheme();
    }

    function getEffectiveTheme() {
        const explicit = document.body.getAttribute("data-theme");
        if (explicit === "dark" || explicit === "light") {
            return explicit;
        }
        return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }

    function syncCodeTheme() {
        if (!hljsLightTheme || !hljsDarkTheme) {
            return;
        }
        const effective = getEffectiveTheme();
        hljsDarkTheme.disabled = effective !== "dark";
        hljsLightTheme.disabled = effective === "dark";
    }

    function labelTheme(mode) {
        if (mode === "light") {
            return "Thème: Clair";
        }
        if (mode === "dark") {
            return "Thème: Sombre";
        }
        return "Thème: Système";
    }

    function syncThemeButton() {
        themeCycle.innerHTML = `<i data-lucide=\"sun-moon\"></i>${labelTheme(currentThemeMode)}`;
        themeCycle.setAttribute("aria-label", labelTheme(currentThemeMode));
        themeCycle.setAttribute("aria-pressed", currentThemeMode === "dark" ? "true" : "false");
        refreshIcons(themeCycle);
    }

    function getStoredConsent() {
        return localStorage.getItem(CONSENT_KEY);
    }

    function persist(key, value) {
        if (hasConsent) {
            localStorage.setItem(key, value);
        }
    }

    function getStateStorage() {
        return hasConsent ? localStorage : sessionStorage;
    }

    function persistLastDoc(value) {
        getStateStorage().setItem(LAST_DOC_KEY, value);
    }

    function readStoredLastDoc() {
        return getStateStorage().getItem(LAST_DOC_KEY);
    }

    function removeStoredLastDoc() {
        localStorage.removeItem(LAST_DOC_KEY);
        sessionStorage.removeItem(LAST_DOC_KEY);
    }

    function stripExtension(path) {
        return sanitizePath(path).replace(/\.[a-z0-9]+$/i, "");
    }

    function matchFilePath(files, candidatePath) {
        const safe = sanitizePath(candidatePath || "");
        if (!safe) {
            return null;
        }
        const exact = files.find((file) => sanitizePath(file).toLowerCase() === safe.toLowerCase());
        if (exact) {
            return exact;
        }
        const withoutExt = safe.replace(/\.[a-z0-9]+$/i, "");
        return files.find((file) => stripExtension(file).toLowerCase() === withoutExt.toLowerCase()) || null;
    }

    function safeDecode(value) {
        try {
            return decodeURIComponent(value);
        } catch {
            return value;
        }
    }

    // Routage par hash (#/chemin/du/doc[#section]) : seul "/" est demandé au
    // serveur, le chemin réel du document reste dans le fragment d'URL. Les liens
    // de partage ne peuvent donc jamais être cassés par une 404 GitHub Pages.
    function resolveDocumentFromLocation(files) {
        const rawHash = window.location.hash || "";

        if (rawHash.startsWith("#/")) {
            const body = rawHash.slice(2);
            const sectionDelimiter = body.indexOf("#");
            const encodedPath = sectionDelimiter >= 0 ? body.slice(0, sectionDelimiter) : body;
            const sectionRaw = sectionDelimiter >= 0 ? body.slice(sectionDelimiter + 1) : "";
            const matched = matchFilePath(files, safeDecode(encodedPath));
            if (matched) {
                return { path: matched, section: safeDecode(sectionRaw) };
            }
            return null;
        }

        if (rawHash.startsWith("#")) {
            const sectionRaw = safeDecode(rawHash.slice(1));
            if (activePath) {
                return { path: activePath, section: sectionRaw };
            }
            let fallbackDoc = null;
            try {
                fallbackDoc = localStorage.getItem(LAST_DOC_KEY) || sessionStorage.getItem(LAST_DOC_KEY);
            } catch (e) {}
            
            if (fallbackDoc && fallbackDoc !== CLOSED_DOC_SENTINEL) {
                const matched = matchFilePath(files, fallbackDoc);
                if (matched) {
                    return { path: matched, section: sectionRaw };
                }
            }
        }

        const fromPathname = sanitizePath(safeDecode(window.location.pathname || "/"));
        const matched = matchFilePath(files, fromPathname);
        return matched ? { path: matched, section: "" } : null;
    }

    function buildRouteHash(path, section) {
        let route = `#/${encodePath(path)}`;
        if (section) {
            route += `#${encodeURIComponent(section)}`;
        }
        return route;
    }

    function applyDocumentRoute(path, section, mode) {
        const method = mode === "replace" ? "replaceState" : "pushState";
        const state = { docPath: sanitizePath(path), section: section || "" };
        history[method](state, "", buildRouteHash(path, section));
    }

    function clearDocumentRoute(mode) {
        const method = mode === "replace" ? "replaceState" : "pushState";
        const base = (window.location.pathname || "/") + (window.location.search || "");
        history[method](null, "", base || "/");
    }

    function scrollToSection(section) {
        const raw = (section || "").toString().trim();
        if (!raw) {
            return false;
        }
        const lower = raw.toLowerCase();
        const deaccented = lower.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const candidates = Array.from(new Set([raw, lower, deaccented].filter(Boolean)));

        let target = null;
        for (const candidate of candidates) {
            const safe = window.CSS && typeof CSS.escape === "function" ? CSS.escape(candidate) : candidate;
            target = document.getElementById(candidate) || renderArea.querySelector(`[id="${safe}"]`);
            if (target) {
                break;
            }
        }

        if (!target) {
            const headings = Array.from(renderArea.querySelectorAll("h1, h2, h3, h4, h5, h6"));
            target = headings.find((heading) => (heading.id || "").toLowerCase() === deaccented) || null;
        }

        if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
            return true;
        }
        return false;
    }

    function getDefaultDocument(files) {
        const readme = files.find((file) => sanitizePath(file).toLowerCase() === "readme.md");
        return readme || files[0] || "";
    }

    function removePersistedData() {
        localStorage.removeItem(THEME_KEY);
        removeStoredLastDoc();
        localStorage.removeItem(SIDEBAR_WIDTH_KEY);
        localStorage.removeItem(SIDEBAR_COLLAPSED_KEY);
        localStorage.removeItem(SCROLL_POSITION_KEY);
        localStorage.removeItem(MENU_OPEN_KEY);
    }

    function setSidebarToggleState() {
        sidebarToggle.setAttribute("aria-pressed", isDesktopSidebarCollapsed ? "true" : "false");
        sidebarToggle.innerHTML = isDesktopSidebarCollapsed
            ? "<i data-lucide=\"panel-left-open\"></i>"
            : "<i data-lucide=\"panel-left-close\"></i>";
        refreshIcons(sidebarToggle);
    }

    function applyDesktopSidebarState() {
        const isDesktop = window.innerWidth > 980;
        if (!isDesktop) {
            appShell.classList.remove("sidebar-collapsed");
            sidebar.style.removeProperty("width");
            return;
        }
        appShell.classList.toggle("sidebar-collapsed", isDesktopSidebarCollapsed);
        setSidebarToggleState();
    }

    function setSidebarTab(tabName) {
        sidebar.classList.toggle("sidebar-accessibility-active", tabName === "accessibility");

        sidebarTabButtons.forEach((button) => {
            const isActive = button.dataset.sidebarTab === tabName;
            button.classList.toggle("is-active", isActive);
            button.setAttribute("aria-selected", isActive ? "true" : "false");
        });

        sidebarPanels.forEach((panel) => {
            const isActive = panel.dataset.sidebarPanel === tabName;
            panel.classList.toggle("is-active", isActive);
            panel.hidden = !isActive;
        });
    }

    function setSidebarWidth(widthPx, persist = true) {
        // Appliquer le ratio 70/30 : le sidebar doit être entre 30% et 70% de la largeur du container
        const containerWidth = appShell.offsetWidth;
        const minWidth = Math.round(containerWidth * 0.30); // 30% minimum
        const maxWidth = Math.round(containerWidth * 0.70); // 70% maximum
        const clamped = Math.max(minWidth, Math.min(maxWidth, Math.round(widthPx)));
        appShell.style.setProperty("--sidebar-width", `${clamped}px`);
        if (persist && hasConsent) {
            localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped));
        }
    }

    function openLegalModal(kind) {
        const blocks = {
            legal: {
                title: "Mentions légales",
                html: `
                    <h3>Éditeur</h3>
                    <p>Nom et prénom: Bryan Drouet.</p>
                    <p>Statut: site personnel d'études, 1re année BTS CIEL IR.</p>
                    <p>Établissement: Campus Saint Gabriel, Saint-Laurent-sur-Sèvre (France).</p>
                    <p>Contact éditeur: information à compléter avant publication publique.</p>
                    <h3>Hébergeur local</h3>
                    <p>Ce projet est actuellement servi en local pour usage pédagogique (Five Server).</p>
                    <p>Hébergeur public: information obligatoire à renseigner avant mise en ligne.</p>
                    <h3>Propriété intellectuelle</h3>
                    <p>Les contenus textuels, documents et code sont protégés par le droit d'auteur.</p>
                    <p>Les icônes utilisées proviennent de Lucide (licence ISC).</p>
                `
            },
            privacy: {
                title: "Politique de confidentialité",
                html: `
                    <h3>Données traitées</h3>
                    <p>Aucune donnée personnelle n'est envoyée vers un serveur tiers par cette interface.</p>
                    <p>Seules des préférences locales peuvent être enregistrées: thème choisi et dernier document ouvert.</p>
                    <h3>Base légale et minimisation</h3>
                    <p>Le traitement repose sur votre consentement explicite via le bandeau RGPD.</p>
                    <h3>Droits utilisateurs</h3>
                    <ul>
                        <li>Accéder aux préférences stockées localement</li>
                        <li>Rectifier les informations publiées dans les mentions légales</li>
                        <li>Retirer le consentement</li>
                        <li>Effacer les données locales à tout moment</li>
                    </ul>
                `
            },
            accessibility: {
                title: "Déclaration d'accessibilité",
                html: `
                    <h3>Référentiel</h3>
                    <p>L'interface applique les bonnes pratiques RGAA et WCAG: structure sémantique, navigation clavier et contraste renforcé.</p>
                    <h3>Fonctionnalités d'accessibilité</h3>
                    <ul>
                        <li>Navigation complète au clavier</li>
                        <li>Composants avec labels et attributs ARIA</li>
                        <li>Thèmes clair/sombre adaptés au système</li>
                    </ul>
                    <h3>Amélioration continue</h3>
                    <p>Les écarts détectés peuvent être corrigés directement dans ce projet.</p>
                `
            },
            cookies: {
                title: "Gestion des cookies et traceurs",
                html: `
                    <h3>Traceurs essentiels</h3>
                    <p>Aucun cookie tiers publicitaire ou analytique n'est installé.</p>
                    <h3>Traceurs non essentiels</h3>
                    <p>Le stockage local des préférences est non essentiel et soumis à consentement.</p>
                    <h3>Choix utilisateur</h3>
                    <p>Vous pouvez accepter ou refuser aussi simplement, puis supprimer les données locales.</p>
                `
            },
            "legal-hub": {
                title: "Informations légales et conformité",
                html: `
                    <h3>Mentions légales</h3>
                    <p>Informations éditeur, hébergeur et propriété intellectuelle.</p>
                    <h3>Confidentialité (RGPD)</h3>
                    <p>Consentement explicite, minimisation des données et suppression locale possible.</p>
                    <h3>Accessibilité</h3>
                    <p>Navigation clavier, structure sémantique et contrastes lisibles.</p>
                    <h3>Cookies et traceurs</h3>
                    <p>Aucun traceur publicitaire; préférences locales gérées avec consentement.</p>
                `
            }
        };
        const selected = blocks[kind] || blocks.legal;
        legalTitle.textContent = selected.title;
        legalContent.innerHTML = selected.html;
        legalModal.hidden = false;
        closeLegal.focus();
        refreshIcons(legalModal);
    }

    function closeLegalModal() {
        legalModal.hidden = true;
        document.body.style.removeProperty("overflow");
    }

    async function tryParseDirectoryListing(dir) {
        try {
            const response = await fetch(dir);
            if (!response.ok) {
                console.debug(`Directory listing for "${dir}" returned ${response.status} - falling back to probeDocumentFile`);
                return { files: [], dirs: [] };
            }
            const html = await response.text();
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, "text/html");
            const anchors = Array.from(doc.querySelectorAll("a[href]"));

            if (!anchors.length) {
                return { files: [], dirs: [] };
            }

            const files = [];
            const dirs = [];

            anchors.forEach((a) => {
                const rawHref = a.getAttribute("href") || "";
                if (!rawHref || rawHref.startsWith("http") || rawHref.startsWith("#")) {
                    return;
                }
                const decoded = decodeURIComponent(rawHref.split("?")[0]).trim();
                if (!decoded || decoded === "../") {
                    return;
                }
                const normalizedBase = sanitizePath(dir);
                const normalizedHref = sanitizePath(decoded);
                const fullPath = sanitizePath(`${normalizedBase}/${normalizedHref}`);

                if (isSupportedFile(decoded) || isSupportedFile(fullPath)) {
                    files.push(fullPath);
                } else if (decoded.endsWith("/")) {
                    dirs.push(fullPath.endsWith("/") ? fullPath : `${fullPath}/`);
                }
            });

            if (files.length || dirs.length) {
                directoryListingAvailable = true;
            }

            return { files, dirs };
        } catch {
            return { files: [], dirs: [] };
        }
    }

    async function probeDocumentFile(path) {
        try {
            // Via le cache mémoire : le contenu sondé ici sera réutilisé
            // par le crawl des liens et par l'ouverture du document.
            const text = await fetchDocumentText(path);
            if (shouldIgnoreDocumentContent(getFileExtension(path), text)) {
                return false;
            }

            return true;
        } catch {
            return false;
        }
    }

    async function discoverMarkdownFiles() {
        // Voie rapide : le manifeste documents.json liste les documents
        // publiés. Un seul petit fichier à récupérer, et chaque document
        // n'est téléchargé qu'à son ouverture. Sur GitHub Pages il n'y a
        // pas de listing de dossier : sans manifeste, le site sondait et
        // téléchargeait tous les documents au démarrage. Pour publier un
        // nouveau document, l'ajouter à documents.json (avant, il fallait
        // l'ajouter à FALLBACK_FILES dans ce fichier, même contrainte).
        // Si le manifeste est absent ou invalide, on retombe sur la
        // découverte historique ci-dessous.
        try {
            const manifestResponse = await fetch("documents.json");
            if (manifestResponse.ok) {
                const manifest = await manifestResponse.json();
                if (Array.isArray(manifest)) {
                    const listed = manifest
                        .filter((path) => typeof path === "string" && isSupportedFile(path))
                        .map(sanitizePath);
                    if (listed.length) {
                        return listed.sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
                    }
                }
            }
        } catch {
            // Manifeste injoignable : découverte classique ci-dessous.
        }

        const queue = [...CANDIDATE_DIRS.map((d) => (d.endsWith("/") ? d : `${d}/`))];
        const visitedDirs = new Set();
        const foundFiles = new Set();
        let loopGuard = 0;

        while (queue.length && loopGuard < 40) {
            loopGuard += 1;
            const dir = queue.shift();
            const safeDir = sanitizePath(dir || "./") || "./";

            if (visitedDirs.has(safeDir)) {
                continue;
            }
            visitedDirs.add(safeDir);

            const { files, dirs } = await tryParseDirectoryListing(dir || "./");

            files.forEach((file) => {
                if (isSupportedFile(file)) {
                    foundFiles.add(sanitizePath(file));
                }
            });

            dirs.forEach((childDir) => {
                const depth = childDir.split("/").filter(Boolean).length;
                if (!visitedDirs.has(childDir) && depth <= 4) {
                    queue.push(childDir);
                }
            });
        }

        if ((!directoryListingAvailable || !foundFiles.size) && FALLBACK_FILES.length) {
            console.debug(`Directory listing not available or no files found. Probing ${FALLBACK_FILES.length} fallback files...`);
            await Promise.all(
                FALLBACK_FILES.map(async (path) => {
                    const normalized = sanitizePath(path);
                    if (await probeDocumentFile(normalized)) {
                        console.debug(`✓ Fallback file found: ${normalized}`);
                        foundFiles.add(normalized);
                    } else {
                        console.debug(`✗ Fallback file not found: ${normalized}`);
                    }
                })
            );
        }

        const existingFiles = Array.from(foundFiles);
        const allowedFiles = await Promise.all(
            existingFiles.map(async (path) => (await probeDocumentFile(path) ? path : null))
        );
        foundFiles.clear();
        allowedFiles.forEach((path) => {
            if (path) {
                foundFiles.add(path);
            }
        });

        const crawlQueue = Array.from(foundFiles);
        const crawled = new Set();
        let crawlGuard = 0;

        while (crawlQueue.length && crawlGuard < 150) {
            crawlGuard += 1;
            const currentFile = sanitizePath(crawlQueue.shift() || "");
            if (!currentFile || crawled.has(currentFile) || !isSupportedFile(currentFile)) {
                continue;
            }
            crawled.add(currentFile);

            try {
                if (!foundFiles.has(currentFile)) {
                    foundFiles.add(currentFile);
                }

                if (getFileExtension(currentFile) !== "md") {
                    continue;
                }

                const markdownText = await fetchDocumentText(currentFile);
                if (shouldIgnoreDocumentContent("md", markdownText)) {
                    continue; // Ignorer ce fichier
                }

                const linkedFiles = extractLinkedDocuments(markdownText, currentFile);

                for (const linked of linkedFiles) {
                    if (!foundFiles.has(linked)) {
                        if (!directoryListingAvailable && await probeDocumentFile(linked)) {
                            foundFiles.add(linked);
                            crawlQueue.push(linked);
                        }
                    }
                }
            } catch {
            }
        }

        return Array.from(foundFiles)
            .map(sanitizePath)
            .filter((p) => isSupportedFile(p))
            .sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
    }

    function renderTree(files) {
        if (!files.length) {
            docsTree.innerHTML = "<p class=\"group-title\">Aucun document détecté.</p>";
            refreshIcons(docsTree);
            return;
        }

        const grouped = files.reduce((acc, path) => {
            const group = getGroupName(path);
            if (!acc[group]) {
                acc[group] = [];
            }
            acc[group].push(path);
            return acc;
        }, {});

        const groups = Object.keys(grouped).sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
        const html = groups
            .map((group) => {
                const groupItems = grouped[group]
                    .map((path, idx) => {
                        const activeClass = path === activePath ? "active" : "";
                        const label = formatDocLabel(path);
                        return `
                            <button type="button" class="doc-item ${activeClass}" data-path="${escapeHtml(path)}" style="animation-delay:${idx * 22}ms" aria-label="Ouvrir ${escapeHtml(label)}">
                                <span class="left">
                                    <i data-lucide="${iconByExtension(path)}"></i>
                                    <span class="title">${escapeHtml(label)}</span>
                                </span>
                                <span class="path">${escapeHtml(path)}</span>
                            </button>
                        `;
                    })
                    .join("");

                if (!groupItems) {
                    return "";
                }

                const isCollapsed = collapsedGroups.has(group);
                const collapsedClass = isCollapsed ? "collapsed" : "";
                const chevron = isCollapsed ? "chevron-right" : "chevron-down";
                const count = groupItems.match(/class=\"doc-item/g)?.length || 0;

                return `
                    <section class="tree-group ${collapsedClass}" data-group="${escapeHtml(group)}" aria-label="${escapeHtml(group)}">
                        <button type="button" class="group-title" data-group-toggle="${escapeHtml(group)}" aria-expanded="${isCollapsed ? "false" : "true"}" aria-label="Afficher ou masquer ${escapeHtml(group)}">
                            <span class="group-meta">
                                <i data-lucide="${chevron}"></i>
                                <span>${escapeHtml(group)}</span>
                            </span>
                            <span class="group-count">${count}</span>
                        </button>
                        ${groupItems}
                    </section>
                `;
            })
            .join("");

        docsTree.innerHTML = html;
        refreshIcons(docsTree);
    }

    // Délégation d'événements : un seul écouteur pour tout l'arbre, installé
    // une fois, au lieu d'un écouteur par document recréé à chaque rendu.
    // Le repli/dépli d'un groupe bascule juste une classe (le CSS fait
    // pivoter le chevron), sans re-rendre tout l'arbre ni ses icônes.
    docsTree.addEventListener("click", (event) => {
        const toggle = event.target.closest("[data-group-toggle]");
        if (toggle) {
            const group = toggle.getAttribute("data-group-toggle");
            const section = toggle.closest(".tree-group");
            if (!group || !section) {
                return;
            }
            const isCollapsed = section.classList.toggle("collapsed");
            if (isCollapsed) {
                collapsedGroups.add(group);
            } else {
                collapsedGroups.delete(group);
            }
            toggle.setAttribute("aria-expanded", isCollapsed ? "false" : "true");
            return;
        }
        const item = event.target.closest(".doc-item");
        if (item && item.dataset.path) {
            loadDocument(item.dataset.path);
        }
    });

    function updateActiveTreeItem() {
        docsTree.querySelectorAll(".doc-item").forEach((btn) => {
            const isActive = btn.dataset.path === activePath;
            btn.classList.toggle("active", isActive);
            if (isActive) {
                btn.setAttribute("aria-current", "true");
            } else {
                btn.removeAttribute("aria-current");
            }
        });
    }

    function slugifyHeading(text) {
        const normalized = text
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[—–]/g, "-")
            .replace(/[^a-z0-9\s-]/g, "")
            .trim();
        const raw = normalized.replace(/\s/g, "-").replace(/^-+|-+$/g, "");
        const collapsed = raw.replace(/-+/g, "-");
        const doubled = raw.replace(/-{3,}/g, "--");
        return Array.from(new Set([raw, collapsed, doubled].filter(Boolean)));
    }

    function normalizeAnchors() {
        const headings = Array.from(renderArea.querySelectorAll("h1, h2, h3, h4, h5, h6"));
        const aliasMap = new Map();
        const usedIds = new Map();

        headings.forEach((heading, index) => {
            const source = heading.textContent ? heading.textContent.trim() : "";
            const slugCandidates = slugifyHeading(source);
            const baseId = slugCandidates[0] || `section-${index + 1}`;
            const suffix = usedIds.get(baseId) || 0;
            const nextId = suffix ? `${baseId}-${suffix + 1}` : baseId;
            usedIds.set(baseId, suffix + 1);
            heading.id = nextId;
            aliasMap.set(nextId.toLowerCase(), nextId);
            slugCandidates.forEach((alias) => aliasMap.set(alias.toLowerCase(), nextId));
        });

        renderArea.querySelectorAll("a[href^='#']").forEach((link) => {
            const rawHash = decodeURIComponent((link.getAttribute("href") || "").slice(1));
            const hash = rawHash.toLowerCase();
            // Les ancres écrites en style GitHub conservent les accents (é, à, ...),
            // alors que les identifiants générés sont désaccentués. On compare donc
            // aussi une version sans accents pour faire correspondre les deux.
            const deaccentedHash = hash.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const targetId = aliasMap.get(hash) || aliasMap.get(deaccentedHash) || rawHash;
            if (rawHash) {
                link.setAttribute("href", `#${targetId}`);
            }
            link.addEventListener("click", (event) => {
                // Avec <base href="/">, le comportement par défaut d'une ancre "#section"
                // renvoie vers la racine du site (sur GitHub Pages notamment). On gère donc
                // le défilement manuellement pour rester dans le document courant.
                event.preventDefault();
                const id = decodeURIComponent((link.getAttribute("href") || "").slice(1));
                if (!id) {
                    return;
                }
                const safeId = window.CSS && typeof CSS.escape === "function" ? CSS.escape(id) : id;
                const target = document.getElementById(id) || renderArea.querySelector(`[id="${safeId}"]`);
                if (target) {
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                    if (activePath) {
                        // Met à jour l'URL partageable avec la section, sans empiler l'historique.
                        applyDocumentRoute(activePath, id, "replace");
                    }
                }
            });
        });
    }

    function enhanceImages() {
        renderArea.querySelectorAll("img").forEach((img) => {
            if (!img.hasAttribute("loading")) {
                img.setAttribute("loading", "lazy");
            }
            img.setAttribute("decoding", "async");
        });
    }

    function enhanceExternalLinks() {
        const links = Array.from(renderArea.querySelectorAll("a[href]"));
        links.forEach((link) => {
            const href = (link.getAttribute("href") || "").trim();
            if (!href || href.startsWith("#")) {
                return;
            }
            try {
                const url = new URL(href, window.location.href);
                const isHttp = url.protocol === "http:" || url.protocol === "https:";
                const isExternal = isHttp && url.origin !== window.location.origin;
                if (isExternal) {
                    link.setAttribute("target", "_blank");
                    link.setAttribute("rel", "noopener noreferrer external");
                }
            } catch {
            }
        });
    }

    function parseCsvLine(line, delimiter) {
        const cells = [];
        let value = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i += 1) {
            const char = line[i];
            if (char === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    value += '"';
                    i += 1;
                } else {
                    inQuotes = !inQuotes;
                }
                continue;
            }
            if (char === delimiter && !inQuotes) {
                cells.push(value.trim());
                value = "";
                continue;
            }
            value += char;
        }
        cells.push(value.trim());
        return cells;
    }

    function sanitizeFileName(value) {
        return (value || "document")
            .toLowerCase()
            .replace(/[^a-z0-9-_]+/gi, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "") || "document";
    }

    async function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }
        const hidden = document.createElement("textarea");
        hidden.value = text;
        hidden.setAttribute("readonly", "");
        hidden.style.position = "absolute";
        hidden.style.left = "-9999px";
        document.body.appendChild(hidden);
        hidden.select();
        document.execCommand("copy");
        hidden.remove();
    }

    function getCodeLanguage(pre) {
        const code = pre.querySelector("code");
        const classes = code ? Array.from(code.classList) : [];
        const langClass = classes.find((c) => c.startsWith("language-"));
        return langClass ? langClass.replace("language-", "") : "txt";
    }

    function enhanceCodeBlocks(path) {
        const blocks = Array.from(renderArea.querySelectorAll("pre"));
        const docStem = sanitizeFileName(formatDocLabel(path));

        blocks.forEach((pre, index) => {
            const codeText = pre.textContent || "";
            if (!codeText.trim()) {
                return;
            }

            const wrapper = document.createElement("div");
            wrapper.className = "code-block-wrap";
            pre.parentNode.insertBefore(wrapper, pre);
            wrapper.appendChild(pre);

            const actions = document.createElement("div");
            actions.className = "code-actions";
            actions.setAttribute("role", "group");
            actions.setAttribute("aria-label", "Actions du bloc de code");

            const copyBtn = document.createElement("button");
            copyBtn.type = "button";
            copyBtn.className = "btn-secondary code-action-btn";
            copyBtn.id = `code-copy-${index + 1}`;
            copyBtn.name = `code-copy-${index + 1}`;
            copyBtn.innerHTML = '<i data-lucide="copy"></i>Copier';
            copyBtn.setAttribute("aria-label", `Copier le bloc de code ${index + 1}`);

            const downloadBtn = document.createElement("button");
            downloadBtn.type = "button";
            downloadBtn.className = "btn-secondary code-action-btn";
            downloadBtn.id = `code-download-${index + 1}`;
            downloadBtn.name = `code-download-${index + 1}`;
            downloadBtn.innerHTML = '<i data-lucide="download"></i>Télécharger';
            downloadBtn.setAttribute("aria-label", `Télécharger le bloc de code ${index + 1}`);

            copyBtn.addEventListener("click", async () => {
                try {
                    await copyText(codeText);
                    copyBtn.innerHTML = '<i data-lucide="check"></i>Copié';
                    refreshIcons(copyBtn);
                    setTimeout(() => {
                        copyBtn.innerHTML = '<i data-lucide="copy"></i>Copier';
                        refreshIcons(copyBtn);
                    }, 1600);
                } catch {
                    copyBtn.innerHTML = '<i data-lucide="x"></i>Échec';
                    refreshIcons(copyBtn);
                }
            });

            downloadBtn.addEventListener("click", () => {
                const lang = sanitizeFileName(getCodeLanguage(pre));
                const fileName = `${docStem}-bloc-${index + 1}.${lang || "txt"}`;
                const blob = new Blob([codeText], { type: "text/plain;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
            });

            actions.appendChild(copyBtn);
            actions.appendChild(downloadBtn);
            wrapper.appendChild(actions);
        });
    }

    // Highlight.js (~125 Ko) n'est chargé qu'à la demande, la première
    // fois qu'un document contenant des blocs de code est ouvert, au lieu
    // d'être téléchargé à chaque visite même pour un simple TSV.
    let hljsPromise = null;

    function loadHighlightJs() {
        if (window.hljs) {
            return Promise.resolve();
        }
        if (!hljsPromise) {
            const loadScript = (src) => new Promise((resolve, reject) => {
                const script = document.createElement("script");
                script.src = src;
                script.onload = resolve;
                script.onerror = reject;
                document.head.appendChild(script);
            });
            hljsPromise = loadScript("https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.10.0/highlight.min.js")
                .then(() => loadScript("https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.10.0/languages/http.min.js"))
                .catch(() => {
                    // CDN injoignable : le code reste affiché sans couleurs,
                    // et un prochain document pourra retenter le chargement.
                    hljsPromise = null;
                });
        }
        return hljsPromise;
    }

    async function highlightCodeBlocks() {
        const codeNodes = Array.from(renderArea.querySelectorAll("pre code:not([data-highlighted])"));
        if (!codeNodes.length) {
            return;
        }
        await loadHighlightJs();
        if (!window.hljs) {
            return;
        }
        codeNodes.forEach((node) => {
            // Le nœud a pu être remplacé entre-temps (autre document ouvert).
            if (node.isConnected && !node.dataset.highlighted) {
                hljs.highlightElement(node);
            }
        });
    }

    function enhanceTables() {
        const tables = Array.from(renderArea.querySelectorAll("table"));
        tables.forEach((table) => {
            if (table.parentElement && table.parentElement.classList.contains("table-scroll")) {
                return;
            }
            const wrapper = document.createElement("div");
            wrapper.className = "table-scroll";
            table.parentNode.insertBefore(wrapper, table);
            wrapper.appendChild(table);
        });
    }

    function renderCsvTable(raw, forcedDelimiter) {
        const rows = raw.split(/\r?\n/).filter((line) => line.trim().length);
        if (!rows.length) {
            return "<p>Fichier vide.</p>";
        }
        const firstLine = rows[0] || "";
        const commaCount = (firstLine.match(/,/g) || []).length;
        const semicolonCount = (firstLine.match(/;/g) || []).length;
        const tabCount = (firstLine.match(/\t/g) || []).length;
        const delimiter = forcedDelimiter
            || (semicolonCount > commaCount && semicolonCount >= tabCount ? ";" : tabCount > commaCount ? "\t" : ",");
        const parsedRows = rows.map((line) => parseCsvLine(line, delimiter));
        const headers = parsedRows[0];
        const bodyRows = parsedRows.slice(1);
        const headHtml = `<thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>`;
        const bodyHtml = `<tbody>${bodyRows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody>`;
        return `<table>${headHtml}${bodyHtml}</table>`;
    }

    function renderEmptyFileMessage(ext) {
        if (ext === "csv") {
            return "<p>Fichier CSV vide.</p>";
        }
        if (ext === "tsv") {
            return "<p>Fichier TSV vide.</p>";
        }
        if (ext === "md") {
            return "<p>Fichier Markdown vide.</p>";
        }
        if (ext === "txt") {
            return "<p>Fichier texte vide.</p>";
        }
        return "<p>Fichier vide.</p>";
    }

    function closeActiveDocument(options = {}) {
        const { persistClosed = true, updateHistory = true, historyMode = "push" } = options;
        activePath = "";
        updateActiveTreeItem();
        docTitle.textContent = "Aucun document";
        createStatus("empty-state", "Document fermé", "Sélectionnez un document dans l'onglet Documents.");
        originalMarkdownContent = renderArea.innerHTML;
        
        applyAccessibilitySettings();

        if (closeDocumentButton) {
            closeDocumentButton.hidden = true;
        }

        if (persistClosed) {
            persistLastDoc(CLOSED_DOC_SENTINEL);
        }

        if (updateHistory) {
            clearDocumentRoute(historyMode);
        }
    }

    // Jeton anti-course : si l'utilisateur clique vite sur plusieurs
    // documents, seul le dernier demandé doit s'afficher, même si un
    // téléchargement précédent se termine après lui.
    let loadToken = 0;

    async function loadDocument(path, options = {}) {
        const { updateHistory = true, historyMode = "push", section = "" } = options;
        const safePath = sanitizePath(path);
        const ext = getFileExtension(safePath);
        const token = ++loadToken;
        activePath = safePath;

        updateActiveTreeItem();
        renderLoading("Chargement du document...");

        try {
            const payload = await fetchDocumentText(safePath);
            if (token !== loadToken) {
                return;
            }
            renderArea.className = `markdown-render format-${ext || "plain"}`;

            if (!payload.trim()) {
                renderArea.innerHTML = renderEmptyFileMessage(ext);
            } else if (ext === "md" && window.marked && window.DOMPurify) {
                const rendered = marked.parse(payload);
                const sanitized = DOMPurify.sanitize(rendered, {
                    USE_PROFILES: { html: true }
                });
                renderArea.innerHTML = sanitized;
                normalizeAnchors();
                enhanceExternalLinks();
                enhanceImages();
            } else if (ext === "md") {
                // marked ou DOMPurify injoignable (CDN en panne) : on affiche
                // le Markdown en texte brut échappé plutôt que rien du tout,
                // et sans jamais injecter de HTML non sanitisé.
                renderArea.innerHTML = `<pre>${escapeHtml(payload)}</pre>`;
            } else if (ext === "csv" || ext === "tsv") {
                renderArea.innerHTML = renderCsvTable(payload, ext === "tsv" ? "\t" : "");
            } else {
                renderArea.innerHTML = `<pre>${escapeHtml(payload)}</pre>`;
            }

            enhanceTables();
            // Attendre le surlignage (chargement CDN à la demande) avant de
            // capturer le HTML d'origine ci-dessous, sinon les nœuds de
            // code sont remplacés entre-temps et le surlignage est perdu.
            await highlightCodeBlocks();
            if (token !== loadToken) {
                return;
            }
            enhanceCodeBlocks(safePath);

            docTitle.textContent = formatDocLabel(safePath);
            persistLastDoc(safePath);

            refreshIcons(renderArea);

            originalMarkdownContent = renderArea.innerHTML;
            lastColoringKey = null;
            applyAccessibilitySettings();

            if (closeDocumentButton) {
                closeDocumentButton.hidden = false;
            }

            if (updateHistory) {
                applyDocumentRoute(safePath, section, historyMode);
            }

            if (section) {
                setTimeout(() => scrollToSection(section), 0);
            } else if (hasConsent) {
                setTimeout(() => {
                    const scrollData = localStorage.getItem(SCROLL_POSITION_KEY);
                    if (scrollData) {
                        try {
                            const { path, position } = JSON.parse(scrollData);
                            if (path === safePath) {
                                renderArea.parentElement.scrollTop = position;
                            }
                        } catch (e) {
                        }
                    }
                }, 0);
            }
        } catch (error) {
            if (token !== loadToken) {
                return;
            }
            docTitle.textContent = "Document indisponible";
            const isNotFound = error && error.status === 404;
            createStatus(
                "error-state",
                isNotFound ? "404 - Fichier introuvable" : "Chargement impossible",
                isNotFound
                    ? `Le document ${safePath} n'existe pas ou a été déplacé.`
                    : `Le document ${safePath} n'a pas pu être chargé (réseau indisponible ?).`
            );
            const retryButton = document.createElement("button");
            retryButton.type = "button";
            retryButton.className = "btn-primary";
            retryButton.textContent = "Réessayer";
            retryButton.addEventListener("click", () => loadDocument(safePath, options));
            const statusBox = renderArea.querySelector(".error-state");
            if (statusBox) {
                statusBox.appendChild(retryButton);
            }
        }
    }

    function initializeConsent() {
        const consent = getStoredConsent();
        hasConsent = consent === "accepted";
        if (consent !== "accepted" && consent !== "denied") {
            consentBanner.hidden = false;
        }

        consentAllow.addEventListener("click", () => {
            localStorage.setItem(CONSENT_KEY, "accepted");
            hasConsent = true;
            consentBanner.hidden = true;
            localStorage.setItem(THEME_KEY, currentThemeMode);
            localStorage.setItem(SIDEBAR_COLLAPSED_KEY, isDesktopSidebarCollapsed ? "1" : "0");
        });

        consentDeny.addEventListener("click", () => {
            localStorage.setItem(CONSENT_KEY, "denied");
            hasConsent = false;
            removePersistedData();
            consentBanner.hidden = true;
        });
    }

    function initializeTheme() {
        const storedTheme = hasConsent ? localStorage.getItem(THEME_KEY) : null;
        currentThemeMode = (storedTheme === "light" || storedTheme === "dark" || storedTheme === "system") ? storedTheme : "system";
        applyTheme(currentThemeMode);
        syncThemeButton();

        themeCycle.addEventListener("click", () => {
            const idx = THEME_MODES.indexOf(currentThemeMode);
            currentThemeMode = THEME_MODES[(idx + 1) % THEME_MODES.length];
            applyTheme(currentThemeMode);
            if (hasConsent) {
                localStorage.setItem(THEME_KEY, currentThemeMode);
            }
            syncThemeButton();
        });
    }

    function initializeEvents() {
        menuToggle.addEventListener("click", () => {
            appShell.classList.add("sidebar-open");
            mobileDim.classList.add("visible");
            menuToggle.setAttribute("aria-expanded", "true");
            if (hasConsent) {
                localStorage.setItem(MENU_OPEN_KEY, "1");
            }
        });

        if (closeMenuButton) {
            closeMenuButton.addEventListener("click", () => {
                appShell.classList.remove("sidebar-open");
                mobileDim.classList.remove("visible");
                menuToggle.setAttribute("aria-expanded", "false");
                if (hasConsent) {
                    localStorage.setItem(MENU_OPEN_KEY, "0");
                }
            });
        }

        mobileDim.addEventListener("click", () => {
            appShell.classList.remove("sidebar-open");
            mobileDim.classList.remove("visible");
            if (hasConsent) {
                localStorage.setItem(MENU_OPEN_KEY, "0");
            }
        });

        sidebarToggle.addEventListener("click", () => {
            isDesktopSidebarCollapsed = !isDesktopSidebarCollapsed;
            applyDesktopSidebarState();
            if (hasConsent) {
                localStorage.setItem(SIDEBAR_COLLAPSED_KEY, isDesktopSidebarCollapsed ? "1" : "0");
            }
        });

        sidebarResizer.addEventListener("pointerdown", (event) => {
            if (isDesktopSidebarCollapsed) {
                return;
            }
            isResizingSidebar = true;
            appShell.classList.add("resizing");
            sidebarResizer.setPointerCapture(event.pointerId);
            event.preventDefault();
        });

        sidebarResizer.addEventListener("pointermove", (event) => {
            if (!isResizingSidebar) {
                return;
            }
            const shellRect = appShell.getBoundingClientRect();
            const proposedWidth = event.clientX - shellRect.left;
            // Pas d'écriture localStorage à chaque pixel du glisser :
            // la sauvegarde se fait au pointerup.
            setSidebarWidth(proposedWidth, false);
        });

        sidebarResizer.addEventListener("pointerup", (event) => {
            if (!isResizingSidebar) {
                return;
            }
            isResizingSidebar = false;
            appShell.classList.remove("resizing");
            sidebarResizer.releasePointerCapture(event.pointerId);
            const finalWidth = parseInt(appShell.style.getPropertyValue("--sidebar-width")) || 0;
            if (finalWidth > 0) {
                setSidebarWidth(finalWidth, true);
            }
        });

        openLegal.addEventListener("click", () => openLegalModal("legal"));
        openPrivacy.addEventListener("click", () => openLegalModal("privacy"));
        openAccessibility.addEventListener("click", () => openLegalModal("accessibility"));
        openCookies.addEventListener("click", () => openLegalModal("cookies"));
        openLegalHub.addEventListener("click", () => openLegalModal("legal-hub"));
        closeLegal.addEventListener("click", closeLegalModal);
        [openLegal, openPrivacy, openAccessibility, openCookies, openLegalHub].forEach((button) => {
            button.addEventListener("click", () => {
                document.body.style.overflow = "hidden";
            });
        });
        legalModal.addEventListener("click", (event) => {
            if (event.target === legalModal) {
                closeLegalModal();
            }
        });

        eraseLocalData.addEventListener("click", () => {
            removePersistedData();
            hasConsent = false;
            localStorage.setItem(CONSENT_KEY, "denied");
            currentThemeMode = "system";
            applyTheme("system");
            syncThemeButton();
            closeLegalModal();
            consentBanner.hidden = false;
        });

        window.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                appShell.classList.remove("sidebar-open");
                mobileDim.classList.remove("visible");
                closeLegalModal();
            }
        });

        if (closeDocumentButton) {
            closeDocumentButton.addEventListener("click", () => {
                closeActiveDocument();
            });
        }

        document.addEventListener("click", (event) => {
            if (window.innerWidth > 980 || !appShell.classList.contains("sidebar-open")) {
                return;
            }
            if (!legalModal.hidden) {
                return;
            }
            const target = event.target;
            if (!(target instanceof Element)) {
                return;
            }
            if (sidebar.contains(target) || menuToggle.contains(target)) {
                return;
            }
            appShell.classList.remove("sidebar-open");
            mobileDim.classList.remove("visible");
        }, true);

        let resizeRaf = null;
        window.addEventListener("resize", () => {
            if (resizeRaf) {
                return;
            }
            resizeRaf = requestAnimationFrame(() => {
                resizeRaf = null;
                if (window.innerWidth > 980) {
                    appShell.classList.remove("sidebar-open");
                    mobileDim.classList.remove("visible");
                    menuToggle.setAttribute("aria-expanded", "false");
                }
                applyDesktopSidebarState();
                // Recalculer les limites du sidebar lors du redimensionnement de la fenêtre
                const currentWidth = parseInt(appShell.style.getPropertyValue("--sidebar-width")) || 0;
                if (currentWidth > 0) {
                    setSidebarWidth(currentWidth, false);
                }
            });
        });

        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
            if (currentThemeMode === "system") {
                syncCodeTheme();
            }
        });

        window.addEventListener("popstate", async () => {
            const resolved = resolveDocumentFromLocation(allFiles);
            if (resolved && resolved.path) {
                if (resolved.path === activePath) {
                    scrollToSection(resolved.section);
                    applyDocumentRoute(activePath, resolved.section, "replace");
                } else {
                    await loadDocument(resolved.path, { updateHistory: false, section: resolved.section });
                    applyDocumentRoute(resolved.path, resolved.section, "replace");
                }
                return;
            }
            closeActiveDocument({ persistClosed: false, updateHistory: false });
        });

        // Sauvegarder la position du scroll quand on scroll dans le contenu
        const viewerWrap = document.querySelector(".viewer-wrap");
        if (viewerWrap) {
            viewerWrap.addEventListener("scroll", () => {
                // Debounce pour ne pas sauvegarder à chaque événement de scroll
                clearTimeout(scrollSaveTimeout);
                scrollSaveTimeout = setTimeout(() => {
                    if (hasConsent && activePath) {
                        localStorage.setItem(SCROLL_POSITION_KEY, JSON.stringify({
                            path: activePath,
                            position: viewerWrap.scrollTop
                        }));
                    }
                }, 500);
            }, { passive: true });
        }
    }

    async function initializeApp() {
        initializeConsent();
        initializeTheme();
        syncCodeTheme();
        loadAccessibilitySettings();
        if (hasConsent) {
            const storedWidth = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
            if (!Number.isNaN(storedWidth) && storedWidth > 0) {
                setSidebarWidth(storedWidth);
            }
            isDesktopSidebarCollapsed = localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
            
            const isMenuOpen = localStorage.getItem(MENU_OPEN_KEY) === "1";
            if (isMenuOpen) {
                appShell.classList.add("sidebar-open");
                mobileDim.classList.add("visible");
            }
        }
        applyDesktopSidebarState();
        initializeEvents();
        copyright.textContent = `© ${new Date().getFullYear()} Bryan - Documentation Viewer.`;

        renderLoading("Détection des documents...");
        allFiles = await discoverMarkdownFiles();
        renderTree(allFiles);

        if (!allFiles.length) {
            docTitle.textContent = "Aucun document";
            createStatus("empty-state", "Aucun document trouvé", "Placez des fichiers .md, .txt, .csv ou .tsv dans les dossiers scannés : racine (./), Cours/ ou ClubRadio Mauléon/.");
            return;
        }

        const resolved = resolveDocumentFromLocation(allFiles);
        const storedLastDoc = readStoredLastDoc();
        const defaultDoc = getDefaultDocument(allFiles);

        if (resolved && resolved.path) {
            await loadDocument(resolved.path, { historyMode: "replace", section: resolved.section });
            return;
        }

        if (storedLastDoc && storedLastDoc !== CLOSED_DOC_SENTINEL && allFiles.includes(storedLastDoc)) {
            await loadDocument(storedLastDoc, { historyMode: "replace" });
            return;
        }

        if (defaultDoc) {
            await loadDocument(defaultDoc, { historyMode: "replace" });
            return;
        }

        closeActiveDocument({ persistClosed: false, updateHistory: false });
    }

    // ====== ACCESSIBILITY MENU ======
    const ACCESSIBILITY_KEY = "md_reader_accessibility_v1";
    const resetAccessibilityBtn = document.getElementById("reset-accessibility");

    // All accessibility controls
    const accessibilityControls = {
        fontFamily: document.getElementById("font-family"),
        fontSize: document.getElementById("font-size"),
        lineHeight: document.getElementById("line-height"),
        letterSpacing: document.getElementById("letter-spacing"),
        wordSpacing: document.getElementById("word-spacing"),
        brightness: document.getElementById("brightness"),
        monochrome: document.getElementById("monochrome"),
        readingMask: document.getElementById("reading-mask"),
        maskOpacity: document.getElementById("mask-opacity"),
        maskHeight: document.getElementById("mask-height"),
        silentLetters: document.getElementById("silent-letters")
    };

    // Range value displays
    const rangeDisplays = {
        fontSize: document.getElementById("font-size-value"),
        lineHeight: document.getElementById("line-height-value"),
        letterSpacing: document.getElementById("letter-spacing-value"),
        wordSpacing: document.getElementById("word-spacing-value"),
        brightness: document.getElementById("brightness-value"),
        maskOpacity: document.getElementById("mask-opacity-value"),
        maskHeight: document.getElementById("mask-height-value")
    };

    // Range buttons
    const rangeButtons = {
        fontSizeMinus: document.getElementById("font-size-minus"),
        fontSizePlus: document.getElementById("font-size-plus"),
        lineHeightMinus: document.getElementById("line-height-minus"),
        lineHeightPlus: document.getElementById("line-height-plus"),
        letterSpacingMinus: document.getElementById("letter-spacing-minus"),
        letterSpacingPlus: document.getElementById("letter-spacing-plus"),
        wordSpacingMinus: document.getElementById("word-spacing-minus"),
        wordSpacingPlus: document.getElementById("word-spacing-plus"),
        brightnessMinus: document.getElementById("brightness-minus"),
        brightnessPlus: document.getElementById("brightness-plus"),
        maskOpacityMinus: document.getElementById("mask-opacity-minus"),
        maskOpacityPlus: document.getElementById("mask-opacity-plus"),
        maskHeightMinus: document.getElementById("mask-height-minus"),
        maskHeightPlus: document.getElementById("mask-height-plus")
    };

    function updateRangeDisplay(control, display) {
        const value = parseInt(control.value);
        display.textContent = value + "%";
    }

    // Sauvegarde du contenu original pour la colorisation
    let originalMarkdownContent = null;

    // Syllabation française correcte
    function splitIntoSyllables(word) {
        if (word.length <= 2) return [word];
        
        const vowels = 'aeiouyàâäãáàéèêëïîôöœùûüœæ';
        const consonants = 'bcdfghjklmnpqrstvwxz';
        const inseparablePairs = ['br', 'cr', 'dr', 'fr', 'gr', 'pr', 'tr', 'bl', 'cl', 'fl', 'gl', 'pl', 'vr', 'ch', 'gn'];
        
        const lower = word.toLowerCase();
        const syllables = [];
        let current = '';
        let lastWasVowel = false;
        
        for (let i = 0; i < word.length; i++) {
            const char = lower[i];
            const isVowel = vowels.includes(char);
            const nextChar = i + 1 < word.length ? lower[i + 1] : '';
            const nextNextChar = i + 2 < word.length ? lower[i + 2] : '';
            
            current += word[i];
            
            // Coupure après une voyelle si:
            if (isVowel && i < word.length - 1) {
                const nextTwoChars = (char + nextChar + nextNextChar).toLowerCase();
                
                // Deux voyelles consécutives
                if (vowels.includes(nextChar)) {
                    syllables.push(current);
                    current = '';
                    lastWasVowel = true;
                    continue;
                }
                
                // Voyelle + consonne + voyelle
                if (!vowels.includes(nextChar) && i + 2 < word.length && vowels.includes(nextNextChar)) {
                    const twoConsonants = nextChar + nextNextChar;
                    
                    // Si groupe inséparable: pas de coupure
                    if (inseparablePairs.includes(twoConsonants.toLowerCase())) {
                        lastWasVowel = true;
                        continue;
                    }
                    
                    // Sinon: coupure avant la consonne
                    syllables.push(current);
                    current = '';
                    lastWasVowel = false;
                    continue;
                }
                
                // Dernière syllabe
                if (i === word.length - 2) {
                    lastWasVowel = true;
                    continue;
                }
            }
            
            lastWasVowel = isVowel;
        }
        
        if (current) syllables.push(current);
        return syllables.length > 0 ? syllables : [word];
    }

    function restoreOriginalMarkdownContent() {
        if (originalMarkdownContent !== null) {
            renderArea.innerHTML = originalMarkdownContent;
        }
    }

    function detectSilentSuffixStart(word) {
        if (!word || word.length < 3 || /^[A-Z0-9]+$/.test(word)) {
            return null;
        }

        const lowered = word.toLowerCase();
        if (lowered.endsWith("ent") && lowered.length >= 5) {
            return word.length - 3;
        }

        const commonSilentEndings = ["e", "es", "s", "t", "d", "x", "p"];
        for (const ending of commonSilentEndings) {
            if (lowered.endsWith(ending) && lowered.length > ending.length + 1) {
                return word.length - ending.length;
            }
        }

        return null;
    }

    function createTextFragmentWithSilentSuffix(text, silentStart) {
        const fragment = document.createDocumentFragment();
        if (silentStart === null || silentStart < 0 || silentStart >= text.length) {
            fragment.appendChild(document.createTextNode(text));
            return fragment;
        }

        if (silentStart > 0) {
            fragment.appendChild(document.createTextNode(text.slice(0, silentStart)));
        }

        const silent = document.createElement("span");
        silent.className = "silent-letter";
        silent.textContent = text.slice(silentStart);
        fragment.appendChild(silent);
        return fragment;
    }

    function splitTokenParts(token) {
        const match = token.match(/^([^\p{L}\p{N}'’-]*)([\p{L}\p{N}][\p{L}\p{N}'’-]*)([^\p{L}\p{N}'’-]*)$/u);
        if (!match) {
            return null;
        }

        return {
            prefix: match[1],
            core: match[2],
            suffix: match[3]
        };
    }

    function shouldSkipTextNode(node) {
        if (!node || !node.parentElement) {
            return true;
        }
        const tag = node.parentElement.tagName;
        return ["SCRIPT", "STYLE", "PRE", "CODE", "TEXTAREA"].includes(tag);
    }

    // Dernière colorisation appliquée : permet de ne re-rendre le document
    // que si le mode change vraiment. Avant, chaque mouvement de curseur
    // (taille, luminosité...) restaurait tout le HTML du document et
    // reparcourait chaque nœud texte, en détruisant au passage les
    // écouteurs des boutons Copier/Télécharger des blocs de code.
    let lastColoringKey = null;

    function applyLireCouleurColoring() {
        if (originalMarkdownContent === null) {
            return;
        }

        const coloringMode = document.querySelector('input[name="coloring-mode"]:checked')?.value || "none";
        const applySilentLetters = accessibilityControls.silentLetters.checked;
        const coloringKey = `${coloringMode}|${applySilentLetters}|${originalMarkdownContent.length}|${activePath}`;
        if (coloringKey === lastColoringKey) {
            return;
        }
        lastColoringKey = coloringKey;

        restoreOriginalMarkdownContent();

        if (coloringMode === "none" && !applySilentLetters) {
            return;
        }

        const walker = document.createTreeWalker(renderArea, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.nodeValue || !node.nodeValue.trim() || shouldSkipTextNode(node)) {
                continue;
            }
            textNodes.push(node);
        }

        let wordIndex = 0;

        textNodes.forEach((node) => {
            const value = node.nodeValue || "";
            const tokens = value.split(/(\s+)/);
            const fragment = document.createDocumentFragment();

            tokens.forEach((token) => {
                if (!token) {
                    return;
                }
                if (/^\s+$/u.test(token)) {
                    fragment.appendChild(document.createTextNode(token));
                    return;
                }

                const parts = splitTokenParts(token);
                if (!parts) {
                    fragment.appendChild(document.createTextNode(token));
                    return;
                }

                const { prefix, core, suffix } = parts;
                const silentStart = applySilentLetters ? detectSilentSuffixStart(core) : null;

                if (prefix) {
                    fragment.appendChild(document.createTextNode(prefix));
                }

                if (coloringMode === "words") {
                    const wordSpan = document.createElement("span");
                    wordSpan.className = "word";
                    wordSpan.dataset.wordIndex = String(wordIndex);
                    wordSpan.appendChild(createTextFragmentWithSilentSuffix(core, silentStart));
                    fragment.appendChild(wordSpan);
                    wordIndex += 1;
                } else if (coloringMode === "syllables") {
                    const syllables = splitIntoSyllables(core);
                    let offset = 0;
                    syllables.forEach((syllable, index) => {
                        const syllableSpan = document.createElement("span");
                        syllableSpan.className = `syllable ${index % 2 === 0 ? "syllable-alt-a" : "syllable-alt-b"}`;
                        const localSilentStart = silentStart === null ? null : silentStart - offset;
                        syllableSpan.appendChild(createTextFragmentWithSilentSuffix(syllable, localSilentStart));
                        fragment.appendChild(syllableSpan);
                        offset += syllable.length;
                    });
                    wordIndex += 1;
                } else {
                    fragment.appendChild(createTextFragmentWithSilentSuffix(core, silentStart));
                    wordIndex += 1;
                }

                if (suffix) {
                    fragment.appendChild(document.createTextNode(suffix));
                }
            });

            node.replaceWith(fragment);
        });
    }

    function applyAccessibilitySettings() {
        const body = document.body;
        const root = document.documentElement;
        
        // Font family - appliqué au body et tous les enfants avec !important
        body.classList.remove("accessibility-font-opendyslexic", "accessibility-font-lexend", "accessibility-font-arial");
        
        if (accessibilityControls.fontFamily.value === "opendyslexic") {
            body.classList.add("accessibility-font-opendyslexic");
        } else if (accessibilityControls.fontFamily.value === "lexend") {
            body.classList.add("accessibility-font-lexend");
        } else if (accessibilityControls.fontFamily.value === "arial") {
            body.classList.add("accessibility-font-arial");
        }

        // Font size - utilise variable CSS pour s'appliquer à TOUS les éléments
        const fontSizeVal = parseInt(accessibilityControls.fontSize.value);
        const fontSizeMultiplier = 1 + (fontSizeVal / 200);
        root.style.setProperty('--accessibility-font-size', fontSizeMultiplier);

        // Line height - utilise variable CSS
        const lineHeightVal = parseInt(accessibilityControls.lineHeight.value);
        const lineHeightMultiplier = 1 + (lineHeightVal / 150);
        root.style.setProperty('--accessibility-line-height', lineHeightMultiplier);

        // Letter spacing - utilise variable CSS
        const letterSpacingVal = parseInt(accessibilityControls.letterSpacing.value);
        root.style.setProperty('--accessibility-letter-spacing', (letterSpacingVal / 20) + "px");

        // Word spacing - utilise variable CSS
        const wordSpacingVal = parseInt(accessibilityControls.wordSpacing.value);
        root.style.setProperty('--accessibility-word-spacing', (wordSpacingVal / 15) + "px");

        // Reading mask customization
        const maskOpacityVal = parseInt(accessibilityControls.maskOpacity.value);
        const maskHeightVal = parseInt(accessibilityControls.maskHeight.value);
        root.style.setProperty('--reading-mask-opacity', `${maskOpacityVal / 100}`);
        root.style.setProperty('--reading-mask-height', `${maskHeightVal}%`);

        // Brightness/monochrome - appliqué au body
        const brightnessVal = parseInt(accessibilityControls.brightness.value);
        const activeFilters = [`brightness(${100 + brightnessVal}%)`];
        if (accessibilityControls.monochrome.checked) {
            activeFilters.push("grayscale(100%)");
        }
        body.style.filter = activeFilters.join(" ");

        // Classes d'accessibilité appliquées au body pour affecter tout
        // Monochrome
        if (accessibilityControls.monochrome.checked) {
            body.classList.add("accessibility-monochrome");
        } else {
            body.classList.remove("accessibility-monochrome");
        }

        // Reading mask
        if (accessibilityControls.readingMask.checked) {
            body.classList.add("accessibility-reading-mask");
        } else {
            body.classList.remove("accessibility-reading-mask");
        }

        // Syllable/Word colors - radio group
        const coloringMode = document.querySelector('input[name="coloring-mode"]:checked')?.value || "none";
        body.classList.remove("accessibility-syllable-colors", "accessibility-alternate-words");
        
        if (coloringMode === "syllables") {
            body.classList.add("accessibility-syllable-colors");
        } else if (coloringMode === "words") {
            body.classList.add("accessibility-alternate-words");
        }

        // Silent letters
        if (accessibilityControls.silentLetters.checked) {
            body.classList.add("accessibility-silent-letters");
        } else {
            body.classList.remove("accessibility-silent-letters");
        }

        // Applique la colorisation/lettres muettes sans casser le HTML existant
        applyLireCouleurColoring();
    }

    function loadAccessibilitySettings() {
        const storage = hasConsent ? localStorage : sessionStorage;
        const saved = storage.getItem(ACCESSIBILITY_KEY);
        if (saved) {
            const settings = JSON.parse(saved);
            
            // Update controls
            for (const [key, control] of Object.entries(accessibilityControls)) {
                if (control instanceof HTMLElement) {
                    if (control.type === "checkbox") {
                        control.checked = settings[key] || false;
                    } else if (control.type === "range") {
                        control.value = settings[key] || control.value;
                    } else if (control.tagName === "SELECT") {
                        control.value = settings[key] || "default";
                    }
                }
            }

            // Update displays
            updateRangeDisplay(accessibilityControls.fontSize, rangeDisplays.fontSize);
            updateRangeDisplay(accessibilityControls.lineHeight, rangeDisplays.lineHeight);
            updateRangeDisplay(accessibilityControls.letterSpacing, rangeDisplays.letterSpacing);
            updateRangeDisplay(accessibilityControls.wordSpacing, rangeDisplays.wordSpacing);
            updateRangeDisplay(accessibilityControls.brightness, rangeDisplays.brightness);
            updateRangeDisplay(accessibilityControls.maskOpacity, rangeDisplays.maskOpacity);
            updateRangeDisplay(accessibilityControls.maskHeight, rangeDisplays.maskHeight);

            // Restore coloring mode (radio group)
            if (settings.coloringMode) {
                const radio = document.querySelector(`input[name="coloring-mode"][value="${settings.coloringMode}"]`);
                if (radio) radio.checked = true;
            }

            // Appliquer et initialiser les variables CSS
            applyAccessibilitySettings();
        }
    }

    let saveAccessibilityTimeout;
    function saveAccessibilitySettingsDebounced() {
        clearTimeout(saveAccessibilityTimeout);
        saveAccessibilityTimeout = setTimeout(saveAccessibilitySettings, 300);
    }

    function saveAccessibilitySettings() {
        const storage = hasConsent ? localStorage : sessionStorage;
        const settings = {};
        for (const [key, control] of Object.entries(accessibilityControls)) {
            if (control instanceof HTMLElement) {
                if (control.type === "checkbox") {
                    settings[key] = control.checked;
                } else {
                    settings[key] = control.value;
                }
            }
        }

        // Save coloring mode separately (radio group)
        const coloringMode = document.querySelector('input[name="coloring-mode"]:checked');
        if (coloringMode) {
            settings.coloringMode = coloringMode.value;
        }

        storage.setItem(ACCESSIBILITY_KEY, JSON.stringify(settings));
    }

    function clearAccessibilitySettingsStorage() {
        localStorage.removeItem(ACCESSIBILITY_KEY);
        sessionStorage.removeItem(ACCESSIBILITY_KEY);
    }

    function resetAccessibilitySettings() {
        const root = document.documentElement;

        // Reset all controls to defaults
        accessibilityControls.fontFamily.value = "default";
        accessibilityControls.fontSize.value = 0;
        accessibilityControls.lineHeight.value = 0;
        accessibilityControls.letterSpacing.value = 0;
        accessibilityControls.wordSpacing.value = 0;
        accessibilityControls.brightness.value = 0;
        accessibilityControls.maskOpacity.value = 40;
        accessibilityControls.maskHeight.value = 40;
        
        Object.values(accessibilityControls).forEach(control => {
            if (control.type === "checkbox") {
                control.checked = false;
            }
        });

        // Reset coloring mode to "none"
        const noneRadio = document.querySelector('input[name="coloring-mode"][value="none"]');
        if (noneRadio) noneRadio.checked = true;

        // Force reset des variables CSS personnalisées
        root.style.setProperty('--accessibility-font-size', 1);
        root.style.setProperty('--accessibility-line-height', 1);
        root.style.setProperty('--accessibility-letter-spacing', '0px');
        root.style.setProperty('--accessibility-word-spacing', '0px');
        root.style.setProperty('--reading-mask-opacity', '0.4');
        root.style.setProperty('--reading-mask-height', '40%');

        // Update displays
        updateRangeDisplay(accessibilityControls.fontSize, rangeDisplays.fontSize);
        updateRangeDisplay(accessibilityControls.lineHeight, rangeDisplays.lineHeight);
        updateRangeDisplay(accessibilityControls.letterSpacing, rangeDisplays.letterSpacing);
        updateRangeDisplay(accessibilityControls.wordSpacing, rangeDisplays.wordSpacing);
        updateRangeDisplay(accessibilityControls.brightness, rangeDisplays.brightness);
        updateRangeDisplay(accessibilityControls.maskOpacity, rangeDisplays.maskOpacity);
        updateRangeDisplay(accessibilityControls.maskHeight, rangeDisplays.maskHeight);

        applyAccessibilitySettings();
        clearAccessibilitySettingsStorage();
    }

    // Event listeners
    sidebarTabButtons.forEach((button) => {
        button.addEventListener("click", () => {
            setSidebarTab(button.dataset.sidebarTab || "docs");
        });
    });

    resetAccessibilityBtn.addEventListener("click", () => {
        resetAccessibilitySettings();
    });

    // Range value updates - applique IMMÉDIATEMENT et sauvegarde
    ["fontSize", "lineHeight", "letterSpacing", "wordSpacing", "brightness", "maskOpacity", "maskHeight"].forEach(key => {
        accessibilityControls[key].addEventListener("input", (e) => {
            updateRangeDisplay(e.target, rangeDisplays[key]);
            applyAccessibilitySettings();
            saveAccessibilitySettingsDebounced();  // Sauvegarde automatique débouncée
        });
    });

    // Range buttons
    Object.entries(rangeButtons).forEach(([key, button]) => {
        button.addEventListener("click", () => {
            let control = null;
            let increment = 1;

            if (key.includes("fontSize")) {
                control = accessibilityControls.fontSize;
                increment = 1;
            } else if (key.includes("lineHeight")) {
                control = accessibilityControls.lineHeight;
                increment = 1;
            } else if (key.includes("letterSpacing")) {
                control = accessibilityControls.letterSpacing;
                increment = 1;
            } else if (key.includes("wordSpacing")) {
                control = accessibilityControls.wordSpacing;
                increment = 1;
            } else if (key.includes("brightness")) {
                control = accessibilityControls.brightness;
                increment = 1;
            } else if (key.includes("maskOpacity")) {
                control = accessibilityControls.maskOpacity;
                increment = 5;
            } else if (key.includes("maskHeight")) {
                control = accessibilityControls.maskHeight;
                increment = 2;
            }

            if (control) {
                const currentValue = parseInt(control.value);
                const isMinus = key.includes("Minus");
                const newValue = isMinus ? currentValue - increment : currentValue + increment;
                
                control.value = Math.max(parseInt(control.min), Math.min(parseInt(control.max), newValue));
                control.dispatchEvent(new Event("input"));  // Déclenche l'event input pour l'application/sauvegarde
            }
        });
    });

    // Other control changes - applique IMMÉDIATEMENT et sauvegarde
    ["fontFamily", "monochrome", "readingMask", "silentLetters"].forEach(key => {
        accessibilityControls[key].addEventListener("change", () => {
            applyAccessibilitySettings();
            saveAccessibilitySettingsDebounced();  // Sauvegarde automatique débouncée
        });
    });

    // Radio group for coloring mode
    document.querySelectorAll('input[name="coloring-mode"]').forEach(radio => {
        radio.addEventListener("change", () => {
            applyAccessibilitySettings();
            saveAccessibilitySettings();
        });
    });

    // Prépare un contenu de base avant le premier chargement de document
    originalMarkdownContent = renderArea.innerHTML;
    applyAccessibilitySettings();
    setSidebarTab("docs");

    refreshIcons();

    initializeApp();
});
