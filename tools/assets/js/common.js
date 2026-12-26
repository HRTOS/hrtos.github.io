
/**
 * 51 TOOLS - Common Module
 * Version: 1.0.0
 *
 * Shared utilities for 8051 Engineering Toolbox.
 *
 * Responsibilities:
 * - Load and cache tools.json
 * - Tool and category lookup
 * - URL and path utilities
 * - HTML escaping
 * - Clipboard utilities
 * - Common UI helpers
 */

(function (window, document) {
    "use strict";

    const VERSION = "1.0.0";

    const CONFIG = {
        dataUrl: "assets/data/tools.json",
        cacheDuration: 5 * 60 * 1000,
        siteName: "51 TOOLS",
        debug: false
    };

    const CATEGORY_NAMES = {
        code: "代码工具",
        display: "显示工具",
        firmware: "固件工具",
        mcu: "单片机工具",
        protocol: "通信协议"
    };

    const CATEGORY_ICONS = {
        code: "HEX",
        display: "LCD",
        firmware: "BIN",
        mcu: "MCU",
        protocol: "CRC"
    };

    let dataCache = null;
    let cacheTimestamp = 0;
    let loadingPromise = null;

    /**
     * Debug logger
     */
    function log(...args) {
        if (CONFIG.debug) {
            console.log("[51 TOOLS]", ...args);
        }
    }

    /**
     * Warning logger
     */
    function warn(...args) {
        console.warn("[51 TOOLS]", ...args);
    }

    /**
     * Read a URL query parameter.
     *
     * Example:
     * Common.getQuery("q")
     */
    function getQuery(name, defaultValue = "") {
        const params = new URLSearchParams(window.location.search);
        return params.get(name) ?? defaultValue;
    }

    /**
     * Update a URL query parameter without reloading.
     */
    function setQuery(name, value) {
        const url = new URL(window.location.href);

        if (value === null || value === undefined || value === "") {
            url.searchParams.delete(name);
        } else {
            url.searchParams.set(name, value);
        }

        window.history.replaceState({}, "", url);
    }

    /**
     * Escape HTML special characters.
     *
     * Always use this when inserting untrusted text into HTML.
     */
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => {
            const map = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return map[char];
        });
    }

    /**
     * Normalize tool data.
     */
    function normalizeTool(tool, index) {
        if (!tool || typeof tool !== "object") {
            return null;
        }

        return {
            id: String(tool.id ?? index),
            name: String(tool.name ?? tool.title ?? "未命名工具"),
            category: String(tool.category ?? "code").toLowerCase(),
            description: String(tool.description ?? ""),
            url: String(tool.url ?? ""),
            icon: String(
                tool.icon ??
                CATEGORY_ICONS[tool.category] ??
                "51"
            ),
            tags: Array.isArray(tool.tags)
                ? tool.tags.map(String)
                : typeof tool.tags === "string"
                    ? tool.tags.split(/[,，、\s]+/).filter(Boolean)
                    : [],
            order: Number.isFinite(Number(tool.order))
                ? Number(tool.order)
                : index
        };
    }

    /**
     * Validate and normalize the complete data structure.
     */
    function normalizeData(data) {
        if (!data || typeof data !== "object") {
            throw new Error("Invalid tools.json format.");
        }

        const rawTools = Array.isArray(data)
            ? data
            : Array.isArray(data.tools)
                ? data.tools
                : null;

        if (!rawTools) {
            throw new Error("Missing tools array in tools.json.");
        }

        const categories = Array.isArray(data.categories)
            ? data.categories
            : Object.keys(CATEGORY_NAMES).map((id, index) => ({
                id,
                name: CATEGORY_NAMES[id],
                order: index + 1
            }));

        const tools = rawTools
            .map(normalizeTool)
            .filter(tool => tool && tool.url);

        tools.sort((a, b) => a.order - b.order);

        return {
            version: data.version ?? VERSION,
            platform: data.platform ?? "8051",
            name: data.name ?? CONFIG.siteName,
            description: data.description ?? "",
            categories,
            tools
        };
    }

    /**
     * Load tools.json.
     *
     * Features:
     * - Memory cache
     * - Request deduplication
     * - Automatic cache expiration
     *
     * Usage:
     * const data = await Common.loadData();
     */
    async function loadData(options = {}) {
        const force = options.force === true;
        const now = Date.now();

        if (
            !force &&
            dataCache &&
            now - cacheTimestamp < CONFIG.cacheDuration
        ) {
            return dataCache;
        }

        if (!force && loadingPromise) {
            return loadingPromise;
        }

        const request = async () => {
            const response = await fetch(
                getAssetUrl(CONFIG.dataUrl),
                {
                    cache: force ? "reload" : "default"
                }
            );

            if (!response.ok) {
                throw new Error(
                    `Failed to load tools.json: HTTP ${response.status}`
                );
            }

            const rawData = await response.json();
            const normalized = normalizeData(rawData);

            dataCache = normalized;
            cacheTimestamp = Date.now();

            log("Tool data loaded:", normalized.tools.length);

            return normalized;
        };

        loadingPromise = request();

        try {
            return await loadingPromise;
        } catch (error) {
            warn("Failed to load tool data:", error);
            throw error;
        } finally {
            loadingPromise = null;
        }
    }

    /**
     * Get all tools.
     */
    async function getTools() {
        const data = await loadData();
        return data.tools;
    }

    /**
     * Find a tool by ID.
     */
    async function getTool(id) {
        const tools = await getTools();

        return tools.find(tool => tool.id === String(id)) ?? null;
    }

    /**
     * Get all categories.
     */
    async function getCategories() {
        const data = await loadData();
        return data.categories;
    }

    /**
     * Find a category by ID.
     */
    async function getCategory(id) {
        const categories = await getCategories();

        return categories.find(category =>
            category.id === String(id)
        ) ?? null;
    }

    /**
     * Get tools belonging to a category.
     */
    async function getToolsByCategory(categoryId) {
        const tools = await getTools();

        return tools.filter(tool =>
            tool.category === String(categoryId)
        );
    }

    /**
     * Get category display name.
     */
    function getCategoryName(id) {
        return CATEGORY_NAMES[id] ?? String(id);
    }

    /**
     * Get category icon.
     */
    function getCategoryIcon(id) {
        return CATEGORY_ICONS[id] ?? "51";
    }

    /**
     * Get an asset URL.
     *
     * Relative paths are resolved from the site root,
     * not from the current page directory.
     *
     * This is useful for nested pages such as:
     * /tools/code/example.html
     */
    function getAssetUrl(path) {
        const normalized = String(path ?? "").replace(/^\/+/, "");

        return new URL(
            normalized,
            getSiteRoot()
        ).href;
    }

    /**
     * Get the root directory of the current site.
     *
     * For GitHub Pages project sites, this returns:
     * https://username.github.io/repository/
     *
     * For a custom domain hosted at the root:
     * https://example.com/
     *
     * The site root is derived from the common.js script URL,
     * so nested tool pages do not break asset loading.
     */
    function getSiteRoot() {
        const scripts = Array.from(document.scripts);

        const currentScript = scripts.find(script => {
            if (!script.src) return false;

            return /\/assets\/js\/common\.js(?:[?#].*)?$/.test(
                new URL(script.src, document.baseURI).pathname +
                new URL(script.src, document.baseURI).search
            );
        });

        if (currentScript && currentScript.src) {
            const scriptUrl = new URL(currentScript.src, document.baseURI);
            const marker = "/assets/js/common.js";
            const index = scriptUrl.pathname.lastIndexOf(marker);

            if (index >= 0) {
                scriptUrl.pathname =
                    scriptUrl.pathname.slice(0, index + 1);

                scriptUrl.search = "";
                scriptUrl.hash = "";

                return scriptUrl.href;
            }
        }

        // Fallback for pages where common.js is loaded unusually.
        return new URL("./", document.baseURI).href;
    }

    /**
     * Get a tool URL by ID.
     */
    async function getToolUrl(id) {
        const tool = await getTool(id);

        if (!tool) {
            return null;
        }

        return getAssetUrl(tool.url);
    }

    /**
     * Copy text to clipboard.
     *
     * Uses Clipboard API when available.
     * Falls back to a temporary textarea.
     */
    async function copyText(text) {
        const value = String(text ?? "");

        if (!value) {
            return false;
        }

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(value);
                return true;
            }

            const textarea = document.createElement("textarea");

            textarea.value = value;
            textarea.style.position = "fixed";
            textarea.style.opacity = "0";
            textarea.style.pointerEvents = "none";

            document.body.appendChild(textarea);

            textarea.select();
            textarea.setSelectionRange(0, textarea.value.length);

            const success = document.execCommand("copy");

            textarea.remove();

            return success;

        } catch (error) {
            warn("Clipboard operation failed:", error);
            return false;
        }
    }

    /**
     * Show a temporary notification.
     *
     * Usage:
     * Common.toast("复制成功");
     * Common.toast("操作失败", "error");
     */
    function toast(message, type = "success", duration = 2200) {
        let container = document.getElementById("common-toast-container");

        if (!container) {
            container = document.createElement("div");

            container.id = "common-toast-container";

            Object.assign(container.style, {
                position: "fixed",
                right: "22px",
                bottom: "22px",
                zIndex: "9999",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                pointerEvents: "none"
            });

            document.body.appendChild(container);
        }

        const item = document.createElement("div");

        const colors = {
            success: "#62d6ad",
            error: "#ff8585",
            warning: "#f2c879",
            info: "#65a5ff"
        };

        Object.assign(item.style, {
            minWidth: "150px",
            maxWidth: "300px",
            padding: "12px 16px",
            border: "1px solid " + (colors[type] ?? colors.info),
            borderRadius: "8px",
            background: "#101a2a",
            color: "#e8eef8",
            boxShadow: "0 8px 30px rgba(0,0,0,.3)",
            fontSize: "13px",
            lineHeight: "1.6",
            opacity: "0",
            transform: "translateY(8px)",
            transition: "opacity .2s, transform .2s"
        });

        item.textContent = String(message);

        container.appendChild(item);

        requestAnimationFrame(() => {
            item.style.opacity = "1";
            item.style.transform = "translateY(0)";
        });

        window.setTimeout(() => {
            item.style.opacity = "0";
            item.style.transform = "translateY(8px)";

            window.setTimeout(() => item.remove(), 250);
        }, duration);
    }

    /**
     * Set current year automatically.
     *
     * HTML:
     * <span data-current-year></span>
     */
    function updateCurrentYear() {
        const year = new Date().getFullYear();

        document.querySelectorAll("[data-current-year]").forEach(element => {
            element.textContent = year;
        });
    }

    /**
     * Set active navigation item.
     *
     * HTML:
     * <a href="index.html" data-nav="home">首页</a>
     *
     * JS:
     * Common.setActiveNav("home");
     */
    function setActiveNav(name) {
        document.querySelectorAll("[data-nav]").forEach(element => {
            const active = element.dataset.nav === name;

            element.classList.toggle("active", active);

            if (active) {
                element.setAttribute("aria-current", "page");
            } else {
                element.removeAttribute("aria-current");
            }
        });
    }

    /**
     * Check whether a value is a valid number.
     */
    function isNumeric(value) {
        return value !== "" &&
            value !== null &&
            value !== undefined &&
            Number.isFinite(Number(value));
    }

    /**
     * Format a number with a fixed number of decimal places.
     */
    function formatNumber(value, decimals = 2) {
        const number = Number(value);

        if (!Number.isFinite(number)) {
            return "--";
        }

        return number.toFixed(decimals);
    }

    /**
     * Initialize common page features.
     */
    function init() {
        updateCurrentYear();
        log("Initialized. Version:", VERSION);
    }

    // Public API
    const Common = {
        version: VERSION,

        config: CONFIG,

        categories: CATEGORY_NAMES,

        loadData,
        getTools,
        getTool,
        getCategories,
        getCategory,
        getToolsByCategory,

        getCategoryName,
        getCategoryIcon,

        getAssetUrl,
        getSiteRoot,
        getToolUrl,

        getQuery,
        setQuery,

        escapeHTML,
        copyText,
        toast,

        updateCurrentYear,
        setActiveNav,

        isNumeric,
        formatNumber,

        init
    };

    // Expose global namespace.
    window.Common = Common;

    // Automatic initialization.
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, {
            once: true
        });
    } else {
        init();
    }

})(window, document);
