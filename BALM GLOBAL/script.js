/* =========================
   File: script.js (SAFE + progress autoplay)
========================= */

(() => {
  const ready = (fn) => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  };

  /* ---------- NAV (safe) ---------- */
  ready(() => {
    const nav = document.getElementById("primaryNav");
    const toggle = document.getElementById("navToggle");
    const yearEl = document.getElementById("year");

    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // If this page doesn't have nav, don't wire nav events
    if (!nav || !toggle) return;

    const setExpanded = (isOpen) => {
      toggle.setAttribute("aria-expanded", String(isOpen));
      nav.classList.toggle("is-open", isOpen);
      toggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
    };

    toggle.addEventListener("click", () => {
      const isOpen = nav.classList.contains("is-open");
      setExpanded(!isOpen);
    });

    nav.addEventListener("click", (e) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.matches("a")) setExpanded(false);
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setExpanded(false);
    });

    window.addEventListener("click", (e) => {
      const t = e.target;
      if (!(t instanceof Node)) return;

      const clickedInside = nav.contains(t) || toggle.contains(t);
      if (!clickedInside) setExpanded(false);
    });
  });

  /* ---------- IMPACT COUNT UP ---------- */
  ready(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const formatNumber = (num, decimals = 0) => {
      const n = decimals ? Number(num).toFixed(decimals) : Math.round(num).toString();
      const parts = n.split(".");
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      return parts.join(".");
    };

    const animateCount = (el) => {
      const target = Number(el.dataset.target || "0");
      const suffix = el.dataset.suffix || "";
      const prefix = el.dataset.prefix || "";
      const duration = Number(el.dataset.duration || "1600");
      const decimals = Number(el.dataset.decimals || "0");

      if (prefersReduced) {
        el.textContent = `${prefix}${formatNumber(target, decimals)}${suffix}`;
        return;
      }

      const startTime = performance.now();
      const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

      const tick = (now) => {
        const t = Math.min((now - startTime) / duration, 1);
        const value = target * easeOutCubic(t);
        el.textContent = `${prefix}${formatNumber(value, decimals)}${suffix}`;
        if (t < 1) requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    };

    const numbers = document.querySelectorAll(".impact__number");
    if (!numbers.length) return;

    let hasAnimated = false;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && !hasAnimated) {
          hasAnimated = true;
          numbers.forEach(animateCount);
          observer.disconnect();
          break;
        }
      }
    }, { threshold: 0.35 });

    const section = document.querySelector("#impact") || numbers[0];
    observer.observe(section);
  });

  /* ---------- TEAM CAROUSEL (safe) ---------- */
  ready(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

    document.querySelectorAll(".teamCarousel").forEach((root) => {
      const viewport = root.querySelector(".teamCarousel__viewport");
      const cards = Array.from(root.querySelectorAll(".teamCard"));
      const prevBtn = root.querySelector(".teamCarousel__nav--prev");
      const nextBtn = root.querySelector(".teamCarousel__nav--next");

      const section = root.closest("section") || root.parentElement;
      const dotsWrap =
        (section && section.querySelector(".teamCarousel__dots")) ||
        root.querySelector(".teamCarousel__dots");

      if (!viewport || !cards.length || !prevBtn || !nextBtn || !dotsWrap) return;

      dotsWrap.innerHTML = cards
        .map((_, i) => `<button class="teamCarousel__dot" type="button" aria-label="Go to member ${i + 1}" data-i="${i}"></button>`)
        .join("");

      const dots = Array.from(dotsWrap.querySelectorAll(".teamCarousel__dot"));

      const getStep = () => {
        const first = cards[0];
        const second = cards[1];
        if (!first) return 0;
        if (!second) return first.getBoundingClientRect().width;
        return second.getBoundingClientRect().left - first.getBoundingClientRect().left;
      };

      const getIndex = () => {
        const step = getStep();
        if (!step) return 0;
        return clamp(Math.round(viewport.scrollLeft / step), 0, cards.length - 1);
      };

      const scrollToIndex = (i) => {
        const step = getStep();
        viewport.scrollTo({
          left: step * clamp(i, 0, cards.length - 1),
          behavior: prefersReduced ? "auto" : "smooth",
        });
      };

      const syncUI = () => {
        const i = getIndex();
        dots.forEach((d) => d.classList.toggle("is-active", Number(d.dataset.i) === i));
        prevBtn.disabled = i === 0;
        nextBtn.disabled = i === cards.length - 1;
      };

      prevBtn.addEventListener("click", () => scrollToIndex(getIndex() - 1));
      nextBtn.addEventListener("click", () => scrollToIndex(getIndex() + 1));

      dotsWrap.addEventListener("click", (e) => {
        const btn = e.target.closest(".teamCarousel__dot");
        if (!btn) return;
        scrollToIndex(Number(btn.dataset.i));
      });

      viewport.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") scrollToIndex(getIndex() - 1);
        if (e.key === "ArrowRight") scrollToIndex(getIndex() + 1);
      });

      let raf = 0;
      viewport.addEventListener("scroll", () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(syncUI);
      });

      window.addEventListener("resize", syncUI);

      syncUI();
    });
  });

  /* ---------- TESTIMONIALS CAROUSEL + AUTOPLAY + PROGRESS BAR ---------- */
  ready(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

    function initTestimonialsCarousel(root) {
      const viewport = root.querySelector(".tCarousel__viewport");
      const cards = Array.from(root.querySelectorAll(".tCard"));
      const prevBtn = root.querySelector(".tCarousel__nav--prev");
      const nextBtn = root.querySelector(".tCarousel__nav--next");

      const section = root.closest(".testimonials") || root.closest("section") || root.parentElement;
      const dotsWrap =
        (section && section.querySelector(".tCarousel__dots")) ||
        root.querySelector(".tCarousel__dots");

      // ✅ progress bar element
      const progressEl =
        (section && section.querySelector(".tCarousel__progress span")) ||
        root.querySelector(".tCarousel__progress span");

      if (!viewport || !cards.length || !prevBtn || !nextBtn || !dotsWrap) return;

      // Build dots
      dotsWrap.innerHTML = cards
        .map((_, i) => `<button class="tCarousel__dot" type="button" aria-label="Go to testimonial ${i + 1}" data-i="${i}"></button>`)
        .join("");

      const dots = Array.from(dotsWrap.querySelectorAll(".tCarousel__dot"));

      const getStep = () => {
        const first = cards[0];
        const second = cards[1];
        if (!first) return 0;
        if (!second) return first.getBoundingClientRect().width;
        return second.getBoundingClientRect().left - first.getBoundingClientRect().left;
      };

      const getIndex = () => {
        const step = getStep();
        if (!step) return 0;
        return clamp(Math.round(viewport.scrollLeft / step), 0, cards.length - 1);
      };

      const scrollToIndex = (i) => {
        const step = getStep();
        viewport.scrollTo({
          left: step * clamp(i, 0, cards.length - 1),
          behavior: prefersReduced ? "auto" : "smooth",
        });
      };

      const syncUI = () => {
        const i = getIndex();
        dots.forEach((d) => d.classList.toggle("is-active", Number(d.dataset.i) === i));
        prevBtn.disabled = i === 0;
        nextBtn.disabled = i === cards.length - 1;
      };

      // Autoplay (defaults to true) + YOUR 3s interval
      const autoplayEnabled = (root.dataset.autoplay ?? "true") === "true" && !prefersReduced;
      const intervalMs = Number(root.dataset.interval || "3000"); // ✅ default 3s
      const restartDelayMs = 6500;

      // Progress helpers
      const restartProgress = () => {
        if (!progressEl || !autoplayEnabled) return;

        // Restart CSS animation cleanly
        progressEl.style.animation = "none";
        progressEl.offsetHeight; // force reflow
        progressEl.style.animation = `tFill ${intervalMs}ms linear forwards`;
        progressEl.style.animationPlayState = "running";
      };

      const pauseProgress = () => {
        if (!progressEl) return;
        progressEl.style.animationPlayState = "paused";
      };

      const resumeProgress = () => {
        if (!progressEl) return;
        progressEl.style.animationPlayState = "running";
      };

      let timer = null;
      let paused = false;
      let restartTimeout = null;

      const stopAutoplay = () => {
        if (timer) clearInterval(timer);
        timer = null;
      };

      const startAutoplay = () => {
        if (!autoplayEnabled || paused || timer) return;

        restartProgress();

        timer = setInterval(() => {
          const i = getIndex();
          scrollToIndex((i + 1) % cards.length);
          restartProgress();
        }, intervalMs);
      };

      const pause = () => {
        paused = true;
        stopAutoplay();
        pauseProgress();
      };

      const resume = () => {
        paused = false;
        resumeProgress();
        startAutoplay();
      };

      const userInteracted = () => {
        if (!autoplayEnabled) return;

        stopAutoplay();
        pauseProgress();

        if (restartTimeout) clearTimeout(restartTimeout);
        restartTimeout = setTimeout(() => {
          if (!paused && !document.hidden) startAutoplay();
        }, restartDelayMs);
      };

      // Controls
      prevBtn.addEventListener("click", () => { scrollToIndex(getIndex() - 1); userInteracted(); });
      nextBtn.addEventListener("click", () => { scrollToIndex(getIndex() + 1); userInteracted(); });

      dotsWrap.addEventListener("click", (e) => {
        const btn = e.target.closest(".tCarousel__dot");
        if (!btn) return;
        scrollToIndex(Number(btn.dataset.i));
        userInteracted();
      });

      viewport.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") { scrollToIndex(getIndex() - 1); userInteracted(); }
        if (e.key === "ArrowRight") { scrollToIndex(getIndex() + 1); userInteracted(); }
      });

      // Sync on scroll
      let raf = 0;
      viewport.addEventListener("scroll", () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(syncUI);
      });

      window.addEventListener("resize", syncUI);

      // Pause/resume behavior
      root.addEventListener("pointerenter", pause);
      root.addEventListener("pointerleave", () => { if (!document.hidden) resume(); });

      root.addEventListener("focusin", pause);
      root.addEventListener("focusout", (e) => {
        if (!root.contains(e.relatedTarget) && !document.hidden) resume();
      });

      viewport.addEventListener("touchstart", () => { pause(); userInteracted(); }, { passive: true });
      viewport.addEventListener("touchend", () => { if (!document.hidden) resume(); }, { passive: true });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) pause();
        else resume();
      });

      // Init
      syncUI();
      startAutoplay();
    }

    document.querySelectorAll(".tCarousel").forEach(initTestimonialsCarousel);
  });
})();

