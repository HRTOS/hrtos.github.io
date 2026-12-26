
/**
 * 51 TOOLS - Tools Display Module
 * Version: 1.0.0
 *
 * Responsibilities:
 * - Render homepage tool cards
 * - Render category cards
 * - Render featured tools
 * - Update tool statistics
 * - Provide reusable tool rendering functions
 *
 * Dependencies:
 * - common.js
 * - search.js (optional)
 */

(function (window, document) {
    "use strict";

    const VERSION = "1.0.0";

    const CATEGORY_META = {
        code: {
            name: "代码工具",
            subtitle: "CODE & DATA",
            description: "数据转换、位运算与代码处理。",
            icon: "</>",
            color: "blue"
        },
        display: {
            name: "显示工具",
            subtitle: "DISPLAY & FONT",
            description: "LCD 字模生成、图像转换与显示数据处理。",
            icon: "LCD",
            color: "cyan"
        },
        firmware: {
            name: "固件工具",
            subtitle: "FIRMWARE",
            description: "固件格式转换、校验和文件分析。",
            icon: "BIN",
            color: "violet"
        },
        mcu: {
            name: "单片机工具",
            subtitle: "MCU CALCULATOR",
            description: "时钟、定时器与串口参数计算。",
            icon: "MCU",
            color: "green"
        },
        protocol: {
            name: "通信协议",
            subtitle: "COMMUNICATION",
            description: "CRC 校验、数据包解析与协议处理。",
            icon: "CRC",
            color: "orange"
        }
    };

    const DEFAULT_OPTIONS = {
        featuredCount: 12,
        categoryLimit: 0,
        toolLimit: 0,
        showTags: true,
        showCategory: true,
        showDescription: true
    };

    let allTools = [];
    let allCategories = [];
    let initialized = false;

    /**
     * Escape HTML.
     */
    function escape(value) {
        return Common.escapeHTML(value ?? "");
    }

    /**
     * Get category metadata.
     */
    function getCategoryMeta(categoryId) {
        return CATEGORY_META[categoryId] || {
            name: Common.getCategoryName(categoryId),
            subtitle: "ENGINEERING TOOLS",
            description: "实用工程开发工具。",
            icon: Common.getCategoryIcon(categoryId),
            color: "blue"
        };
    }

    /**
     * Load tool data.
     */
    async function init(options = {}) {
        if (initialized && !options.force) {
            return {
                tools: allTools,
                categories: allCategories
            };
        }

        const data = await Common.loadData({
            force: options.force === true
        });

        allTools = data.tools;
        allCategories = data.categories;

        initialized = true;

        return {
            tools: allTools,
            categories: allCategories
        };
    }

    /**
     * Get all tools.
     */
    function getAllTools() {
        return [...allTools];
    }

    /**
     * Get featured tools.
     *
     * By default, use the first 12 tools in tools.json.
     * A tool can be explicitly featured with:
     * "featured": true
     *
     * If no tool is explicitly featured, fall back to order.
     */
    function getFeaturedTools(count = DEFAULT_OPTIONS.featuredCount) {
        const featured = allTools.filter(tool =>
            tool.featured === true
        );

        const source = featured.length
            ? featured
            : allTools;

        return source.slice(0, count);
    }

    /**
     * Get tools by category.
     */
    function getCategoryTools(categoryId) {
        return allTools.filter(tool =>
            tool.category === String(categoryId)
        );
    }

    /**
     * Get a category count.
     */
    function getCategoryCount(categoryId) {
        return getCategoryTools(categoryId).length;
    }

    /**
     * Render one tool card.
     *
     * Supports:
     * - tool-card
     * - tool-top
     * - tool-icon
     * - tool-name
     * - tool-category
     * - tool-description
     * - tool-bottom
     * - tool-tags
     * - tool-arrow
     */
    function renderToolCard(tool, options = {}) {
        const settings = {
            ...DEFAULT_OPTIONS,
            ...options
        };

        const category = getCategoryMeta(tool.category);

        const tags = settings.showTags
            ? (tool.tags || []).slice(0, 3).map(tag => `
                <span class="tool-tag">${escape(tag)}</span>
            `).join("")
            : "";

        const categoryHTML = settings.showCategory
            ? `
                <div class="tool-category">
                    ${escape(category.name)}
                </div>
            `
            : "";

        const descriptionHTML = settings.showDescription
            ? `
                <div class="tool-description">
                    ${escape(
                        tool.description ||
                        "8051 工程开发实用工具。"
                    )}
                </div>
            `
            : "";

        return `
            <a
                class="tool-card"
                href="${escape(Common.getAssetUrl(tool.url))}"
                data-tool-id="${escape(tool.id)}"
                data-category="${escape(tool.category)}"
            >
                <div class="tool-top">
                    <div class="tool-icon">
                        ${escape(tool.icon || category.icon)}
                    </div>

                    <div class="tool-heading">
                        <div class="tool-name">
                            ${escape(tool.name)}
                        </div>

                        ${categoryHTML}
                    </div>
                </div>

                ${descriptionHTML}

                <div class="tool-bottom">
                    <div class="tool-tags">
                        ${tags}
                    </div>

                    <span class="tool-arrow">→</span>
                </div>
            </a>
        `;
    }

    /**
     * Render a category card.
     *
     * Example:
     * Tools.renderCategoryCard(category)
     */
    function renderCategoryCard(category, options = {}) {
        const meta = getCategoryMeta(category.id);
        const count = getCategoryCount(category.id);

        const url = options.url ||
            Common.getAssetUrl("all.html") +
            "?category=" +
            encodeURIComponent(category.id);

        return `
            <a
                class="category-card"
                href="${escape(url)}"
                data-category="${escape(category.id)}"
            >
                <div class="category-card-top">
                    <div class="category-icon ${escape(meta.color)}">
                        ${escape(meta.icon)}
                    </div>

                    <span class="category-count">
                        ${String(count).padStart(2, "0")}
                    </span>
                </div>

                <div class="category-subtitle">
                    ${escape(meta.subtitle)}
                </div>

                <div class="category-name">
                    ${escape(category.name || meta.name)}
                </div>

                <div class="category-description">
                    ${escape(
                        category.description ||
                        meta.description
                    )}
                </div>

                <div class="category-footer">
                    <span>浏览工具</span>
                    <span class="category-arrow">→</span>
                </div>
            </a>
        `;
    }

    /**
     * Render a tool list into a container.
     *
     * HTML:
     * <div id="featuredTools"></div>
     *
     * JS:
     * await Tools.renderTools("#featuredTools");
     */
    async function renderTools(selector, options = {}) {
        await init();

        const container = typeof selector === "string"
            ? document.querySelector(selector)
            : selector;

        if (!container) {
            console.warn(
                "[51 TOOLS] Tool container not found:",
                selector
            );
            return [];
        }

        const settings = {
            ...DEFAULT_OPTIONS,
            ...options
        };

        let result = settings.category
            ? getCategoryTools(settings.category)
            : settings.featured
                ? getFeaturedTools(settings.featuredCount)
                : getAllTools();

        if (settings.limit > 0) {
            result = result.slice(0, settings.limit);
        }

        if (settings.toolLimit > 0) {
            result = result.slice(0, settings.toolLimit);
        }

        if (!result.length) {
            container.innerHTML = `
                <div class="tools-empty">
                    暂无可用工具。
                </div>
            `;
            return [];
        }

        container.innerHTML = result.map(tool =>
            renderToolCard(tool, settings)
        ).join("");

        return result;
    }

    /**
     * Render category list.
     *
     * HTML:
     * <div id="categoryGrid"></div>
     *
     * JS:
     * await Tools.renderCategories("#categoryGrid");
     */
    async function renderCategories(selector, options = {}) {
        await init();

        const container = typeof selector === "string"
            ? document.querySelector(selector)
            : selector;

        if (!container) {
            console.warn(
                "[51 TOOLS] Category container not found:",
                selector
            );
            return [];
        }

        let categories = [...allCategories];

        categories.sort((a, b) =>
            Number(a.order || 0) - Number(b.order || 0)
        );

        if (options.limit > 0) {
            categories = categories.slice(0, options.limit);
        }

        container.innerHTML = categories.map(category =>
            renderCategoryCard(category, options)
        ).join("");

        return categories;
    }

    /**
     * Update tool count.
     *
     * HTML:
     * <span data-tool-count></span>
     */
    async function updateToolCount() {
        await init();

        document.querySelectorAll("[data-tool-count]").forEach(element => {
            element.textContent = allTools.length;
        });

        document.querySelectorAll("[data-category-count]").forEach(element => {
            element.textContent = getCategoryCount(
                element.dataset.categoryCount
            );
        });

        document.querySelectorAll("[data-category-name]").forEach(element => {
            element.textContent = getCategoryMeta(
                element.dataset.categoryName
            ).name;
        });
    }

    /**
     * Bind a category filter.
     *
     * HTML:
     * <button data-category-filter="all">全部</button>
     * <button data-category-filter="mcu">单片机工具</button>
     * <div id="filterTools"></div>
     */
    async function bindCategoryFilter(options = {}) {
        await init();

        const buttons = document.querySelectorAll(
            options.buttons || "[data-category-filter]"
        );

        const container = typeof options.container === "string"
            ? document.querySelector(options.container)
            : options.container;

        if (!container) {
            throw new Error(
                "bindCategoryFilter requires a container."
            );
        }

        const render = category => {
            const result = category === "all"
                ? allTools
                : getCategoryTools(category);

            container.innerHTML = result.map(tool =>
                renderToolCard(tool, options)
            ).join("");

            buttons.forEach(button => {
                const active =
                    button.dataset.categoryFilter === category;

                button.classList.toggle("active", active);
                button.setAttribute(
                    "aria-pressed",
                    String(active)
                );
            });

            if (typeof options.onChange === "function") {
                options.onChange(result, category);
            }

            return result;
        };

        buttons.forEach(button => {
            button.addEventListener("click", () => {
                render(button.dataset.categoryFilter || "all");
            });
        });

        const initialCategory = options.initialCategory || "all";

        render(initialCategory);

        return {
            render,
            getCurrent() {
                const active = Array.from(buttons).find(button =>
                    button.classList.contains("active")
                );

                return active?.dataset.categoryFilter || "all";
            }
        };
    }

    /**
     * Bind a homepage search box.
     *
     * Requires search.js.
     *
     * HTML:
     * <input id="homeSearch">
     * <button id="homeSearchButton">搜索</button>
     */
    async function bindHomeSearch(options = {}) {
        await init();

        if (!window.Search) {
            throw new Error(
                "bindHomeSearch requires search.js."
            );
        }

        await Search.init();

        const input = typeof options.input === "string"
            ? document.querySelector(options.input)
            : options.input;

        const button = typeof options.button === "string"
            ? document.querySelector(options.button)
            : options.button;

        if (!input) {
            throw new Error(
                "Home search input not found."
            );
        }

        const submit = () => {
            const keyword = input.value.trim();

            if (!keyword) {
                input.focus();
                return;
            }

            const url = new URL(
                Common.getAssetUrl("all.html")
            );

            url.searchParams.set("q", keyword);

            window.location.href = url.href;
        };

        input.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                submit();
            }
        });

        if (button) {
            button.addEventListener("click", submit);
        }

        return {
            submit
        };
    }

    /**
     * Get site statistics.
     */
    async function getStatistics() {
        await init();

        const categoryCounts = {};

        allCategories.forEach(category => {
            categoryCounts[category.id] =
                getCategoryCount(category.id);
        });

        return {
            total: allTools.length,
            categories: allCategories.length,
            categoryCounts
        };
    }

    /**
     * Render homepage statistics.
     *
     * HTML:
     * <span data-stat="tools"></span>
     * <span data-stat="categories"></span>
     */
    async function renderStatistics() {
        const stats = await getStatistics();

        document.querySelectorAll('[data-stat="tools"]').forEach(element => {
            element.textContent = stats.total;
        });

        document.querySelectorAll('[data-stat="categories"]').forEach(element => {
            element.textContent = stats.categories;
        });

        document.querySelectorAll("[data-stat-category]").forEach(element => {
            const category = element.dataset.statCategory;

            element.textContent =
                stats.categoryCounts[category] ?? 0;
        });

        return stats;
    }

    /**
     * Refresh cached tool data.
     */
    async function refresh() {
        initialized = false;
        allTools = [];
        allCategories = [];

        if (window.Search) {
            Search.clear();
        }

        await init({ force: true });

        return {
            tools: allTools,
            categories: allCategories
        };
    }

    /**
     * Public API.
     */
    window.Tools = {
        version: VERSION,

        init,
        refresh,

        getAllTools,
        getFeaturedTools,
        getCategoryTools,
        getCategoryCount,
        getStatistics,

        renderToolCard,
        renderCategoryCard,
        renderTools,
        renderCategories,
        renderStatistics,
        updateToolCount,

        bindCategoryFilter,
        bindHomeSearch
    };

})(window, document);
