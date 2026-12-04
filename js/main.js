(function () {
  "use strict";

  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const sidebar = document.getElementById("sidebar");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const searchInput = document.getElementById("docSearch");
  const searchStatus = document.getElementById("searchStatus");
  const searchCount = document.getElementById("searchCount");
  const clearSearchBtn = document.getElementById("clearSearch");
  const tocList = document.getElementById("tocList");

  /* ------------------------------------------------------------------------
     Theme Toggle (persisted in localStorage)
     ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (themeToggle) {
      themeToggle.textContent = theme === "dark" ? "☀ Light" : "☾ Dark";
    }
  }

  const savedTheme = localStorage.getItem("spring-gen-theme") || "dark";
  applyTheme(savedTheme);

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      localStorage.setItem("spring-gen-theme", next);
      applyTheme(next);
    });
  }

  /* ------------------------------------------------------------------------
     Mobile Sidebar Drawer
     ------------------------------------------------------------------------ */
  if (mobileMenuBtn && sidebar) {
    mobileMenuBtn.addEventListener("click", () => {
      const isOpen = sidebar.classList.toggle("open");
      mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    sidebar.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        sidebar.classList.remove("open");
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ------------------------------------------------------------------------
     Installation Tabs
     ------------------------------------------------------------------------ */
  document.querySelectorAll("[data-tabs]").forEach((tabContainer) => {
    const buttons = tabContainer.querySelectorAll(".tab-btn");
    const panels = tabContainer.querySelectorAll(".tab-panel");

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-tab");

        buttons.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        panels.forEach((p) => {
          p.classList.toggle("active", p.getAttribute("data-panel") === target);
        });
      });
    });
  });

  /* ------------------------------------------------------------------------
     Copy Code Buttons
     ------------------------------------------------------------------------ */
  document.querySelectorAll(".code-block").forEach((block) => {
    const btn = block.querySelector(".copy-btn");
    const code = block.querySelector("pre code");
    if (!btn || !code) return;

    btn.addEventListener("click", async () => {
      const text = code.innerText.trim();
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied!";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = "Copy";
          btn.classList.remove("copied");
        }, 1600);
      } catch {
        btn.textContent = "Failed";
        setTimeout(() => {
          btn.textContent = "Copy";
        }, 1600);
      }
    });
  });

  /* ------------------------------------------------------------------------
     Interactive Command Builder
     ------------------------------------------------------------------------ */
  const cbProject = document.getElementById("cbProject");
  const cbGroup = document.getElementById("cbGroup");
  const cbJava = document.getElementById("cbJava");
  const cbBoot = document.getElementById("cbBoot");
  const cbOutput = document.getElementById("cbOutput");
  const cbDeps = document.getElementById("cbDeps");
  const cbOutputCmd = document.getElementById("cbOutputCmd");
  const flagCheckboxes = document.querySelectorAll("[data-flag]");

  function updateCommandBuilder() {
    if (!cbOutputCmd) return;

    const parts = ["spring-gen", "create"];
    const project = (cbProject?.value || "myapp").trim() || "myapp";
    parts.push(project);

    const group = cbGroup?.value.trim();
    if (group && group !== "com.devata") parts.push("-g", group);

    const java = cbJava?.value.trim();
    if (java && java !== "25") parts.push("-j", java);

    const boot = cbBoot?.value.trim();
    if (boot && boot !== "4.0.0") parts.push("-b", boot);

    const out = cbOutput?.value.trim();
    if (out && out !== ".") parts.push("-o", out);

    const deps = cbDeps?.value.trim();
    if (deps) parts.push("-d", deps.replace(/\s+/g, ""));

    flagCheckboxes.forEach((box) => {
      if (box.checked) {
        parts.push(box.getAttribute("data-flag"));
      }
    });

    cbOutputCmd.textContent = parts.join(" ");
  }

  [cbProject, cbGroup, cbJava, cbBoot, cbOutput, cbDeps].forEach((input) => {
    input?.addEventListener("input", updateCommandBuilder);
  });
  flagCheckboxes.forEach((box) => {
    box.addEventListener("change", updateCommandBuilder);
  });
  updateCommandBuilder();

  /* ------------------------------------------------------------------------
     Table of Contents & Scroll-Spy
     ------------------------------------------------------------------------ */
  const sections = Array.from(document.querySelectorAll(".doc-section"));
  const sidebarLinks = Array.from(document.querySelectorAll(".sidebar .nav-link"));

  if (tocList) {
    sections.forEach((sec) => {
      const id = sec.id;
      const title = sec.getAttribute("data-title");
      if (!id || !title) return;

      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `#${id}`;
      a.textContent = title;
      li.appendChild(a);
      tocList.appendChild(li);
    });
  }

  const tocLinks = tocList ? Array.from(tocList.querySelectorAll("a")) : [];

  function setActiveNav(id) {
    sidebarLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === `#${id}`);
    });
    tocLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === `#${id}`);
    });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.find((entry) => entry.isIntersecting);
      if (visible) {
        setActiveNav(visible.target.id);
      }
    },
    { rootMargin: "-20% 0px -65% 0px", threshold: 0.01 }
  );

  sections.forEach((sec) => observer.observe(sec));

  /* ------------------------------------------------------------------------
     Client-Side Documentation Search Filter
     ------------------------------------------------------------------------ */
  function applySearch(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
      sections.forEach((sec) => sec.classList.remove("hidden-by-search"));
      searchStatus?.classList.remove("visible");
      return;
    }

    let matches = 0;
    sections.forEach((sec) => {
      const hit = sec.textContent.toLowerCase().includes(q);
      sec.classList.toggle("hidden-by-search", !hit);
      if (hit) matches++;
    });

    if (searchCount && searchStatus) {
      searchCount.textContent =
        matches === 0
          ? `No sections match "${query}"`
          : `Showing ${matches} matching section${matches === 1 ? "" : "s"} for "${query}"`;
      searchStatus.classList.add("visible");
    }
  }

  searchInput?.addEventListener("input", (e) => applySearch(e.target.value));
  clearSearchBtn?.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    applySearch("");
    searchInput?.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (
      e.key === "/" &&
      document.activeElement !== searchInput &&
      !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      searchInput?.focus();
    }
  });
})();