(() => {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  const boot = () => {
    document.querySelectorAll(".vCarousel").forEach(initVideoCarousel);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  function initVideoCarousel(root) {
    const viewport = root.querySelector(".vCarousel__viewport");
    const cards = Array.from(root.querySelectorAll(".vCard"));
    const prevBtn = root.querySelector(".vCarousel__nav--prev");
    const nextBtn = root.querySelector(".vCarousel__nav--next");

    const section = root.closest(".video-testimonials") || root.closest("section") || root.parentElement;
    const dotsWrap = section?.querySelector(".vCarousel__dots") || root.querySelector(".vCarousel__dots");

    const modal = section?.querySelector(".vModal");
    const iframe = section?.querySelector(".vModal__frame");

    if (!viewport || !cards.length || !prevBtn || !nextBtn || !dotsWrap) return;

    // Build dots
    dotsWrap.innerHTML = cards
      .map((_, i) => `<button class="vCarousel__dot" type="button" aria-label="Go to video ${i + 1}" data-i="${i}"></button>`)
      .join("");

    const dots = Array.from(dotsWrap.querySelectorAll(".vCarousel__dot"));

    const getStep = () => {
      const first = cards[0];
      const second = cards[1];
      if (!first) return 0;
      if (!second) return first.getBoundingClientRect().width;
      return second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    };

    const getIndex = () => {
      const step = getStep();
      if (!step) return 0;
      return clamp(Math.round(viewport.scrollLeft / step), 0, cards.length - 1);
    };

    const scrollToIndex = (i) => {
      const step = getStep();
      viewport.scrollTo({
        left: step * clamp(i, 0, cards.length - 1),
        behavior: prefersReduced ? "auto" : "smooth",
      });
    };

    const syncUI = () => {
      const i = getIndex();
      dots.forEach((d) => d.classList.toggle("is-active", Number(d.dataset.i) === i));
      prevBtn.disabled = i === 0;
      nextBtn.disabled = i === cards.length - 1;
    };

    // Controls
    prevBtn.addEventListener("click", () => scrollToIndex(getIndex() - 1));
    nextBtn.addEventListener("click", () => scrollToIndex(getIndex() + 1));

    dotsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest(".vCarousel__dot");
      if (!btn) return;
      scrollToIndex(Number(btn.dataset.i));
    });

    viewport.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") scrollToIndex(getIndex() - 1);
      if (e.key === "ArrowRight") scrollToIndex(getIndex() + 1);
    });

    let raf = 0;
    viewport.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(syncUI);
    });
    window.addEventListener("resize", syncUI);

    syncUI();

    // --- Modal play logic
    if (!modal || !iframe) return;

    const openModal = (src) => {
      iframe.src = src;
      modal.hidden = false;
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    };

    const closeModal = () => {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
      iframe.src = ""; // stops video
      document.body.style.overflow = "";
    };

    // Click play button
    section.addEventListener("click", (e) => {
      const playBtn = e.target.closest(".vCard__play");
      if (playBtn && playBtn.dataset.video) {
        openModal(playBtn.dataset.video);
        return;
      }

      const closer = e.target.closest("[data-vclose]");
      if (closer) closeModal();
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) closeModal();
    });
  }
})();

