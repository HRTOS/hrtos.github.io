
/**
 * HRTOS Wiki - Search Engine
 *
 * Features:
 * - Chinese / English keyword search
 * - Multi-keyword matching
 * - Relevance ranking
 * - Search result highlighting
 * - URL query parameter support
 * - Static JSON index, no backend required
 *
 * Search index:
 *   /wiki/search-index.json
 */

(() => {
    "use strict";

    const CONFIG = {
        indexFile: "../../search-index.json",
        minQueryLength: 1,
        maxResults: 50
    };

    const state = {
        documents: [],
        initialized: false,
        loadingPromise: null
    };

    const elements = {};

    /**
     * Initialize search engine.
     */
    function init() {
        elements.form = document.querySelector("#searchForm");
        elements.input = document.querySelector("#searchInput");

        elements.results = document.querySelector("#resultList");
        elements.title = document.querySelector("#resultTitle");
        elements.count = document.querySelector("#resultCount");

        elements.loading = document.querySelector("#loadingState");
        elements.empty = document.querySelector("#emptyState");
        elements.error = document.querySelector("#errorState");

        if (!elements.form || !elements.results) {
            return;
        }

        elements.form.addEventListener(
            "submit",
            handleSubmit
        );

        const params = new URLSearchParams(
            window.location.search
        );

        const keyword = params.get("q") || "";

        if (elements.input) {
            elements.input.value = keyword;
        }

        if (keyword.trim()) {
            performSearch(keyword);
        } else {
            showEmpty("请输入关键词，开始搜索。");
            updateTitle("搜索百科");
        }
    }

    /**
     * Handle search submission.
     */
    function handleSubmit(event) {
        event.preventDefault();

        const keyword = elements.input.value.trim();

        if (!keyword) {
            elements.input.focus();
            return;
        }

        const url = new URL(window.location.href);

        url.searchParams.set("q", keyword);

        window.history.pushState(
            {},
            "",
            url.href
        );

        performSearch(keyword);
    }

    /**
     * Handle browser navigation.
     */
    window.addEventListener("popstate", () => {
        if (!elements.input) {
            return;
        }

        const params = new URLSearchParams(
            window.location.search
        );

        const keyword = params.get("q") || "";

        elements.input.value = keyword;

        if (keyword.trim()) {
            performSearch(keyword);
        } else {
            showEmpty("请输入关键词，开始搜索。");
            updateTitle("搜索百科");
        }
    });

    /**
     * Get Wiki root URL.
     */
    function getWikiRoot() {
        const script = document.querySelector(
            'script[src*="search.js"]'
        );

        if (!script) {
            return new URL("./", window.location.href);
        }

        return new URL("../../", script.src);
    }

    /**
     * Load search index.
     */
    async function loadIndex() {
        if (state.initialized) {
            return state.documents;
        }

        if (state.loadingPromise) {
            return state.loadingPromise;
        }

        state.loadingPromise = (async () => {
            try {
                const script = document.querySelector(
                    'script[src*="search.js"]'
                );

                const indexUrl = script
                    ? new URL(CONFIG.indexFile, script.src)
                    : new URL(
                        "search-index.json",
                        getWikiRoot()
                    );

                const response = await fetch(indexUrl.href, {
                    cache: "no-cache"
                });

                if (!response.ok) {
                    throw new Error(
                        `HTTP ${response.status}: ${indexUrl.href}`
                    );
                }

                const data = await response.json();

                state.documents = Array.isArray(data)
                    ? data
                    : (
                        Array.isArray(data.documents)
                            ? data.documents
                            : []
                    );

                state.initialized = true;

                console.info(
                    `[HRTOS Wiki] Loaded ${state.documents.length} documents.`
                );

                return state.documents;

            } catch (error) {
                console.error(
                    "[HRTOS Wiki Search]",
                    error
                );

                showError();

                return [];

            } finally {
                state.loadingPromise = null;
            }
        })();

        return state.loadingPromise;
    }

    /**
     * Normalize text.
     */
    function normalize(text) {
        return String(text || "")
            .toLowerCase()
            .normalize("NFKC")
            .replace(/\s+/g, " ")
            .trim();
    }

    /**
     * Split search keywords.
     */
    function tokenize(query) {
        return normalize(query)
            .split(/[\s,，;；]+/)
            .filter(word =>
                word.length >= CONFIG.minQueryLength
            );
    }

    /**
     * Calculate relevance score.
     */
    function calculateScore(doc, keywords) {
        const title = normalize(doc.title);
        const category = normalize(doc.category);
        const summary = normalize(doc.summary);
        const content = normalize(doc.content);

        const tags = normalize(
            Array.isArray(doc.tags)
                ? doc.tags.join(" ")
                : doc.tags
        );

        let score = 0;
        let matched = 0;

        for (const keyword of keywords) {
            let found = false;

            if (title.includes(keyword)) {
                score += 12;
                found = true;
            }

            if (tags.includes(keyword)) {
                score += 8;
                found = true;
            }

            if (category.includes(keyword)) {
                score += 6;
                found = true;
            }

            if (summary.includes(keyword)) {
                score += 5;
                found = true;
            }

            if (content.includes(keyword)) {
                score += 2;
                found = true;
            }

            if (found) {
                matched++;
            }
        }

        // All keywords must match.
        if (matched !== keywords.length) {
            return 0;
        }

        return score;
    }

    /**
     * Search documents.
     */
    async function searchDocuments(query) {
        const documents = await loadIndex();

        const keywords = tokenize(query);

        if (!keywords.length) {
            return [];
        }

        return documents
            .map((document, index) => ({
                document,
                index,
                score: calculateScore(
                    document,
                    keywords
                )
            }))
            .filter(item => item.score > 0)
            .sort((a, b) =>
                b.score - a.score ||
                a.index - b.index
            )
            .slice(0, CONFIG.maxResults);
    }

    /**
     * Escape HTML.
     */
    function escapeHTML(value) {
        return String(value || "").replace(
            /[&<>"']/g,
            char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[char]
        );
    }

    /**
     * Highlight matching keywords.
     */
    function highlight(text, keywords) {
        let result = escapeHTML(text);

        const sorted = [...keywords].sort(
            (a, b) => b.length - a.length
        );

        for (const keyword of sorted) {
            const escaped = keyword.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            result = result.replace(
                new RegExp(`(${escaped})`, "gi"),
                "<mark>$1</mark>"
            );
        }

        return result;
    }

    /**
     * Resolve article URL relative to Wiki root.
     */
    function resolveUrl(path) {
        if (!path || typeof path !== "string") {
            return "#";
        }

        try {
            const root = getWikiRoot();
            const url = new URL(path, root);

            // Only allow same-origin HTTP(S) article links.
            if (
                url.origin !== window.location.origin ||
                !["http:", "https:"].includes(url.protocol)
            ) {
                return "#";
            }

            return url.href;

        } catch (error) {
            return "#";
        }
    }

    /**
     * Render a single search result.
     */
    function renderResult(item, keywords) {
        const doc = item.document;

        const title = highlight(
            doc.title || "未命名词条",
            keywords
        );

        const summary = highlight(
            doc.summary || "",
            keywords
        );

        const category = escapeHTML(
            doc.category || "百科词条"
        );

        const url = escapeHTML(
            resolveUrl(doc.url)
        );

        const tags = Array.isArray(doc.tags)
            ? doc.tags
            : [];

        const keywordHTML = tags
            .slice(0, 5)
            .map(tag => `
                <span class="keyword-tag">
                    ${escapeHTML(tag)}
                </span>
            `)
            .join("");

        return `
            <article class="result-item">

                <div class="result-category">
                    ${category}
                </div>

                <h3>
                    <a href="${url}">
                        ${title}
                    </a>
                </h3>

                <p>
                    ${summary}
                </p>

                <div class="result-keywords">
                    ${keywordHTML}
                </div>

            </article>
        `;
    }

    /**
     * Update page title.
     */
    function updateTitle(title) {
        if (elements.title) {
            elements.title.textContent = title;
        }
    }

    /**
     * Show loading state.
     */
    function showLoading() {
        elements.results.innerHTML = "";

        if (elements.loading) {
            elements.loading.style.display = "block";
        }

        if (elements.empty) {
            elements.empty.style.display = "none";
        }

        if (elements.error) {
            elements.error.style.display = "none";
        }

        if (elements.count) {
            elements.count.textContent = "正在检索...";
        }
    }

    /**
     * Hide loading state.
     */
    function hideLoading() {
        if (elements.loading) {
            elements.loading.style.display = "none";
        }
    }

    /**
     * Show empty state.
     */
    function showEmpty(message) {
        hideLoading();

        elements.results.innerHTML = "";

        if (elements.empty) {
            elements.empty.style.display = "block";

            const paragraph = elements.empty.querySelector("p");

            if (paragraph) {
                paragraph.textContent = message;
            }
        }

        if (elements.error) {
            elements.error.style.display = "none";
        }

        if (elements.count) {
            elements.count.textContent = "";
        }
    }

    /**
     * Show loading error.
     */
    function showError() {
        hideLoading();

        elements.results.innerHTML = "";

        if (elements.empty) {
            elements.empty.style.display = "none";
        }

        if (elements.error) {
            elements.error.style.display = "block";
        }

        if (elements.count) {
            elements.count.textContent = "索引加载失败";
        }
    }

    /**
     * Perform search.
     */
    async function performSearch(query) {
        if (!elements.results) {
            return;
        }

        const keywords = tokenize(query);

        if (!keywords.length) {
            updateTitle("搜索百科");
            showEmpty("请输入有效的搜索关键词。");
            return;
        }

        updateTitle(`搜索：${query}`);

        showLoading();

        const results = await searchDocuments(query);

        // Ignore stale results if a newer query was submitted.
        if (
            elements.input &&
            elements.input.value.trim() !== query.trim()
        ) {
            return;
        }

        hideLoading();

        // An empty array can also mean index loading failed.
        if (!state.initialized) {
            return;
        }

        if (elements.count) {
            elements.count.textContent =
                `找到 ${results.length} 条相关结果`;
        }

        if (!results.length) {
            showEmpty(
                `没有找到与“${query}”相关的内容，请尝试其他关键词。`
            );
            return;
        }

        if (elements.empty) {
            elements.empty.style.display = "none";
        }

        if (elements.error) {
            elements.error.style.display = "none";
        }

        elements.results.innerHTML = results
            .map(item =>
                renderResult(item, keywords)
            )
            .join("");
    }

    /**
     * Start application.
     */
    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            init
        );
    } else {
        init();
    }

})();
