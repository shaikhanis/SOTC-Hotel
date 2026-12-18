/* ==========================================================================
   SOTC Hotels - Global behaviour (jQuery)
   - Header, footer and login modal are static HTML in every page
   - Mobile menu drawer, nav dropdowns, footer link panels
   - Login / OTP modal (Bootstrap modal + jQuery validation)
   - Scroll reveal (IntersectionObserver), button ripple, toasts
   - Fake loading -> skeleton swap, lazy images with blur-up
   - Small helpers: currency format, session store, date format
   All markup lives in the HTML; this file only adds behaviour.
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = (window.SOTC = window.SOTC || {});
  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  SOTC.helpers = {
    /* 12640 -> "12 640" (Figma uses a space as thousands separator) */
    formatNumber: function (value) {
      return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    },
    /* 12640 -> "₹12 640" */
    formatINR: function (value, options) {
      var opts = options || {};
      var text = opts.group === false ? String(Math.round(value)) : SOTC.helpers.formatNumber(value);
      return "₹" + (opts.space ? " " : "") + text;
    },
    /* Date -> "Fri, 17 May" */
    formatShortDate: function (date) {
      var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return days[date.getDay()] + ", " + date.getDate() + " " + months[date.getMonth()];
    },
    /* "2026-05-17" -> Date (local time, no timezone shift) */
    parseISODate: function (iso) {
      var p = String(iso).split("-");
      return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    },
    toISODate: function (date) {
      var m = String(date.getMonth() + 1).padStart(2, "0");
      var d = String(date.getDate()).padStart(2, "0");
      return date.getFullYear() + "-" + m + "-" + d;
    },
    /* Escape text before inserting with .html() */
    escapeHTML: function (str) {
      return String(str).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
  };

  /* Session store (works when opening the HTML files directly from disk) */
  SOTC.store = {
    get: function (key, fallback) {
      try {
        var raw = window.sessionStorage.getItem("sotc:" + key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        window.sessionStorage.setItem("sotc:" + key, JSON.stringify(value));
      } catch (e) {
        /* storage unavailable: UI still works with defaults */
      }
    }
  };

  /* Current search (the Figma seed dates are advanced when they expire) */
  SOTC.getSearch = function () {
    var search = SOTC.store.get("search", null) || {
      city: "New Delhi", cityLabel: "New Delhi, IN", checkIn: "2024-05-17", checkOut: "2024-05-21",
      rooms: [{ adults: 2, children: 0 }]
    };
    if (!search || typeof search !== "object" || $.isArray(search)) {
      search = { city: "New Delhi", cityLabel: "New Delhi, IN", rooms: [{ adults: 2, children: 0 }] };
    }
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var maxDate = new Date(today.getFullYear(), today.getMonth() + 12, 0);

    function parseDate(value) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
      var date = SOTC.helpers.parseISODate(value);
      return !isNaN(date.getTime()) && SOTC.helpers.toISODate(date) === value ? date : null;
    }

    var checkIn = parseDate(search.checkIn);
    var checkOut = parseDate(search.checkOut);
    if (!checkIn || checkIn < today) {
      checkIn = new Date(today);
      checkIn.setDate(checkIn.getDate() + 1);
      checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + 4);
    } else if (checkIn >= maxDate) {
      checkIn = new Date(maxDate);
      checkIn.setDate(checkIn.getDate() - 1);
      checkOut = new Date(maxDate);
    } else if (!checkOut || checkOut <= checkIn) {
      checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + 1);
    }
    if (checkOut > maxDate) checkOut = new Date(maxDate);

    var checkInISO = SOTC.helpers.toISODate(checkIn);
    var checkOutISO = SOTC.helpers.toISODate(checkOut);
    if (search.checkIn !== checkInISO || search.checkOut !== checkOutISO) {
      search = $.extend({}, search, { checkIn: checkInISO, checkOut: checkOutISO });
      SOTC.setSearch(search);
    }
    return search;
  };

  SOTC.setSearch = function (search) {
    SOTC.store.set("search", search);
  };

  /* ------------------------------------------------------------------------
     Login / OTP modal (Figma 276:3591; OTP step derived from same styles)
     ------------------------------------------------------------------------ */
  function initLoginModal() {
    var $modal = $("#loginModal");
    if (!$modal.length || !window.bootstrap) return;
    var modal = window.bootstrap.Modal.getOrCreateInstance($modal[0]);
    var carouselReady = false;
    var timer = null;

    $(document).on("click", ".js-open-login", function (e) {
      e.preventDefault();
      SOTC.closeDrawer();
      modal.show();
    });

    $modal.on("shown.bs.modal", function () {
      if (!carouselReady && $.fn.owlCarousel) {
        $modal.find(".js-login-carousel").owlCarousel({
          items: 1, loop: true, autoplay: !prefersReducedMotion, autoplayTimeout: 4000,
          autoplayHoverPause: true, smartSpeed: 600, dots: true, nav: false
        });
        carouselReady = true;
      }
      $modal.find("#loginId").trigger("focus");
    });

    $modal.on("hidden.bs.modal", function () {
      resetLogin();
    });

    function resetLogin() {
      clearInterval(timer);
      $modal.find(".js-login-step-1").prop("hidden", false)[0].reset();
      $modal.find(".js-login-step-2").prop("hidden", true)[0].reset();
      $modal.find("#loginId").removeClass("is-invalid is-valid").removeAttr("aria-invalid");
      $modal.find("#loginIdError, .js-otp-error").prop("hidden", true);
    }

    function startTimer() {
      var left = 30;
      var $t = $modal.find(".js-otp-timer");
      var $resend = $modal.find(".js-otp-resend").prop("disabled", true);
      clearInterval(timer);
      $t.text("(00:" + left + ")");
      timer = setInterval(function () {
        left -= 1;
        $t.text(left > 0 ? "(00:" + String(left).padStart(2, "0") + ")" : "");
        if (left <= 0) {
          clearInterval(timer);
          $resend.prop("disabled", false);
        }
      }, 1000);
    }

    /* Step 1 validation: 10 digit Indian mobile or a valid email */
    $modal.on("submit", ".js-login-step-1", function (e) {
      e.preventDefault();
      var $input = $modal.find("#loginId");
      var value = $.trim($input.val());
      var isMobile = /^[6-9]\d{9}$/.test(value);
      var isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
      var $err = $modal.find("#loginIdError");
      if (!value) {
        $err.text("Please enter your mobile number or email ID.").prop("hidden", false);
      } else if (!isMobile && !isEmail) {
        $err.text("Enter a valid 10 digit mobile number or email ID.").prop("hidden", false);
      } else {
        $err.prop("hidden", true);
        $input.removeClass("is-invalid").addClass("is-valid").removeAttr("aria-invalid");
        var $btn = $(this).find("button[type=submit]").addClass("is-loading");
        /* Mask the identifier shown back to the user (privacy) */
        var masked = isMobile ? "+91 ******" + value.slice(-4) : value.replace(/^(.).*(@.*)$/, "$1***$2");
        setTimeout(function () {
          $btn.removeClass("is-loading");
          $modal.find(".js-login-target").text(masked);
          $modal.find(".js-login-step-1").prop("hidden", true);
          $modal.find(".js-login-step-2").prop("hidden", false);
          $modal.find(".js-otp-box").first().trigger("focus");
          startTimer();
        }, 900);
        return;
      }
      $input.addClass("is-invalid").attr("aria-invalid", "true");
    });

    $modal.on("click", ".js-login-edit", function () {
      clearInterval(timer);
      $modal.find(".js-login-step-2").prop("hidden", true);
      $modal.find(".js-login-step-1").prop("hidden", false);
      $modal.find("#loginId").trigger("focus");
    });

    $modal.on("click", ".js-otp-resend", function () {
      SOTC.toast("A new OTP has been sent.", "success");
      startTimer();
    });

    /* OTP boxes: digits only, auto-advance, backspace goes back, paste fills */
    $modal.on("input", ".js-otp-box", function () {
      this.value = this.value.replace(/\D/g, "").slice(0, 1);
      $(this).removeClass("is-invalid");
      if (this.value) $(this).next(".js-otp-box").trigger("focus");
    });

    $modal.on("keydown", ".js-otp-box", function (e) {
      if (e.key === "Backspace" && !this.value) $(this).prev(".js-otp-box").trigger("focus");
    });

    $modal.on("paste", ".js-otp-box", function (e) {
      var text = (e.originalEvent.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 6);
      if (!text) return;
      e.preventDefault();
      $modal.find(".js-otp-box").each(function (i) { this.value = text[i] || ""; });
    });

    $modal.on("submit", ".js-login-step-2", function (e) {
      e.preventDefault();
      var code = $modal.find(".js-otp-box").map(function () { return this.value; }).get().join("");
      if (code.length < 6) {
        $modal.find(".js-otp-error").prop("hidden", false);
        $modal.find(".js-otp-box").filter(function () { return !this.value; }).addClass("is-invalid");
        var $group = $modal.find(".otp-inputs").removeClass("is-shake");
        window.requestAnimationFrame(function () { $group.addClass("is-shake"); });
        return;
      }
      var $btn = $(this).find("button[type=submit]").addClass("is-loading");
      setTimeout(function () {
        $btn.removeClass("is-loading");
        modal.hide();
        SOTC.toast("Logged in successfully. Welcome back!", "success");
      }, 900);
    });
  }

  /* ------------------------------------------------------------------------
     Drawer (mobile menu)
     ------------------------------------------------------------------------ */
  var lastFocus = null;

  SOTC.openDrawer = function (id) {
    var $d = $("#" + id);
    lastFocus = document.activeElement;
    $d.addClass("is-open").attr("aria-hidden", "false");
    $('[aria-controls="' + id + '"]').attr("aria-expanded", "true");
    $("body").addClass("is-locked");
    setTimeout(function () { $d.find(".drawer__close").trigger("focus"); }, 50);
  };

  SOTC.closeDrawer = function () {
    var $d = $(".drawer.is-open");
    if (!$d.length) return;
    $d.removeClass("is-open").attr("aria-hidden", "true");
    $('[aria-controls="' + $d.attr("id") + '"]').attr("aria-expanded", "false");
    $("body").removeClass("is-locked");
    if (lastFocus) lastFocus.focus();
  };

  function initNavigation() {
    $(document).on("click", ".js-drawer-open", function () {
      SOTC.openDrawer($(this).attr("aria-controls"));
    });

    $(document).on("click", ".js-drawer-close", function () {
      SOTC.closeDrawer();
    });


    /* Nav pill dropdowns (Holidays / More) */
    $(document).on("click", ".js-nav-toggle", function (e) {
      e.stopPropagation();
      var $btn = $(this);
      var $menu = $("#" + $btn.attr("aria-controls"));
      var open = $btn.attr("aria-expanded") === "true";
      closeNavMenus();
      if (!open) {
        $btn.attr("aria-expanded", "true");
        $menu.prop("hidden", false);
      }
    });

    /* Interactions inside a desktop mega menu must not reach the document
       click handler below. Otherwise changing Holiday Packages to another
       tab immediately closes the panel. */
    $(document).on("click", ".hmega", function (e) {
      e.stopPropagation();
    });

    $(document).on("click", function () {
      closeNavMenus();
    });

    /* Footer link panels: one open at a time (as on sotc.in) */
    $(document).on("click", ".js-footer-toggle", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $(".js-footer-toggle[aria-expanded='true']").not($btn).each(function () {
        $(this).attr("aria-expanded", "false");
        $("#" + $(this).attr("aria-controls")).prop("hidden", true);
      });
      $btn.attr("aria-expanded", String(!open));
      $("#" + $btn.attr("aria-controls")).prop("hidden", open);
    });

    /* Esc closes menus + drawer */
    $(document).on("keydown", function (e) {
      if (e.key === "Escape") {
        closeNavMenus();
        SOTC.closeDrawer();
      }
    });

    /* Links outside the hotel module (static demo) */
    $(document).on("click", ".js-demo-link", function (e) {
      e.preventDefault();
      SOTC.toast("This demo covers the Hotels journey only.");
    });

    $(document).on("click", ".js-wishlist", function (e) {
      e.preventDefault();
      SOTC.toast("Login to view your wishlist.");
      $(".js-open-login").first().trigger("click");
    });

    /* Footer subscribe validation */
    $(document).on("submit", ".js-subscribe-form", function (e) {
      e.preventDefault();
      var $input = $(this).find("input[type=email]");
      var ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($.trim($input.val()));
      $(this).find(".field-error").text(ok ? "" : "Please enter a valid email address.");
      if (!ok) {
        $input.attr("aria-invalid", "true").trigger("focus");
        SOTC.toast("Please enter a valid email address.", "error");
        return;
      }
      $input.removeAttr("aria-invalid").val("");
      SOTC.toast("Thanks! You are subscribed to SOTC offers.", "success");
    });
  }

  /* Mobile Holidays is a real expandable panel beneath the icon rail. It is
     intentionally static: it mirrors the supplied SOTC hierarchy without
     loading remote navigation or tracking code. */
  /* ------------------------------------------------------------------------
     Holidays menu (sotc.in .mega_menu_wrapper): the same static content is
     rendered as the desktop mega menu, the drawer accordion and the home
     icon-row panel. Script only flips aria-selected / aria-expanded / hidden.
     ------------------------------------------------------------------------ */
  function initHolidayMenu() {
    /* Tabs: desktop mega menu and the icon-row panel chips */
    $(document).on("click", ".js-hol-tab", function () {
      var $tab = $(this);
      $tab.closest("[role='tablist']").find(".js-hol-tab").each(function () {
        var on = this === $tab[0];
        $(this).attr("aria-selected", String(on));
        $("#" + $(this).attr("aria-controls")).prop("hidden", !on);
      });
    });

    /* Accordions: one open section per group (drawer panes, pane columns) */
    $(document).on("click", ".js-hol-acc", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $(".js-hol-acc[data-acc-group='" + $btn.attr("data-acc-group") + "'][aria-expanded='true']").not($btn).each(function () {
        $(this).attr("aria-expanded", "false");
        $("#" + $(this).attr("aria-controls")).prop("hidden", true);
      });
      $btn.attr("aria-expanded", String(!open));
      $("#" + $btn.attr("aria-controls")).prop("hidden", open);
    });

    /* Home icon row: Holidays / More open their panel over the page,
       one at a time (sotc.in .mobile_menu_widget > .menu_container) */
    $(document).on("click", ".js-hol-panel-toggle", function (e) {
      e.preventDefault();
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $(".js-hol-panel-toggle[aria-expanded='true']").not($btn).each(function () {
        $(this).attr("aria-expanded", "false");
        $("#" + $(this).attr("aria-controls")).prop("hidden", true);
      });
      $btn.attr("aria-expanded", String(!open));
      $("#" + $btn.attr("aria-controls")).prop("hidden", open);
      document.documentElement.classList.toggle("has-hpanel-open", !open);
    });

    /* Leaving the phone layout must not leave the page scroll-locked */
    if (window.matchMedia) {
      window.matchMedia("(min-width: 768px)").addEventListener("change", function (mq) {
        if (!mq.matches) return;
        $(".js-hol-panel-toggle[aria-expanded='true']").each(function () {
          $(this).attr("aria-expanded", "false");
          $("#" + $(this).attr("aria-controls")).prop("hidden", true);
        });
        document.documentElement.classList.remove("has-hpanel-open");
      });
    }
  }

  /* ------------------------------------------------------------------------
     Desktop header: mirrors the live SOTC two-stage header. The utility row
     is visible at the top of the page and the main navigation condenses once
     the visitor starts scrolling. No external header scripts are required.
     ------------------------------------------------------------------------ */
  function initStickyHeader() {
    var header = document.querySelector(".site-header");
    if (!header) return;

    var ticking = false;
    var condensed = false;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function finishLeave() {
      header.classList.remove("is-condensed", "is-uncondensing");
    }

    function update() {
      ticking = false;
      /* The header keeps its height in the page (--header-h), so its bar can be
         pinned once the whole header has scrolled away, with no layout shift. */
      var limit = header.offsetHeight;
      var y = window.scrollY;
      /* Pages that hide the site header on phones (own top bar) */
      if (!limit) {
        condensed = false;
        finishLeave();
        return;
      }
      var on = y > limit;
      if (on === condensed) {
        /* Flung back to the top mid slide-out: show the page header at once */
        if (!on && y < limit / 2 && header.classList.contains("is-uncondensing")) finishLeave();
        return;
      }
      condensed = on;
      if (on) {
        header.classList.remove("is-uncondensing");
        header.classList.add("is-condensed");
      } else if (reduceMotion || y < limit / 2) {
        finishLeave();
      } else {
        header.classList.add("is-uncondensing");
      }
    }

    header.addEventListener("animationend", function (e) {
      if (e.animationName === "header-slide-out" && !condensed) finishLeave();
    });

    function requestUpdate() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------------
     Plan My Tour modal (sotc.in #planMyTripModal)
     Front-end only: values are validated in the browser, never sent, stored
     or logged, and the form is cleared as soon as it is submitted or closed.
     ------------------------------------------------------------------------ */
  function initPlanMyTour() {
    var $modal = $("#planMyTourModal");
    if (!$modal.length) return;
    var $form = $modal.find(".js-ptm-form");
    var $thanks = $modal.find(".js-ptm-thanks");
    var NAME_RE = /^[A-Za-z\s]+$/;
    var MOBILE_RE = /^[6-9]\d{9}$/;
    var EMAIL_RE = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;

    function setState($field, $error, message) {
      var ok = !message;
      $field.toggleClass("is-valid", ok).toggleClass("is-invalid", !ok)
        .attr("aria-invalid", ok ? null : "true");
      $error.text(message || "").prop("hidden", ok);
      return ok;
    }

    function checkName() {
      var $f = $modal.find(".js-ptm-name");
      var v = $.trim($f.val());
      return setState($f, $("#ptmNameError"),
        !v ? "Please enter your full name" : (!NAME_RE.test(v) ? "Only letters and spaces are allowed" : ""));
    }

    function checkMobile(onSubmit) {
      var $f = $modal.find(".js-ptm-mobile");
      return setState($f, $("#ptmMobileError"), MOBILE_RE.test($f.val()) ? "" :
        (onSubmit ? "Please enter valid contact number" : "Please enter a valid 10-digit mobile number"));
    }

    function checkEmail(onSubmit) {
      var $f = $modal.find(".js-ptm-email");
      return setState($f, $("#ptmEmailError"), EMAIL_RE.test($.trim($f.val())) ? "" :
        (onSubmit ? "Please enter valid email" : "Please enter a valid email"));
    }

    function checkHoliday() {
      var $f = $modal.find(".js-ptm-select:not([hidden])");
      return setState($f, $("#ptmHolidayError"), $f.val() ? "" : "Please select a holiday destination");
    }

    function checkConsent() {
      var ok = $modal.find(".js-ptm-consent").prop("checked");
      $("#ptmConsentError").text(ok ? "" : "Please accept the privacy policy").prop("hidden", ok);
      $modal.find(".js-ptm-consent").attr("aria-invalid", ok ? null : "true");
      return ok;
    }

    function reset() {
      $form[0].reset();
      $form.prop("hidden", false);
      $thanks.prop("hidden", true);
      $modal.find(".is-valid, .is-invalid").removeClass("is-valid is-invalid");
      $modal.find("[aria-invalid]").removeAttr("aria-invalid");
      $modal.find(".ptm-error, .ptm-privacy-error").text("").prop("hidden", true);
      $modal.find(".js-ptm-tab").attr("aria-pressed", "false");
      $modal.find(".js-ptm-select").prop("disabled", true).prop("hidden", true);
      $("#ptmHolidayPlaceholder").prop("hidden", false);
    }

    /* Letters/spaces only in the name, digits only in the mobile number */
    $modal.on("input", ".js-ptm-name", function () {
      var clean = this.value.replace(/[^A-Za-z\s]/g, "");
      if (clean !== this.value) this.value = clean;
      checkName();
    });
    $modal.on("input", ".js-ptm-mobile", function () {
      var clean = this.value.replace(/\D/g, "").slice(0, 10);
      if (clean !== this.value) this.value = clean;
      checkMobile(false);
    });
    $modal.on("input", ".js-ptm-email", function () { checkEmail(false); });

    /* Domestic / International: swap which static <select> is shown */
    $modal.on("click", ".js-ptm-tab", function () {
      var target = $(this).attr("data-target");
      $modal.find(".js-ptm-tab").attr("aria-pressed", "false");
      $(this).attr("aria-pressed", "true");
      $modal.find(".js-ptm-select").each(function () {
        var show = this.id === target;
        this.selectedIndex = 0;
        $(this).prop("hidden", !show).prop("disabled", !show).removeClass("is-valid is-invalid").removeAttr("aria-invalid");
      });
      $("#ptmHolidayError").text("").prop("hidden", true);
    });
    $modal.on("change", ".js-ptm-select", checkHoliday);
    $modal.on("change", ".js-ptm-consent", checkConsent);

    $form.on("submit", function (e) {
      e.preventDefault();
      var results = [checkName(), checkMobile(true), checkEmail(true), checkHoliday(), checkConsent()];
      if (results.indexOf(false) !== -1) {
        $form.find("[aria-invalid='true']").first().trigger("focus");
        return;
      }
      /* No back end in this build: clear the personal data and show the thank-you state */
      reset();
      $form.prop("hidden", true);
      $thanks.prop("hidden", false).trigger("focus");
    });

    $modal.on("show.bs.modal", function () { SOTC.closeDrawer(); });
    $modal.on("shown.bs.modal", function () {
      if (!$form.prop("hidden")) $modal.find(".js-ptm-name").trigger("focus");
    });
    $modal.on("hidden.bs.modal", reset);
  }

  /* Page scrolled past the header: drives the mobile bottom CTA bar (as sotc.in at 100px) */
  function initScrollState() {
    var ticking = false;
    function update() {
      ticking = false;
      document.body.classList.toggle("is-scrolled", window.scrollY > 100);
    }
    window.addEventListener("scroll", function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  function closeNavMenus() {
    $(".js-nav-toggle[aria-expanded='true']").each(function () {
      $(this).attr("aria-expanded", "false");
      $("#" + $(this).attr("aria-controls")).prop("hidden", true);
    });
  }

  /* ------------------------------------------------------------------------
     Toasts
     ------------------------------------------------------------------------ */
  SOTC.toast = function (message, type) {
    var $stack = $(".toast-stack");
    var $t = $('<div class="toast-sotc" role="status"></div>').text(message);
    if (type) $t.addClass("toast-sotc--" + type);
    $stack.append($t);
    setTimeout(function () {
      $t.addClass("is-leaving");
      setTimeout(function () { $t.remove(); }, 300);
    }, 2800);
  };

  /* ------------------------------------------------------------------------
     Button ripple (transform/opacity only)
     ------------------------------------------------------------------------ */
  function initRipple() {
    if (prefersReducedMotion) return;
    $(document).on("pointerdown", ".btn-sotc, .js-ripple", function (e) {
      var rect = this.getBoundingClientRect();
      var size = Math.max(rect.width, rect.height);
      var $r = $('<span class="ripple" aria-hidden="true"></span>');
      $r[0].style.width = $r[0].style.height = size + "px";
      $r[0].style.left = e.clientX - rect.left - size / 2 + "px";
      $r[0].style.top = e.clientY - rect.top - size / 2 + "px";
      $(this).append($r);
      setTimeout(function () { $r.remove(); }, 650);
    });
  }

  /* ------------------------------------------------------------------------
     Scroll reveal (IntersectionObserver). Call SOTC.reveal() again after
     injecting new [data-reveal] nodes (e.g. Vue renders).
     ------------------------------------------------------------------------ */
  var revealObserver = null;

  SOTC.reveal = function (root) {
    var nodes = (root || document).querySelectorAll("[data-reveal]:not(.is-revealed)");
    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      nodes.forEach(function (n) { n.classList.add("is-revealed"); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    }
    nodes.forEach(function (n) { revealObserver.observe(n); });
  };

  /* ------------------------------------------------------------------------
     Lazy images with blur-up: <div class="lazy-media"><img loading="lazy"></div>
     ------------------------------------------------------------------------ */
  SOTC.lazyImages = function (root) {
    (root || document).querySelectorAll(".lazy-media:not(.is-loaded) img").forEach(function (img) {
      var done = function () { img.closest(".lazy-media").classList.add("is-loaded"); };
      if (img.complete && img.naturalWidth) {
        done();
      } else {
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
      }
    });
  };

  /* ------------------------------------------------------------------------
     Fake loading: resolves after ~1.2s so skeletons can show.
     Static skeletons: [data-skeleton="name"] + [data-skeleton-content="name"].
     ------------------------------------------------------------------------ */
  SOTC.fakeLoad = function (ms) {
    var delay = typeof ms === "number" ? ms : 1200;
    return new Promise(function (resolve) {
      setTimeout(resolve, prefersReducedMotion ? 200 : delay);
    });
  };

  SOTC.revealStaticSkeletons = function () {
    $("[data-skeleton]").each(function () {
      var name = $(this).data("skeleton");
      $(this).remove();
      $('[data-skeleton-content="' + name + '"]').prop("hidden", false).addClass("is-loaded-in");
    });
  };

  /* ------------------------------------------------------------------------
     Owl Carousel helper with custom prev/next buttons
     $el: .owl-carousel, $shell: .carousel-shell containing .js-prev/.js-next
     ------------------------------------------------------------------------ */
  SOTC.carousel = function ($el, options) {
    if (!$el.length || !$.fn.owlCarousel) return $el;
    var $shell = $el.closest(".carousel-shell");
    var defaults = {
      margin: 16, nav: false, dots: false, smartSpeed: 600, mouseDrag: true, touchDrag: true,
      autoplay: !prefersReducedMotion, autoplayTimeout: 4500, autoplayHoverPause: true
    };
    $el.owlCarousel($.extend(true, {}, defaults, options || {}));
    $shell.find(".js-prev").on("click", function () { $el.trigger("prev.owl.carousel"); });
    $shell.find(".js-next").on("click", function () { $el.trigger("next.owl.carousel"); });
    return $el;
  };

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  $(function () {

    initNavigation();
    initHolidayMenu();
    initStickyHeader();
    initLoginModal();
    initPlanMyTour();
    if (document.querySelector(".bottom-cta")) initScrollState();
    initRipple();
    SOTC.reveal();
    SOTC.lazyImages();
    /* Page-load fade/slide-in */
    window.requestAnimationFrame(function () {
      document.documentElement.classList.add("is-ready");
    });
    $(document).trigger("sotc:ready");
  });
})(window, window.jQuery);