document.addEventListener("DOMContentLoaded", function () {
  const revealGroups = [
    { selector: ".section__title, .section__subtitle, .about-banner__title, .about-banner__subtitle, .success-stories__title, .success-stories__subtitle, .testimonials__title, .testimonials__subtitle, .community-cta__title, .community-cta__subtitle, .impact__title", className: "reveal-up" },

    { selector: ".partner-why__left, .story-content, .bb-hero__content", className: "reveal-left" },

    { selector: ".partner-why__right, .story-imageWrap, .bb-hero__media", className: "reveal-right" },

    { selector: ".card, .cta, .cta-card, .mv-card, .impact__stat, .success-stories__stat, .tCard, .teamCard, .vCard", className: "reveal-scale" }
  ];

  revealGroups.forEach(group => {
    document.querySelectorAll(group.selector).forEach((el, index) => {
      el.classList.add(group.className);

      const delayStep = (index % 6) + 1;
      el.classList.add(`reveal-delay-${delayStep}`);
    });
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.14,
    rootMargin: "0px 0px -60px 0px"
  });

  document.querySelectorAll(".reveal-up, .reveal-left, .reveal-right, .reveal-scale").forEach((el) => {
    observer.observe(el);
  });
});

document.addEventListener("DOMContentLoaded", function () {
  const carousels = document.querySelectorAll(".vCarousel");

  carousels.forEach((carousel) => {
    const viewport = carousel.querySelector(".vCarousel__viewport");
    const track = carousel.querySelector(".vCarousel__track");
    const cards = Array.from(carousel.querySelectorAll(".vCard"));
    const prevBtn = carousel.querySelector(".vCarousel__nav--prev");
    const nextBtn = carousel.querySelector(".vCarousel__nav--next");

    if (!viewport || !track || !cards.length) return;

    let currentIndex = 0;
    let autoplay = null;
    let hasStarted = false;

    function getGap() {
      const styles = window.getComputedStyle(track);
      return parseFloat(styles.columnGap || styles.gap || 0);
    }

    function getCardsPerView() {
      if (window.innerWidth <= 980) return 1;
      return 2; // desktop/tablet shows 2
    }

    function getMaxIndex() {
      return Math.max(0, cards.length - getCardsPerView());
    }

    function updateActiveCards() {
      const perView = getCardsPerView();

      cards.forEach((card, index) => {
        card.classList.remove("is-active", "is-next");

        if (index === currentIndex) {
          card.classList.add("is-active");
        } else if (index === currentIndex + 1 && perView > 1) {
          card.classList.add("is-next");
        }
      });
    }

    function moveTo(index, smooth = true) {
      const cardWidth = cards[0].offsetWidth;
      const gap = getGap();
      const maxIndex = getMaxIndex();

      currentIndex = Math.max(0, Math.min(index, maxIndex));

      const offset = currentIndex * (cardWidth + gap);

      track.style.transition = smooth
        ? "transform 0.75s cubic-bezier(0.22, 1, 0.36, 1)"
        : "none";
      track.style.transform = `translateX(-${offset}px)`;

      updateActiveCards();

      if (prevBtn) prevBtn.disabled = currentIndex === 0;
      if (nextBtn) nextBtn.disabled = currentIndex >= maxIndex;
    }

    function nextSlide() {
      const maxIndex = getMaxIndex();
      const nextIndex = currentIndex >= maxIndex ? 0 : currentIndex + 1;
      moveTo(nextIndex, true);
    }

    function prevSlide() {
      const maxIndex = getMaxIndex();
      const prevIndex = currentIndex <= 0 ? maxIndex : currentIndex - 1;
      moveTo(prevIndex, true);
    }

    function startAutoplay() {
      if (autoplay) return;
      autoplay = setInterval(nextSlide, 2600);
    }

    function stopAutoplay() {
      clearInterval(autoplay);
      autoplay = null;
    }

    // Start only when visitor reaches this section
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (!hasStarted) {
              moveTo(0, false);
              hasStarted = true;
            }
            startAutoplay();
          } else {
            stopAutoplay();
          }
        });
      },
      {
        threshold: 0.35,
      }
    );

    observer.observe(carousel);

    // Pause on hover / touch interaction
    carousel.addEventListener("mouseenter", stopAutoplay);
    carousel.addEventListener("mouseleave", startAutoplay);
    carousel.addEventListener("touchstart", stopAutoplay, { passive: true });
    carousel.addEventListener("touchend", startAutoplay, { passive: true });

    // Nav buttons
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        stopAutoplay();
        nextSlide();
        startAutoplay();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        stopAutoplay();
        prevSlide();
        startAutoplay();
      });
    }

    // Keep layout correct on resize
    window.addEventListener("resize", () => {
      moveTo(currentIndex, false);
    });

    moveTo(0, false);
  });
});


