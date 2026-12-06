
/**
 * HRTOS Wiki - Navigation Controller
 *
 * Features:
 * - Responsive navigation
 * - Mobile menu toggle
 * - Dropdown navigation
 * - Active page highlighting
 * - Multi-level navigation
 * - Outside click detection
 * - ESC key support
 * - Scroll state management
 *
 * Dependencies: None
 */

(() => {
    "use strict";

    const SELECTORS = {
        header: ".wiki-header",
        menu: ".wiki-nav",
        menuToggle: ".wiki-menu-toggle",
        menuClose: ".wiki-menu-close",
        overlay: ".wiki-nav-overlay",
        dropdown: ".wiki-dropdown",
        dropdownToggle: ".wiki-dropdown-toggle",
        submenu: ".wiki-submenu",
        navLink: ".wiki-nav a",
        active: "active",
        open: "is-open",
        expanded: "is-expanded",
        scrolled: "is-scrolled"
    };

    const BREAKPOINT = 768;

    const elements = {};

    let mobileMenuOpen = false;

    /**
     * Initialize navigation.
     */
    function init() {
        elements.header = document.querySelector(SELECTORS.header);
        elements.menu = document.querySelector(SELECTORS.menu);
        elements.menuToggle = document.querySelector(
            SELECTORS.menuToggle
        );
        elements.menuClose = document.querySelector(
            SELECTORS.menuClose
        );
        elements.overlay = document.querySelector(
            SELECTORS.overlay
        );

        if (!elements.header && !elements.menu) {
            return;
        }

        bindMenuEvents();
        bindDropdownEvents();
        bindGlobalEvents();

        highlightCurrentPage();
        updateScrollState();

        console.debug("[HRTOS Wiki] Navigation initialized.");
    }

    /**
     * Bind mobile menu events.
     */
    function bindMenuEvents() {
        elements.menuToggle?.addEventListener(
            "click",
            toggleMobileMenu
        );

        elements.menuClose?.addEventListener(
            "click",
            closeMobileMenu
        );

        elements.overlay?.addEventListener(
            "click",
            closeMobileMenu
        );

        elements.menu?.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", () => {
                if (window.innerWidth <= BREAKPOINT) {
                    closeMobileMenu();
                }
            });
        });
    }

    /**
     * Open mobile menu.
     */
    function openMobileMenu() {
        if (!elements.menu) return;

        mobileMenuOpen = true;

        elements.menu.classList.add(SELECTORS.open);
        elements.menuToggle?.classList.add(SELECTORS.active);
        elements.overlay?.classList.add(SELECTORS.open);

        elements.menuToggle?.setAttribute(
            "aria-expanded",
            "true"
        );

        elements.menu.setAttribute(
            "aria-hidden",
            "false"
        );

        document.body.classList.add("nav-locked");
    }

    /**
     * Close mobile menu.
     */
    function closeMobileMenu() {
        if (!elements.menu) return;

        mobileMenuOpen = false;

        elements.menu.classList.remove(SELECTORS.open);
        elements.menuToggle?.classList.remove(SELECTORS.active);
        elements.overlay?.classList.remove(SELECTORS.open);

        elements.menuToggle?.setAttribute(
            "aria-expanded",
            "false"
        );

        elements.menu.setAttribute(
            "aria-hidden",
            "true"
        );

        document.body.classList.remove("nav-locked");
    }

    /**
     * Toggle mobile menu.
     */
    function toggleMobileMenu() {
        if (mobileMenuOpen) {
            closeMobileMenu();
        } else {
            openMobileMenu();
        }
    }

    /**
     * Bind dropdown events.
     */
    function bindDropdownEvents() {
        document.querySelectorAll(
            SELECTORS.dropdown
        ).forEach(dropdown => {

            const toggle = dropdown.querySelector(
                SELECTORS.dropdownToggle
            );

            if (!toggle) return;

            toggle.addEventListener("click", event => {
                event.preventDefault();

                const isExpanded =
                    dropdown.classList.contains(
                        SELECTORS.expanded
                    );

                closeOtherDropdowns(dropdown);

                if (isExpanded) {
                    closeDropdown(dropdown);
                } else {
                    openDropdown(dropdown);
                }
            });

            // Desktop hover support.
            dropdown.addEventListener("mouseenter", () => {
                if (window.innerWidth > BREAKPOINT) {
                    openDropdown(dropdown);
                }
            });

            dropdown.addEventListener("mouseleave", () => {
                if (window.innerWidth > BREAKPOINT) {
                    closeDropdown(dropdown);
                }
            });
        });
    }

    /**
     * Open dropdown.
     */
    function openDropdown(dropdown) {
        dropdown.classList.add(SELECTORS.expanded);

        const toggle = dropdown.querySelector(
            SELECTORS.dropdownToggle
        );

        const submenu = dropdown.querySelector(
            SELECTORS.submenu
        );

        toggle?.setAttribute("aria-expanded", "true");

        if (submenu) {
            submenu.hidden = false;
        }
    }

    /**
     * Close dropdown.
     */
    function closeDropdown(dropdown) {
        dropdown.classList.remove(SELECTORS.expanded);

        const toggle = dropdown.querySelector(
            SELECTORS.dropdownToggle
        );

        const submenu = dropdown.querySelector(
            SELECTORS.submenu
        );

        toggle?.setAttribute("aria-expanded", "false");

        if (submenu) {
            submenu.hidden = true;
        }
    }

    /**
     * Close other dropdowns.
     */
    function closeOtherDropdowns(current) {
        document.querySelectorAll(
            SELECTORS.dropdown
        ).forEach(dropdown => {
            if (dropdown !== current) {
                closeDropdown(dropdown);
            }
        });
    }

    /**
     * Highlight current page.
     */
    function highlightCurrentPage() {
        const currentPath = normalizePath(
            window.location.pathname
        );

        document.querySelectorAll(
            SELECTORS.navLink
        ).forEach(link => {

            const linkUrl = new URL(
                link.href,
                window.location.origin
            );

            const linkPath = normalizePath(
                linkUrl.pathname
            );

            const isActive =
                linkPath === currentPath;

            link.classList.toggle(
                SELECTORS.active,
                isActive
            );

            if (isActive) {
                link.setAttribute(
                    "aria-current",
                    "page"
                );

                // Expand parent navigation groups.
                const parentDropdown = link.closest(
                    SELECTORS.dropdown
                );

                if (parentDropdown) {
                    openDropdown(parentDropdown);
                }
            } else {
                link.removeAttribute("aria-current");
            }
        });
    }

    /**
     * Normalize URL paths.
     */
    function normalizePath(path) {
        let normalized = decodeURIComponent(path);

        normalized = normalized.replace(/\/+$/, "");

        if (!normalized || normalized === "") {
            normalized = "/";
        }

        if (normalized.endsWith("/index.html")) {
            normalized = normalized.slice(
                0,
                -"index.html".length
            );
            normalized = normalized.replace(/\/+$/, "");
            normalized = normalized || "/";
        }

        return normalized.toLowerCase();
    }

    /**
     * Bind global events.
     */
    function bindGlobalEvents() {
        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                closeMobileMenu();

                document.querySelectorAll(
                    SELECTORS.dropdown
                ).forEach(closeDropdown);
            }
        });

        document.addEventListener("click", event => {
            const target = event.target;

            if (
                elements.menu &&
                !elements.menu.contains(target) &&
                !elements.menuToggle?.contains(target)
            ) {
                if (mobileMenuOpen) {
                    closeMobileMenu();
                }
            }

            if (!target.closest(SELECTORS.dropdown)) {
                document.querySelectorAll(
                    SELECTORS.dropdown
                ).forEach(closeDropdown);
            }
        });

        window.addEventListener(
            "scroll",
            updateScrollState,
            { passive: true }
        );

        window.addEventListener(
            "resize",
            handleResize
        );
    }

    /**
     * Update header scroll state.
     */
    function updateScrollState() {
        if (!elements.header) return;

        elements.header.classList.toggle(
            SELECTORS.scrolled,
            window.scrollY > 20
        );
    }

    /**
     * Handle viewport resizing.
     */
    function handleResize() {
        if (window.innerWidth > BREAKPOINT) {
            closeMobileMenu();
        }
    }

    /**
     * Start navigation.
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
