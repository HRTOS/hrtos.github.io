
/**
 * HRTOS Wiki - Global Controller
 *
 * Features:
 * - Automatic table of contents
 * - Reading progress indicator
 * - Back to top button
 * - Article reading time
 * - External link handling
 * - Copy code buttons
 * - Anchor link support
 * - Current year
 *
 * Dependencies: None
 */

(() => {
    "use strict";

    const CONFIG = {
        contentSelector: ".wiki-content",
        headingSelector: "h2, h3",
        progressThreshold: 100,
        readingSpeed: 300
    };

    const elements = {};

    /**
     * Initialize Wiki controller.
     */
    function init() {
        elements.content = document.querySelector(
            CONFIG.contentSelector
        );

        initTableOfContents();
        initReadingProgress();
        initBackToTop();
        initReadingTime();
        initExternalLinks();
        initCodeBlocks();
        initAnchorLinks();
        initCurrentYear();

        console.debug("[HRTOS Wiki] Global controller initialized.");
    }

    /**
     * Generate table of contents.
     */
    function initTableOfContents() {
        const toc = document.querySelector("#wikiTOC");

        if (!toc || !elements.content) return;

        const headings = elements.content.querySelectorAll(
            CONFIG.headingSelector
        );

        if (!headings.length) {
            toc.hidden = true;
            return;
        }

        const list = document.createElement("ul");
        list.className = "wiki-toc-list";

        headings.forEach((heading, index) => {
            if (!heading.id) {
                heading.id = `section-${index + 1}`;
            }

            const item = document.createElement("li");

            item.className =
                heading.tagName.toLowerCase() === "h3"
                    ? "wiki-toc-subitem"
                    : "wiki-toc-item";

            const link = document.createElement("a");

            link.href = `#${encodeURIComponent(heading.id)}`;
            link.textContent = heading.textContent.trim();

            link.addEventListener("click", () => {
                setTimeout(() => {
                    history.replaceState(
                        null,
                        "",
                        `#${encodeURIComponent(heading.id)}`
                    );
                }, 0);
            });

            item.appendChild(link);
            list.appendChild(item);
        });

        toc.replaceChildren(list);

        initTOCHighlight(headings);
    }

    /**
     * Highlight current TOC section.
     */
    function initTOCHighlight(headings) {
        if (!("IntersectionObserver" in window)) return;

        const links = document.querySelectorAll(
            "#wikiTOC a"
        );

        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;

                const id = entry.target.id;

                links.forEach(link => {
                    const active =
                        link.getAttribute("href") ===
                        `#${encodeURIComponent(id)}`;

                    link.classList.toggle("active", active);

                    if (active) {
                        link.setAttribute("aria-current", "location");
                    } else {
                        link.removeAttribute("aria-current");
                    }
                });
            });
        }, {
            rootMargin: "-15% 0px -75% 0px",
            threshold: 0
        });

        headings.forEach(heading => observer.observe(heading));
    }

    /**
     * Initialize reading progress.
     */
    function initReadingProgress() {
        const bar = document.querySelector(
            "#readingProgress"
        );

        if (!bar) return;

        let ticking = false;

        function update() {
            const scrollTop = window.scrollY;

            const documentHeight =
                document.documentElement.scrollHeight -
                window.innerHeight;

            const progress = documentHeight > 0
                ? Math.min(
                    100,
                    Math.max(0, scrollTop / documentHeight * 100)
                )
                : 0;

            bar.style.width = `${progress}%`;
            bar.setAttribute(
                "aria-valuenow",
                Math.round(progress)
            );

            ticking = false;
        }

        window.addEventListener("scroll", () => {
            if (!ticking) {
                window.requestAnimationFrame(update);
                ticking = true;
            }
        }, { passive: true });

        window.addEventListener("resize", update);

        update();
    }

    /**
     * Initialize back-to-top button.
     */
    function initBackToTop() {
        const button = document.querySelector(
            "#backToTop"
        );

        if (!button) return;

        button.addEventListener("click", () => {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });

        function update() {
            button.hidden = window.scrollY < 300;
        }

        window.addEventListener(
            "scroll",
            update,
            { passive: true }
        );

        update();
    }

    /**
     * Calculate estimated reading time.
     */
    function initReadingTime() {
        const target = document.querySelector(
            "#readingTime"
        );

        if (!target || !elements.content) return;

        const text = elements.content.innerText || "";

        const chineseCharacters = (
            text.match(/[\u3400-\u9fff]/g) || []
        ).length;

        const englishWords = (
            text.match(/[a-zA-Z0-9]+/g) || []
        ).length;

        const minutes = Math.max(
            1,
            Math.ceil(
                chineseCharacters / CONFIG.readingSpeed +
                englishWords / 200
            )
        );

        target.textContent = `${minutes} 分钟阅读`;
    }

    /**
     * Handle external links.
     */
    function initExternalLinks() {
        document.querySelectorAll("a[href]").forEach(link => {
            const rawHref = link.getAttribute("href");

            if (!rawHref || rawHref.startsWith("#")) return;

            let url;

            try {
                url = new URL(rawHref, window.location.href);
            } catch {
                return;
            }

            if (
                (url.protocol !== "http:" && url.protocol !== "https:") ||
                url.origin === window.location.origin
            ) {
                return;
            }

            link.target = "_blank";

            const rel = new Set(
                (link.getAttribute("rel") || "").split(/\s+/).filter(Boolean)
            );

            rel.add("noopener");
            rel.add("noreferrer");

            link.setAttribute("rel", [...rel].join(" "));
        });
    }

    /**
     * Add copy buttons to code blocks.
     */
    function initCodeBlocks() {
        document.querySelectorAll(
            ".wiki-content pre"
        ).forEach(pre => {
            if (pre.querySelector(".wiki-code-copy")) return;

            const button = document.createElement("button");

            button.type = "button";
            button.className = "wiki-code-copy";
            button.textContent = "复制";
            button.setAttribute("aria-label", "复制代码");

            button.addEventListener("click", async () => {
                const code = pre.querySelector("code");
                const text = code
                    ? code.textContent
                    : pre.textContent;

                try {
                    await navigator.clipboard.writeText(text);

                    button.textContent = "已复制";

                    setTimeout(() => {
                        button.textContent = "复制";
                    }, 1500);

                } catch (error) {
                    console.error(
                        "[HRTOS Wiki] Copy failed:",
                        error
                    );

                    button.textContent = "复制失败";

                    setTimeout(() => {
                        button.textContent = "复制";
                    }, 1500);
                }
            });

            pre.appendChild(button);
        });
    }

    /**
     * Smooth anchor navigation.
     */
    function initAnchorLinks() {
        document.querySelectorAll(
            'a[href^="#"]'
        ).forEach(link => {
            link.addEventListener("click", event => {
                const hash = link.getAttribute("href");

                if (!hash || hash === "#") return;

                let target;

                try {
                    target = document.getElementById(
                        decodeURIComponent(hash.slice(1))
                    );
                } catch {
                    return;
                }

                if (!target) return;

                event.preventDefault();

                target.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

                history.replaceState(
                    null,
                    "",
                    hash
                );
            });
        });
    }

    /**
     * Update current year.
     */
    function initCurrentYear() {
        document.querySelectorAll(
            "[data-current-year]"
        ).forEach(element => {
            element.textContent = new Date().getFullYear();
        });
    }

    /**
     * Start Wiki controller.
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