document.addEventListener("DOMContentLoaded", function () {
  const testimonialCarousels = document.querySelectorAll(".tCarousel");

  testimonialCarousels.forEach((carousel) => {
    const viewport = carousel.querySelector(".tCarousel__viewport");
    const track = carousel.querySelector(".tCarousel__track");
    const cards = Array.from(carousel.querySelectorAll(".tCard"));
    const prevBtn = carousel.querySelector(".tCarousel__nav--prev");
    const nextBtn = carousel.querySelector(".tCarousel__nav--next");
    const dotsWrap = carousel.parentElement.querySelector(".tCarousel__dots");
    const progressBar = carousel.parentElement.querySelector(".tCarousel__progress span");

    if (!viewport || !track || !cards.length) return;

    let currentIndex = 0;
    let autoplay = null;
    let hasStarted = false;
    const interval = Number(carousel.dataset.interval) || 4500;

    function getGap() {
      const styles = window.getComputedStyle(track);
      return parseFloat(styles.gap || styles.columnGap || 0);
    }

    function getCardsPerView() {
      if (window.innerWidth <= 640) return 1;
      if (window.innerWidth <= 980) return 2;
      return 3;
    }

    function getMaxIndex() {
      return Math.max(0, cards.length - getCardsPerView());
    }

    function resetProgress() {
      if (!progressBar) return;
      progressBar.style.animation = "none";
      progressBar.offsetHeight;
      progressBar.style.animation = `tAutoFill ${interval}ms linear forwards`;
      progressBar.style.animationPlayState = autoplay ? "running" : "paused";
    }

    function pauseProgress() {
      if (progressBar) progressBar.style.animationPlayState = "paused";
    }

    function playProgress() {
      if (progressBar) progressBar.style.animationPlayState = "running";
    }

    function buildDots() {
      if (!dotsWrap) return;
      dotsWrap.innerHTML = "";

      const totalDots = getMaxIndex() + 1;

      for (let i = 0; i < totalDots; i++) {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "tCarousel__dot";
        dot.setAttribute("aria-label", `Go to testimonial group ${i + 1}`);

        dot.addEventListener("click", () => {
          stopAutoplay();
          moveTo(i, true);
          startAutoplay();
        });

        dotsWrap.appendChild(dot);
      }
    }

    function updateDots() {
      if (!dotsWrap) return;
      const dots = dotsWrap.querySelectorAll(".tCarousel__dot");
      dots.forEach((dot, index) => {
        dot.classList.toggle("is-active", index === currentIndex);
      });
    }

    function updateActiveCards() {
      const perView = getCardsPerView();

      cards.forEach((card, index) => {
        card.classList.remove("is-active", "is-next", "is-third");

        if (index === currentIndex) {
          card.classList.add("is-active");
        } else if (index === currentIndex + 1 && perView >= 2) {
          card.classList.add("is-next");
        } else if (index === currentIndex + 2 && perView >= 3) {
          card.classList.add("is-third");
        }
      });
    }

    function moveTo(index, smooth = true) {
      const cardWidth = cards[0].offsetWidth;
      const gap = getGap();
      const maxIndex = getMaxIndex();

      currentIndex = Math.max(0, Math.min(index, maxIndex));

      const offset = currentIndex * (cardWidth + gap);

      track.style.transition = smooth
        ? "transform 0.75s cubic-bezier(0.22, 1, 0.36, 1)"
        : "none";

      track.style.transform = `translateX(-${offset}px)`;

      updateActiveCards();
      updateDots();

      if (prevBtn) prevBtn.disabled = currentIndex === 0;
      if (nextBtn) nextBtn.disabled = currentIndex >= maxIndex;

      resetProgress();
    }

    function nextSlide() {
      const maxIndex = getMaxIndex();
      const nextIndex = currentIndex >= maxIndex ? 0 : currentIndex + 1;
      moveTo(nextIndex, true);
    }

    function prevSlide() {
      const maxIndex = getMaxIndex();
      const prevIndex = currentIndex <= 0 ? maxIndex : currentIndex - 1;
      moveTo(prevIndex, true);
    }

    function startAutoplay() {
      if (autoplay) return;
      autoplay = setInterval(nextSlide, interval);
      playProgress();
      resetProgress();
    }

    function stopAutoplay() {
      clearInterval(autoplay);
      autoplay = null;
      pauseProgress();
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        stopAutoplay();
        nextSlide();
        startAutoplay();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        stopAutoplay();
        prevSlide();
        startAutoplay();
      });
    }

    carousel.addEventListener("mouseenter", stopAutoplay);
    carousel.addEventListener("mouseleave", startAutoplay);
    carousel.addEventListener("touchstart", stopAutoplay, { passive: true });
    carousel.addEventListener("touchend", startAutoplay, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (!hasStarted) {
              buildDots();
              moveTo(0, false);
              hasStarted = true;
            }
            startAutoplay();
          } else {
            stopAutoplay();
          }
        });
      },
      { threshold: 0.35 }
    );

    observer.observe(carousel);

    window.addEventListener("resize", () => {
      buildDots();
      moveTo(currentIndex, false);
    });

    buildDots();
    moveTo(0, false);
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const links = document.querySelectorAll(".sp-anchor-link");
  const sections = [
    document.querySelector("#service-catalog"),
    document.querySelector("#how-we-work"),
    document.querySelector("#results-proof"),
    document.querySelector("#book-call")
  ].filter(Boolean);

  if (!links.length || !sections.length) return;

  const linkMap = new Map(
    [...links].map((link) => [link.getAttribute("href"), link])
  );

  const setActiveLink = (id) => {
    links.forEach((link) => link.classList.remove("is-active"));
    const activeLink = linkMap.get(`#${id}`);
    if (activeLink) activeLink.classList.add("is-active");
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

      if (visible.length > 0) {
        setActiveLink(visible[0].target.id);
      }
    },
    {
      rootMargin: "-35% 0px -45% 0px",
      threshold: [0.2, 0.35, 0.5, 0.7]
    }
  );

  sections.forEach((section) => observer.observe(section));

  links.forEach((link) => {
    link.addEventListener("click", () => {
      links.forEach((item) => item.classList.remove("is-active"));
      link.classList.add("is-active");
    });
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const carousel = document.querySelector(".ap-teamCarousel");

  if (!carousel) return;

  const viewport = carousel.querySelector(".ap-teamCarousel__viewport");
  const track = carousel.querySelector(".ap-teamCarousel__track");
  const cards = Array.from(carousel.querySelectorAll(".ap-teamCard"));
  const prevBtn = carousel.querySelector(".ap-teamCarousel__nav--prev");
  const nextBtn = carousel.querySelector(".ap-teamCarousel__nav--next");
  const dotsWrap = carousel.querySelector(".ap-teamCarousel__dots");

  if (!viewport || !track || !cards.length || !prevBtn || !nextBtn || !dotsWrap) return;

  let currentPage = 0;
  let isTicking = false;

  const getCardsPerView = () => {
    if (window.innerWidth <= 760) return 1;
    if (window.innerWidth <= 1100) return 2;
    return 3;
  };

  const getTotalPages = () => {
    return Math.max(1, Math.ceil(cards.length / getCardsPerView()));
  };

  const getPageCardIndex = (pageIndex) => {
    return Math.min(pageIndex * getCardsPerView(), cards.length - 1);
  };

  const buildDots = () => {
    const totalPages = getTotalPages();
    dotsWrap.innerHTML = "";

    for (let i = 0; i < totalPages; i += 1) {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "ap-teamCarousel__dot";
      dot.setAttribute("aria-label", `Go to team page ${i + 1}`);

      dot.addEventListener("click", () => {
        scrollToPage(i);
      });

      dotsWrap.appendChild(dot);
    }
  };

  const updateDots = () => {
    const dots = Array.from(dotsWrap.querySelectorAll(".ap-teamCarousel__dot"));
    dots.forEach((dot, index) => {
      dot.classList.toggle("is-active", index === currentPage);
      dot.setAttribute("aria-current", index === currentPage ? "true" : "false");
    });
  };

  const updateButtons = () => {
    const lastPage = getTotalPages() - 1;
    prevBtn.disabled = currentPage <= 0;
    nextBtn.disabled = currentPage >= lastPage;
  };

  const updateUI = () => {
    updateDots();
    updateButtons();
  };

  const scrollToPage = (pageIndex, smooth = true) => {
    const lastPage = getTotalPages() - 1;
    currentPage = Math.max(0, Math.min(pageIndex, lastPage));

    const cardIndex = getPageCardIndex(currentPage);
    const targetCard = cards[cardIndex];

    if (!targetCard) return;

    viewport.scrollTo({
      left: targetCard.offsetLeft,
      behavior: smooth ? "smooth" : "auto"
    });

    updateUI();
  };

  const syncPageToScroll = () => {
    const totalPages = getTotalPages();
    let closestPage = 0;
    let smallestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < totalPages; i += 1) {
      const cardIndex = getPageCardIndex(i);
      const card = cards[cardIndex];
      if (!card) continue;

      const distance = Math.abs(viewport.scrollLeft - card.offsetLeft);

      if (distance < smallestDistance) {
        smallestDistance = distance;
        closestPage = i;
      }
    }

    currentPage = closestPage;
    updateUI();
  };

  prevBtn.addEventListener("click", () => {
    scrollToPage(currentPage - 1);
  });

  nextBtn.addEventListener("click", () => {
    scrollToPage(currentPage + 1);
  });

  viewport.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollToPage(currentPage - 1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollToPage(currentPage + 1);
    }
  });

  viewport.addEventListener("scroll", () => {
    if (isTicking) return;

    isTicking = true;
    requestAnimationFrame(() => {
      syncPageToScroll();
      isTicking = false;
    });
  });

  window.addEventListener("resize", () => {
    buildDots();
    scrollToPage(currentPage, false);
  });

  buildDots();
  scrollToPage(0, false);
});

