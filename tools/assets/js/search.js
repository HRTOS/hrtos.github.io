
/**
 * 51 TOOLS - Search Module
 * Version: 1.0.0
 *
 * Responsibilities:
 * - Full-text tool search
 * - Keyword matching
 * - Category filtering
 * - Search ranking
 * - Search suggestions
 * - Search URL synchronization
 *
 * Dependency:
 * - common.js
 */

(function (window, document) {
    "use strict";

    const VERSION = "1.0.0";

    const DEFAULT_OPTIONS = {
        minQueryLength: 1,
        maxResults: 50,
        debounceDelay: 180,
        syncURL: false,
        highlight: true
    };

    const CATEGORY_NAMES = {
        code: "代码工具",
        display: "显示工具",
        firmware: "固件工具",
        mcu: "单片机工具",
        protocol: "通信协议"
    };

    let searchIndex = [];
    let initialized = false;
    let currentOptions = { ...DEFAULT_OPTIONS };

    const instances = new WeakMap();

    /**
     * Normalize text for matching.
     */
    function normalizeText(value) {
        return String(value ?? "")
            .normalize("NFKC")
            .toLowerCase()
            .trim()
            .replace(/\s+/g, " ");
    }

    /**
     * Split a search query into keywords.
     */
    function tokenize(query) {
        return normalizeText(query)
            .split(/[\s,，、;；|]+/)
            .filter(Boolean);
    }

    /**
     * Build a searchable index.
     */
    function buildIndex(tools) {
        return tools.map(tool => {
            const name = normalizeText(tool.name);
            const description = normalizeText(tool.description);
            const category = normalizeText(
                CATEGORY_NAMES[tool.category] ?? tool.category
            );

            const tags = (tool.tags || []).map(normalizeText);

            return {
                tool,
                name,
                description,
                category,
                tags,
                allText: [
                    name,
                    description,
                    category,
                    tool.category,
                    ...tags
                ].join(" ")
            };
        });
    }

    /**
     * Calculate the matching score.
     *
     * Higher scores mean better matches.
     */
    function calculateScore(item, keyword) {
        let score = 0;

        const { name, description, category, tags, allText } = item;

        if (name === keyword) {
            score += 120;
        } else if (name.startsWith(keyword)) {
            score += 90;
        } else if (name.includes(keyword)) {
            score += 70;
        }

        if (tags.some(tag => tag === keyword)) {
            score += 65;
        } else if (tags.some(tag => tag.includes(keyword))) {
            score += 45;
        }

        if (category === keyword) {
            score += 35;
        } else if (category.includes(keyword)) {
            score += 25;
        }

        if (description.includes(keyword)) {
            score += 15;
        }

        if (allText.includes(keyword)) {
            score += 5;
        }

        return score;
    }

    /**
     * Search tools.
     *
     * Usage:
     * Search.search("timer")
     * Search.search("CRC", { category: "protocol" })
     */
    function search(query, options = {}) {
        const settings = {
            ...currentOptions,
            ...options
        };

        const normalizedQuery = normalizeText(query);

        if (
            normalizedQuery.length <
            settings.minQueryLength
        ) {
            return [];
        }

        const keywords = tokenize(normalizedQuery);

        if (!keywords.length) {
            return [];
        }

        const category = settings.category || "all";

        const results = [];

        for (const item of searchIndex) {
            if (
                category !== "all" &&
                item.tool.category !== category
            ) {
                continue;
            }

            // All query terms must match.
            const matchesAll = keywords.every(keyword =>
                item.allText.includes(keyword)
            );

            if (!matchesAll) {
                continue;
            }

            const score = keywords.reduce(
                (total, keyword) =>
                    total + calculateScore(item, keyword),
                0
            );

            results.push({
                ...item.tool,
                score
            });
        }

        results.sort((a, b) => {
            if (b.score !== a.score) {
                return b.score - a.score;
            }

            return a.order - b.order;
        });

        return results.slice(0, settings.maxResults);
    }

    /**
     * Search within a specific category.
     */
    function searchCategory(query, category, options = {}) {
        return search(query, {
            ...options,
            category
        });
    }

    /**
     * Get search suggestions.
     *
     * Suggestions are based on tool names and tags.
     */
    function suggest(query, limit = 8) {
        const normalizedQuery = normalizeText(query);

        if (!normalizedQuery) {
            return [];
        }

        const suggestions = [];

        for (const item of searchIndex) {
            const tool = item.tool;

            if (item.name.includes(normalizedQuery)) {
                suggestions.push({
                    type: "tool",
                    label: tool.name,
                    value: tool.name,
                    url: tool.url,
                    category: tool.category
                });
            }

            for (const tag of tool.tags || []) {
                if (
                    normalizeText(tag).includes(normalizedQuery) &&
                    !suggestions.some(item =>
                        item.type === "keyword" &&
                        item.value === tag
                    )
                ) {
                    suggestions.push({
                        type: "keyword",
                        label: tag,
                        value: tag,
                        category: tool.category
                    });
                }
            }
        }

        return suggestions.slice(0, limit);
    }

    /**
     * Highlight matching keywords.
     *
     * Returns escaped HTML.
     */
    function highlight(text, query) {
        const safeText = Common.escapeHTML(text);
        const keywords = tokenize(query)
            .sort((a, b) => b.length - a.length);

        if (!keywords.length) {
            return safeText;
        }

        const pattern = keywords
            .map(keyword =>
                keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            )
            .join("|");

        if (!pattern) {
            return safeText;
        }

        const regex = new RegExp(`(${pattern})`, "gi");

        return safeText.replace(
            regex,
            '<mark class="search-highlight">$1</mark>'
        );
    }

    /**
     * Debounce function.
     */
    function debounce(callback, delay = 180) {
        let timer = null;

        return function (...args) {
            clearTimeout(timer);

            timer = setTimeout(() => {
                callback.apply(this, args);
            }, delay);
        };
    }

    /**
     * Render search result cards.
     */
    function renderResults(container, results, query = "") {
        if (!container) {
            return;
        }

        if (!results.length) {
            container.innerHTML = `
                <div class="search-empty">
                    <div class="search-empty-icon">⌕</div>
                    <div class="search-empty-title">
                        没有找到匹配的工具
                    </div>
                    <div class="search-empty-description">
                        尝试使用其他关键词进行搜索。
                    </div>
                </div>
            `;

            return;
        }

        container.innerHTML = results.map(tool => {
            const name = currentOptions.highlight
                ? highlight(tool.name, query)
                : Common.escapeHTML(tool.name);

            const description = Common.escapeHTML(
                tool.description || "8051 工程开发实用工具。"
            );

            const category = Common.escapeHTML(
                CATEGORY_NAMES[tool.category] ?? tool.category
            );

            const url = Common.escapeHTML(tool.url);

            return `
                <a class="tool-card" href="${url}">
                    <div class="tool-top">
                        <div class="tool-icon">
                            ${Common.escapeHTML(tool.icon || "51")}
                        </div>

                        <div>
                            <div class="tool-name">${name}</div>
                            <div class="tool-category">${category}</div>
                        </div>
                    </div>

                    <div class="tool-description">
                        ${description}
                    </div>

                    <div class="tool-bottom">
                        <div class="tool-tags">
                            ${(tool.tags || []).slice(0, 3).map(tag => `
                                <span class="tool-tag">
                                    ${Common.escapeHTML(tag)}
                                </span>
                            `).join("")}
                        </div>

                        <span class="tool-arrow">→</span>
                    </div>
                </a>
            `;
        }).join("");
    }

    /**
     * Initialize the search index.
     */
    async function init(options = {}) {
        currentOptions = {
            ...DEFAULT_OPTIONS,
            ...options
        };

        if (initialized && !options.force) {
            return searchIndex;
        }

        if (!window.Common) {
            throw new Error(
                "Search module requires common.js."
            );
        }

        const tools = await Common.getTools();

        searchIndex = buildIndex(tools);
        initialized = true;

        return searchIndex;
    }

    /**
     * Bind a search input to a result container.
     *
     * HTML:
     *
     * <input id="toolSearch">
     * <div id="toolResults"></div>
     *
     * JS:
     *
     * Search.bind({
     *   input: "#toolSearch",
     *   container: "#toolResults"
     * });
     */
    async function bind(options = {}) {
        await init();

        const input = typeof options.input === "string"
            ? document.querySelector(options.input)
            : options.input;

        const container = typeof options.container === "string"
            ? document.querySelector(options.container)
            : options.container;

        if (!input || !container) {
            throw new Error(
                "Search.bind requires a valid input and container."
            );
        }

        if (instances.has(input)) {
            return instances.get(input);
        }

        const settings = {
            category: options.category || "all",
            maxResults: options.maxResults || 50,
            syncURL: options.syncURL ?? false,
            parameter: options.parameter || "q",
            emptyQuery: options.emptyQuery || "empty",
            onResults: options.onResults || null
        };

        const update = () => {
            const query = input.value.trim();

            const results = query
                ? search(query, {
                    category: settings.category,
                    maxResults: settings.maxResults
                })
                : settings.emptyQuery === "all"
                    ? searchIndex
                        .filter(item =>
                            settings.category === "all" ||
                            item.tool.category === settings.category
                        )
                        .map(item => item.tool)
                        .slice(0, settings.maxResults)
                    : [];

            renderResults(container, results, query);

            if (settings.syncURL) {
                Common.setQuery(
                    settings.parameter,
                    query
                );
            }

            if (typeof settings.onResults === "function") {
                settings.onResults(results, query);
            }

            return results;
        };

        const debouncedUpdate = debounce(
            update,
            options.debounceDelay ?? currentOptions.debounceDelay
        );

        input.addEventListener("input", debouncedUpdate);

        // Restore query from URL.
        if (settings.syncURL) {
            const initialQuery = Common.getQuery(
                settings.parameter
            );

            if (initialQuery && !input.value) {
                input.value = initialQuery;
            }
        }

        const controller = {
            update,
            search: update,
            destroy() {
                input.removeEventListener("input", debouncedUpdate);
                instances.delete(input);
            }
        };

        instances.set(input, controller);

        update();

        return controller;
    }

    /**
     * Clear the current search index.
     */
    function clear() {
        searchIndex = [];
        initialized = false;
    }

    /**
     * Public API.
     */
    window.Search = {
        version: VERSION,

        init,
        search,
        searchCategory,
        suggest,

        highlight,
        debounce,
        renderResults,

        bind,
        clear
    };

})(window, document);
