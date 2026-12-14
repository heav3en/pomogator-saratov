/* ============================================================
   ПОМОГАТОР — интерактив
   ============================================================ */

(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const config = window.SITE_CONFIG || {};

  /* ---------- Year ---------- */
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Header + progress ---------- */
  const header = $("#header");
  const progress = $("#scrollProgress");

  function onScroll() {
    const y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle("is-scrolled", y > 24);
    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = max > 0 ? ((y / max) * 100).toFixed(2) + "%" : "0%";
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  const burger = $("#burger");
  const menu = $("#mobileMenu");
  const menuClose = $("#menuClose");

  function openMenu() {
    if (!menu) return;
    menu.classList.add("is-open");
    menu.setAttribute("aria-hidden", "false");
    document.body.classList.add("menu-open");
    if (burger) burger.setAttribute("aria-expanded", "true");
    if (menuClose) menuClose.focus();
  }

  function closeMenu() {
    if (!menu) return;
    menu.classList.remove("is-open");
    menu.setAttribute("aria-hidden", "true");
    document.body.classList.remove("menu-open");
    if (burger) burger.setAttribute("aria-expanded", "false");
  }

  if (burger) burger.addEventListener("click", openMenu);
  if (menuClose) menuClose.addEventListener("click", closeMenu);

  if (menu) {
    $$("a", menu).forEach((a) => a.addEventListener("click", closeMenu));
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMenu();
      closeLightbox();
    }
  });

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !prefersReduced) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = el.getAttribute("data-delay");
          if (delay) el.style.setProperty("--d", delay + "ms");
          el.classList.add("in");
          io.unobserve(el);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("in"));
  }

  /* ---------- Counters ---------- */
  const counters = $$("[data-count]");
  if (counters.length) {
    const format = (value, decimals) =>
      new Intl.NumberFormat("ru-RU", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      }).format(value);

    const animate = (el) => {
      const target = parseFloat(el.getAttribute("data-count"));
      const decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
      const duration = 1400;
      const start = performance.now();

      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = format(target * eased, decimals);
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = format(target, decimals);
      };

      if (prefersReduced) el.textContent = format(target, decimals);
      else requestAnimationFrame(tick);
    };

    if ("IntersectionObserver" in window) {
      const cio = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            animate(entry.target);
            cio.unobserve(entry.target);
          });
        },
        { threshold: 0.6 }
      );
      counters.forEach((el) => cio.observe(el));
    } else {
      counters.forEach(animate);
    }
  }

  /* ---------- Live status (Europe/Saratov, UTC+4) ---------- */
  const statusEls = $$("[data-status]");

  function saratovNow() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Saratov",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(new Date());

    const map = {};
    parts.forEach((p) => (map[p.type] = p.value));

    const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      day: days[map.weekday] ?? new Date().getDay(),
      hour: parseInt(map.hour, 10),
      minute: parseInt(map.minute, 10)
    };
  }

  function statusInfo() {
    const { day, hour, minute } = saratovNow();
    const mins = hour * 60 + minute;
    const isWeekday = day >= 1 && day <= 5;
    const isSaturday = day === 6;

    const openFrom = 8 * 60;
    const closeAt = isWeekday ? 18 * 60 : 16 * 60;
    const isOpen = (isWeekday || isSaturday) && mins >= openFrom && mins < closeAt;

    if (isOpen) {
      return { open: true, text: `Сейчас открыто · до ${isWeekday ? "18:00" : "16:00"}` };
    }

    let text = "Закрыто";
    if (isWeekday && mins < openFrom) {
      text = "Закрыто · откроемся сегодня в 08:00";
    } else if (isWeekday && mins >= closeAt) {
      text = day === 5
        ? "Закрыто · откроемся в субботу в 08:00"
        : "Закрыто · откроемся завтра в 08:00";
    } else if (isSaturday && mins < openFrom) {
      text = "Закрыто · откроемся сегодня в 08:00";
    } else if (isSaturday && mins >= closeAt) {
      text = "Закрыто · откроемся в понедельник в 08:00";
    } else {
      text = "Выходной · откроемся в понедельник в 08:00";
    }

    return { open: false, text };
  }

  function renderStatus() {
    const info = statusInfo();
    statusEls.forEach((el) => {
      el.classList.toggle("is-open", info.open);
      el.classList.toggle("is-closed", !info.open);
      const textEl = $("[data-status-text]", el);
      if (textEl) textEl.textContent = info.text;
    });
  }

  renderStatus();
  setInterval(renderStatus, 60000);

  /* ---------- Service filters ---------- */
  const filters = $$(".filter");
  const serviceCards = $$(".service[data-cat]");

  filters.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.getAttribute("data-filter");
      filters.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });

      serviceCards.forEach((card) => {
        const cat = card.getAttribute("data-cat");
        const show = filter === "all" || cat === filter || cat === "all";
        card.classList.toggle("is-hidden", !show);
      });
    });
  });

  /* ---------- Reviews slider ---------- */
  const track = $("#reviewsTrack");
  const prevBtn = $("#revPrev");
  const nextBtn = $("#revNext");

  function scrollReviews(dir) {
    if (!track) return;
    const card = track.querySelector(".review");
    const step = card ? card.getBoundingClientRect().width + 16 : 360;
    track.scrollBy({ left: dir * step, behavior: prefersReduced ? "auto" : "smooth" });
  }

  if (prevBtn) prevBtn.addEventListener("click", () => scrollReviews(-1));
  if (nextBtn) nextBtn.addEventListener("click", () => scrollReviews(1));

  /* ---------- Calculator ---------- */
  const calcInputs = $$(".calc-option input");
  const calcSum = $("#calcSum");
  const calcCur = $("#calcCur");
  const calcBook = $("#calcBook");
  const formService = $("#formService");
  const formComment = $("#bookingForm textarea[name='comment']");

  const nf = new Intl.NumberFormat("ru-RU");

  function updateCalc() {
    let sum = 0;
    calcInputs.forEach((input) => {
      if (input.checked) sum += parseInt(input.getAttribute("data-price") || "0", 10);
    });
    if (calcSum) calcSum.textContent = sum > 0 ? nf.format(sum) : "—";
    if (calcCur) calcCur.hidden = sum === 0;
  }

  calcInputs.forEach((input) => input.addEventListener("change", updateCalc));
  updateCalc();

  if (calcBook) {
    calcBook.addEventListener("click", () => {
      const chosen = calcInputs.filter((i) => i.checked).map((i) => i.getAttribute("data-name"));
      if (chosen.length && formComment) {
        formComment.value = "Интересует: " + chosen.join(", ");
      }
      if (chosen.length && formService) {
        const first = chosen[0].toLowerCase();
        let value = "Другое";
        if (first.includes("масл")) value = "ТО и замена масла";
        else if (first.includes("диагност")) value = "Диагностика";
        else if (first.includes("грм")) value = "Двигатель";
        formService.value = value;
      }
      // scroll handled by href? button has no href — scroll manually
      const booking = $("#booking");
      if (booking) booking.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
      setTimeout(() => {
        const nameInput = $("#bookingForm input[name='name']");
        if (nameInput) nameInput.focus({ preventScroll: true });
      }, 700);
    });
  }

  /* ---------- FAQ: only one open ---------- */
  const faqItems = $$(".faq__item");
  faqItems.forEach((item) => {
    item.addEventListener("toggle", () => {
      if (!item.open) return;
      faqItems.forEach((other) => {
        if (other !== item) other.open = false;
      });
    });
  });

  /* ---------- Gallery lightbox ---------- */
  const galleryItems = $$(".gallery__item");
  const lightbox = $("#lightbox");
  const lbImg = $("#lbImg");
  const lbCap = $("#lbCap");
  let lbIndex = 0;

  function showLightbox(index) {
    if (!lightbox || !galleryItems.length) return;
    lbIndex = (index + galleryItems.length) % galleryItems.length;
    const item = galleryItems[lbIndex];
    const img = item.querySelector("img");
    if (lbImg) {
      lbImg.src = item.getAttribute("data-src") || (img ? img.src : "");
      lbImg.alt = img ? img.alt : "";
    }
    if (lbCap) lbCap.textContent = item.getAttribute("data-caption") || "";
    lightbox.hidden = false;
    document.body.classList.add("menu-open");
    const closeBtn = $("#lbClose");
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove("menu-open");
  }

  galleryItems.forEach((item, index) => {
    item.addEventListener("click", () => showLightbox(index));
  });

  const lbClose = $("#lbClose");
  const lbPrev = $("#lbPrev");
  const lbNext = $("#lbNext");

  if (lbClose) lbClose.addEventListener("click", closeLightbox);
  if (lbPrev) lbPrev.addEventListener("click", () => showLightbox(lbIndex - 1));
  if (lbNext) lbNext.addEventListener("click", () => showLightbox(lbIndex + 1));
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === "ArrowLeft") showLightbox(lbIndex - 1);
    if (e.key === "ArrowRight") showLightbox(lbIndex + 1);
  });

  /* ---------- Phone mask ---------- */
  const phoneInput = $("#bookingForm input[name='phone']");

  if (phoneInput) {
    phoneInput.addEventListener("input", () => {
      let digits = phoneInput.value.replace(/\D/g, "");
      if (!digits) {
        phoneInput.value = "";
        return;
      }
      if (digits[0] === "8") digits = "7" + digits.slice(1);
      if (digits[0] !== "7") digits = "7" + digits;
      digits = digits.slice(0, 11);

      let out = "+7";
      if (digits.length > 1) out += " (" + digits.slice(1, 4);
      if (digits.length >= 5) out += ") " + digits.slice(4, 7);
      if (digits.length >= 8) out += "-" + digits.slice(7, 9);
      if (digits.length >= 10) out += "-" + digits.slice(9, 11);
      phoneInput.value = out;
    });

    phoneInput.addEventListener("focus", () => {
      if (!phoneInput.value) phoneInput.value = "+7 (";
    });

    phoneInput.addEventListener("blur", () => {
      if (phoneInput.value === "+7 (") phoneInput.value = "";
    });
  }

  /* ---------- Form ---------- */
  const form = $("#bookingForm");
  const success = $("#formSuccess");
  const successText = $("#formSuccessText");
  const formMail = $("#formMail");
  const formAgain = $("#formAgain");
  const formSubmit = $("#formSubmit");

  function setError(field, bad) {
    if (!field) return;
    const wrap = field.closest(".field");
    if (wrap) wrap.classList.toggle("is-invalid", bad);
  }

  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const name = form.querySelector("input[name='name']");
      const phone = form.querySelector("input[name='phone']");
      const car = form.querySelector("input[name='car']");
      const service = form.querySelector("select[name='service']");
      const comment = form.querySelector("textarea[name='comment']");
      const consent = form.querySelector("input[name='consent']");

      const nameOk = name && name.value.trim().length >= 2;
      const digits = phone ? phone.value.replace(/\D/g, "") : "";
      const phoneOk = digits.length === 11;
      const consentOk = consent ? consent.checked : true;

      setError(name, !nameOk);
      setError(phone, !phoneOk);

      if (!nameOk) {
        if (name) name.focus();
        return;
      }
      if (!phoneOk) {
        if (phone) phone.focus();
        return;
      }
      if (!consentOk) {
        consent.focus();
        return;
      }

      const payload = {
        name: name.value.trim(),
        phone: phone.value.trim(),
        car: car ? car.value.trim() : "",
        service: service ? service.value : "",
        comment: comment ? comment.value.trim() : "",
        page: location.href,
        date: new Date().toLocaleString("ru-RU")
      };

      const message =
        "🔧 Новая заявка с сайта «Помогатор»\n\n" +
        "Имя: " + payload.name + "\n" +
        "Телефон: " + payload.phone + "\n" +
        (payload.car ? "Авто: " + payload.car + "\n" : "") +
        (payload.service ? "Услуга: " + payload.service + "\n" : "") +
        (payload.comment ? "Комментарий: " + payload.comment + "\n" : "") +
        "Время: " + payload.date;

      const tg = config.telegram || {};
      const canTelegram = tg.botToken && tg.chatId;

      const showDone = (text, withMail) => {
        if (formSubmit) {
          formSubmit.disabled = false;
          formSubmit.textContent = "Отправить заявку";
        }
        form.hidden = true;
        if (success) success.hidden = false;
        if (successText) successText.textContent = text;
        if (formMail) formMail.hidden = !withMail;
        if (success) success.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "center" });
      };

      if (formSubmit) {
        formSubmit.disabled = true;
        formSubmit.textContent = "Отправляем…";
      }

      if (config.endpoint) {
        fetch(config.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload)
        })
          .then((res) => {
            if (!res.ok) throw new Error("bad status");
            showDone("Спасибо! Заявка отправлена — свяжемся с вами в рабочее время.", false);
          })
          .catch(() => {
            const mail = "mailto:" + config.email + "?subject=" +
              encodeURIComponent("Заявка с сайта — " + payload.name) +
              "&body=" + encodeURIComponent(message);
            if (formMail) formMail.href = mail;
            showDone("Не получилось отправить автоматически. Отправьте заявку письмом или позвоните — так мы точно её увидим.", true);
          });
        return;
      }

      if (canTelegram) {
        fetch("https://api.telegram.org/bot" + tg.botToken + "/sendMessage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: tg.chatId, text: message, disable_web_page_preview: true })
        })
          .then((res) => {
            if (!res.ok) throw new Error("telegram error");
            showDone("Спасибо! Заявка отправлена — перезвоним в рабочее время.", false);
          })
          .catch(() => {
            const mail = "mailto:" + config.email + "?subject=" +
              encodeURIComponent("Заявка с сайта — " + payload.name) +
              "&body=" + encodeURIComponent(message);
            if (formMail) formMail.href = mail;
            showDone("Заявка сформирована. Отправьте её письмом или позвоните — так мы точно её увидим.", true);
          });
        return;
      }

      // Нет токена — формируем письмо
      const mail = "mailto:" + config.email + "?subject=" +
        encodeURIComponent("Заявка с сайта — " + payload.name) +
        "&body=" + encodeURIComponent(message);
      if (formMail) formMail.href = mail;
      showDone("Заявка готова. Отправьте её письмом или позвоните — так мы точно её увидим.", true);
    });

    form.querySelectorAll("input, textarea").forEach((input) => {
      input.addEventListener("input", () => setError(input, false));
    });
  }

  if (formAgain) {
    formAgain.addEventListener("click", () => {
      if (success) success.hidden = true;
      if (form) {
        form.hidden = false;
        form.reset();
        const first = form.querySelector("input[name='name']");
        if (first) first.focus();
      }
    });
  }

  /* ---------- Hero parallax + pointer glow ---------- */
  const heroImg = $(".hero__media img");
  const hero = $(".hero");
  const spot = $("#heroSpot");

  if (hero && spot && window.matchMedia("(pointer: fine)").matches) {
    hero.addEventListener("pointermove", (e) => {
      const rect = hero.getBoundingClientRect();
      spot.style.setProperty("--mx", ((e.clientX - rect.left) / rect.width) * 100 + "%");
      spot.style.setProperty("--my", ((e.clientY - rect.top) / rect.height) * 100 + "%");
    });
  }

  if (heroImg && !prefersReduced && window.innerWidth > 900) {
    let ticking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const y = window.scrollY || 0;
          if (y < window.innerHeight * 1.2) {
            heroImg.style.transform = `translateY(${y * 0.14}px) scale(1.06)`;
          }
          ticking = false;
        });
      },
      { passive: true }
    );
  }

  /* ---------- Magnetic buttons ---------- */
  if (!prefersReduced && window.matchMedia("(pointer: fine)").matches) {
    $$(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) / r.width;
        const y = (e.clientY - r.top - r.height / 2) / r.height;
        el.style.transform = `translate(${x * 6}px, ${y * 4}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* ---------- Map (Leaflet + CARTO dark) ---------- */
  const mapEl = $("#map");

  if (mapEl && window.L) {
    const coords = [51.498169, 45.925988];
    const map = window.L.map(mapEl, {
      center: coords,
      zoom: 15,
      scrollWheelZoom: false,
      zoomControl: true
    });

    window.L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 17,
        maxNativeZoom: 16
      }
    ).addTo(map);

    window.L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 17, maxNativeZoom: 16 }
    ).addTo(map);

    const pin = window.L.divIcon({
      className: "map-pin-wrap",
      html: '<div class="map-pin"></div>',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -20]
    });

    window.L.marker(coords, { icon: pin, title: "Автосервис «Помогатор»" })
      .addTo(map)
      .bindTooltip("Помогатор", {
        permanent: true,
        direction: "top",
        offset: [0, -18],
        className: "map-label",
        interactive: false
      })
      .bindPopup(
        '<b>Автосервис «Помогатор»</b><br>Ново-Астраханское шоссе, 81 к5<br>Пн–Пт 8–18 · Сб 8–16',
        { closeButton: false }
      );

    // Не перехватываем колесо мыши, пока пользователь не кликнул по карте
    map.on("click", () => map.scrollWheelZoom.enable());
    map.on("mouseout", () => map.scrollWheelZoom.disable());
  }

  /* ---------- Active nav link ---------- */
  const sections = $$("main section[id]");
  const navLinks = $$(".nav a");

  if (sections.length && navLinks.length && "IntersectionObserver" in window) {
    const navIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.id;
          navLinks.forEach((link) => {
            if (link.getAttribute("href") !== "#" + id) return;
            if (entry.isIntersecting) link.classList.add("is-active");
            else link.classList.remove("is-active");
          });
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach((s) => navIO.observe(s));
  }
})();