document.addEventListener("DOMContentLoaded", () => {
  const counters = document.querySelectorAll(".ap-stat__number");

  if (!counters.length) return;

  const animateCounter = (counter) => {
    const target = Number(counter.dataset.target || 0);
    const suffix = counter.dataset.suffix || "";
    const duration = 1600;
    const startTime = performance.now();

    const step = (currentTime) => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.floor(target * eased);

      counter.textContent = `${value}${suffix}`;

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        counter.textContent = `${target}${suffix}`;
      }
    };

    requestAnimationFrame(step);
  };

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        obs.unobserve(entry.target);
      });
    },
    {
      threshold: 0.45
    }
  );

  counters.forEach((counter) => observer.observe(counter));
});

document.addEventListener("DOMContentLoaded", () => {
  const carousel = document.querySelector(".tp-carousel");

  if (carousel) {
    const viewport = carousel.querySelector(".tp-carousel__viewport");
    const cards = Array.from(carousel.querySelectorAll(".tp-card"));
    const prevBtn = document.querySelector(".tp-carousel__nav--prev");
    const nextBtn = document.querySelector(".tp-carousel__nav--next");
    const dotsWrap = carousel.querySelector(".tp-carousel__dots");

    let currentPage = 0;
    let isTicking = false;

    const getCardsPerView = () => {
      if (window.innerWidth <= 760) return 1;
      if (window.innerWidth <= 1100) return 2;
      return 3;
    };

    const getTotalPages = () => Math.max(1, Math.ceil(cards.length / getCardsPerView()));

    const getPageCardIndex = (pageIndex) => {
      return Math.min(pageIndex * getCardsPerView(), cards.length - 1);
    };

    const buildDots = () => {
      const totalPages = getTotalPages();
      dotsWrap.innerHTML = "";

      for (let i = 0; i < totalPages; i += 1) {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "tp-carousel__dot";
        dot.setAttribute("aria-label", `Go to testimonial page ${i + 1}`);

        dot.addEventListener("click", () => {
          scrollToPage(i);
        });

        dotsWrap.appendChild(dot);
      }
    };

    const updateDots = () => {
      const dots = Array.from(dotsWrap.querySelectorAll(".tp-carousel__dot"));
      dots.forEach((dot, index) => {
        dot.classList.toggle("is-active", index === currentPage);
        dot.setAttribute("aria-current", index === currentPage ? "true" : "false");
      });
    };

    const updateButtons = () => {
      const lastPage = getTotalPages() - 1;
      if (prevBtn) prevBtn.disabled = currentPage <= 0;
      if (nextBtn) nextBtn.disabled = currentPage >= lastPage;
    };

    const updateUI = () => {
      updateDots();
      updateButtons();
    };

    const scrollToPage = (pageIndex, smooth = true) => {
      const lastPage = getTotalPages() - 1;
      currentPage = Math.max(0, Math.min(pageIndex, lastPage));

      const cardIndex = getPageCardIndex(currentPage);
      const targetCard = cards[cardIndex];

      if (!targetCard) return;

      viewport.scrollTo({
        left: targetCard.offsetLeft,
        behavior: smooth ? "smooth" : "auto"
      });

      updateUI();
    };

    const syncPageToScroll = () => {
      const totalPages = getTotalPages();
      let closestPage = 0;
      let smallestDistance = Number.POSITIVE_INFINITY;

      for (let i = 0; i < totalPages; i += 1) {
        const cardIndex = getPageCardIndex(i);
        const card = cards[cardIndex];
        if (!card) continue;

        const distance = Math.abs(viewport.scrollLeft - card.offsetLeft);

        if (distance < smallestDistance) {
          smallestDistance = distance;
          closestPage = i;
        }
      }

      currentPage = closestPage;
      updateUI();
    };

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        scrollToPage(currentPage - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        scrollToPage(currentPage + 1);
      });
    }

    viewport.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        scrollToPage(currentPage - 1);
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        scrollToPage(currentPage + 1);
      }
    });

    viewport.addEventListener("scroll", () => {
      if (isTicking) return;

      isTicking = true;
      requestAnimationFrame(() => {
        syncPageToScroll();
        isTicking = false;
      });
    });

    window.addEventListener("resize", () => {
      buildDots();
      scrollToPage(currentPage, false);
    });

    buildDots();
    scrollToPage(0, false);
  }

  const modal = document.querySelector(".tp-videoModal");
  const iframe = modal ? modal.querySelector(".tp-videoModal__frame") : null;
  const openButtons = document.querySelectorAll(".tp-videoCard__poster");
  const closeButtons = document.querySelectorAll("[data-tp-close]");

  if (modal && iframe && openButtons.length) {
    const openModal = (videoUrl) => {
      iframe.src = videoUrl;
      modal.hidden = false;
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    };

    const closeModal = () => {
      iframe.src = "";
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };

    openButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const videoUrl = button.dataset.video;
        if (!videoUrl) return;
        openModal(videoUrl);
      });
    });

    closeButtons.forEach((button) => {
      button.addEventListener("click", closeModal);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) {
        closeModal();
      }
    });
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const footerYear = document.getElementById("footerYear");
  if (footerYear) {
    footerYear.textContent = new Date().getFullYear();
  }

  const faqButtons = document.querySelectorAll(".ppg-faqItem__btn");

  faqButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const item = button.closest(".ppg-faqItem");
      const panel = item ? item.querySelector(".ppg-faqItem__panel") : null;
      const isExpanded = button.getAttribute("aria-expanded") === "true";

      if (!item || !panel) return;

      faqButtons.forEach((otherButton) => {
        const otherItem = otherButton.closest(".ppg-faqItem");
        const otherPanel = otherItem ? otherItem.querySelector(".ppg-faqItem__panel") : null;

        if (!otherItem || !otherPanel) return;

        otherButton.setAttribute("aria-expanded", "false");
        otherItem.classList.remove("is-open");
        otherPanel.hidden = true;
      });

      if (!isExpanded) {
        button.setAttribute("aria-expanded", "true");
        item.classList.add("is-open");
        panel.hidden = false;
      }
    });
  });
});