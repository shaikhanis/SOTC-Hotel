/* ==========================================================================
   SOTC Hotels - Home / Landing page (index.html)
   Figma: Desktop 3:153, Mobile 25:735
   All markup is static HTML in index.html; this file only adds behaviour:
   - Owl carousels: hero, offers, trending destinations, flight routes
   - Offer chips filter the existing offer cards
   - Star chips, recent searches + destination links store the search
   - Popular destination tabs, FAQ accordion, link cloud toggles, Read More
   - App promotion form validation + success popup (Bootstrap modal)
   - Skeletons for the card rows on first load
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = window.SOTC;
  var TARGET = "hotel-search-loading.html";

  /* ------------------------------------------------------------------------
     Search helpers: remember the chosen search, then go to the loader page
     ------------------------------------------------------------------------ */
  function goToSearch(overrides) {
    var search = $.extend({}, SOTC.getSearch(), overrides || {});
    var stars = SOTC.store.get("stars", "any");
    if (stars !== "any") search.stars = stars;
    SOTC.setSearch(search);
    window.location.href = TARGET;
  }

  function initSearchLinks() {
    $(document).on("click", ".js-dest-link", function (e) {
      e.preventDefault();
      var city = String($(this).data("city"));
      goToSearch({ city: city, cityLabel: city });
    });

    $(document).on("click", ".js-recent-search", function (e) {
      e.preventDefault();
      var $a = $(this);
      goToSearch({
        city: String($a.data("city")),
        cityLabel: String($a.data("label")),
        checkIn: $a.data("checkin"),
        checkOut: $a.data("checkout"),
        rooms: [{ adults: 2, children: 0 }]
      });
    });
  }

  /* "More Options" star chips (Figma 3:156) */
  function initStarChips() {
    SOTC.store.set("stars", "any");
    $(".js-star-chip").on("click", function () {
      var $chip = $(this);
      $(".js-star-chip").removeClass("is-active").attr("aria-pressed", "false");
      $chip.addClass("is-active").attr("aria-pressed", "true");
      SOTC.store.set("stars", String($chip.data("stars")));
    });
  }

  /* ------------------------------------------------------------------------
     Carousels
     ------------------------------------------------------------------------ */
  /* Hide the prev arrow at the start and the next arrow at the end */
  function bindEdgeArrows($el) {
    $el.on("initialized.owl.carousel changed.owl.carousel refreshed.owl.carousel resized.owl.carousel", function (e) {
      if (!e.item || !e.page) return;
      var $shell = $el.closest(".carousel-shell");
      var atStart = e.item.index === 0;
      var atEnd = e.item.index + (e.page.size || 1) >= e.item.count;
      $shell.find(".js-prev").toggleClass("is-hidden", atStart).prop("disabled", atStart);
      $shell.find(".js-next").toggleClass("is-hidden", atEnd).prop("disabled", atEnd);
    });
  }

  function initHero() {
    var video = document.querySelector(".js-hero-video");
    if (!video) return;
    video.defaultMuted = true;
    video.muted = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.pause();
    } else {
      var play = video.play();
      if (play && typeof play.catch === "function") play.catch(function () {});
    }
  }

  /* items: 1 keeps Owl's dots enabled with only 3 cards (autoWidth sizes them) */
  var OFFER_OPTIONS = {
    items: 1,
    autoWidth: true,
    autoplay: false,
    margin: 16,
    responsive: {
      0: { margin: 8, dots: true },
      768: { margin: 16, dots: false }
    }
  };

  function initOffers() {
    var $el = $(".js-offers-carousel");
    var $store = $(".js-offers-store");
    /* Keep the original order of every card for re-filtering */
    $el.children(".offer-card").each(function (i) { $(this).attr("data-index", i); });

    function applyFilter(filter) {
      var $all = $el.find(".offer-card").add($store.children(".offer-card")).not(".cloned .offer-card");
      var cards = $all.get().sort(function (a, b) { return $(a).data("index") - $(b).data("index"); });
      $el.empty();
      $store.empty();
      cards.forEach(function (card) {
        var tags = String($(card).data("offer")).split(" ");
        (tags.indexOf(filter) > -1 ? $el : $store).append(card);
      });
    }

    function start() {
      bindEdgeArrows($el);
      SOTC.carousel($el, OFFER_OPTIONS);
      SOTC.lazyImages($el[0]);
    }

    applyFilter("best");
    start();

    /* Offer type chips (Figma 3:257 / mobile 25:759) show only matching cards */
    $(".js-offer-tab").on("click", function () {
      var $tab = $(this);
      if ($tab.hasClass("is-active")) return;
      $(".js-offer-tab").removeClass("is-active").attr("aria-pressed", "false");
      $tab.addClass("is-active").attr("aria-pressed", "true");
      $el.addClass("is-switching");
      setTimeout(function () {
        /* Owl moves the cards into its stage: destroy restores them, then re-init */
        var cards = $el.find(".owl-item:not(.cloned) .offer-card").detach();
        $el.trigger("destroy.owl.carousel").off(".owl.carousel").empty().append(cards);
        $el.closest(".carousel-shell").find(".js-prev, .js-next").off("click");
        applyFilter(String($tab.data("filter")));
        start();
        $el.removeClass("is-switching");
      }, 180);
    });
  }

  function initTrending() {
    SOTC.carousel($(".js-trending-carousel"), {
      loop: true,
      margin: 24,
      autoplayTimeout: 4000,
      responsive: {
        0: { autoWidth: true, items: 1, margin: 16 },
        576: { autoWidth: false, items: 3, margin: 16 },
        992: { items: 4, margin: 24 },
        1200: { items: 5, margin: 24 }
      }
    });
  }

  function initFlights() {
    var $el = $(".js-flights-carousel");
    /* Figma 496:3543 / 496:3519 show both arrows: loop so both always work */
    SOTC.carousel($el, {
      loop: true,
      autoplay: false,
      margin: 24,
      responsive: {
        0: { autoWidth: true, items: 1, margin: 16 },
        576: { autoWidth: false, items: 3, margin: 16 },
        768: { items: 4, margin: 24 },
        992: { items: 5, margin: 24 },
        1200: { items: 6, margin: 24 }
      }
    });
    SOTC.lazyImages($el[0]);
  }

  /* ------------------------------------------------------------------------
     Popular destination tabs (Figma 838:3209 domestic / 838:3208 international)
     ------------------------------------------------------------------------ */
  function initDestTabs() {
    var $tabs = $(".js-dest-tab");

    function select($tab, focus) {
      $tabs.each(function () {
        var active = this === $tab[0];
        $(this).toggleClass("is-active", active).attr({ "aria-selected": String(active), tabindex: active ? null : "-1" });
        $("#" + $(this).attr("aria-controls")).prop("hidden", !active).toggleClass("is-loaded-in", active);
      });
      SOTC.lazyImages($("#" + $tab.attr("aria-controls"))[0]);
      if (focus) $tab.trigger("focus");
    }

    $tabs.on("click", function () { select($(this)); });

    /* Arrow keys move between tabs (WAI-ARIA tabs pattern) */
    $tabs.on("keydown", function (e) {
      var i = $tabs.index(this);
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var next = (i + (e.key === "ArrowRight" ? 1 : -1) + $tabs.length) % $tabs.length;
        select($tabs.eq(next), true);
      }
    });
  }

  /* ------------------------------------------------------------------------
     FAQ accordion (one open at a time) + View More, link clouds, Read More
     ------------------------------------------------------------------------ */
  function initAccordions() {
    $(".js-faq-toggle").on("click", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $(".js-faq-toggle[aria-expanded='true']").not($btn).each(function () {
        $(this).attr("aria-expanded", "false").closest(".home-faq__item").removeClass("is-open");
        $("#" + $(this).attr("aria-controls")).prop("hidden", true);
      });
      $btn.attr("aria-expanded", String(!open)).closest(".home-faq__item").toggleClass("is-open", !open);
      $("#" + $btn.attr("aria-controls")).prop("hidden", open);
    });

    $(".js-faq-more").on("click", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $("[data-faq-extra]").prop("hidden", open);
      $btn.attr("aria-expanded", String(!open)).text(open ? "View More" : "View Less");
    });

    $(".js-cloud-toggle").on("click", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $btn.attr("aria-expanded", String(!open)).closest(".home-clouds__group").toggleClass("is-open", !open);
      $("#" + $btn.attr("aria-controls")).prop("hidden", open);
    });

    /* Why band: reveals the hidden sentence */
    $(".js-readmore").on("click", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $("#" + $btn.attr("aria-controls")).prop("hidden", open);
      $btn.attr("aria-expanded", String(!open)).text(open ? "Read More..." : "Read Less");
    });

    /* SEO text: expands the 2-line clamp */
    $(".js-seo-more").on("click", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") === "true";
      $("#" + $btn.attr("aria-controls")).toggleClass("is-expanded", !open);
      $btn.attr("aria-expanded", String(!open)).text(open ? "Read More..." : "Read Less");
    });
  }

  /* ------------------------------------------------------------------------
     App promotion: "Get App Link" (states 838:3995 default / 838:3994 typing)
     ------------------------------------------------------------------------ */
  function initAppForm() {
    var $form = $(".js-app-form");
    var $input = $form.find(".js-app-input");
    var $wrap = $form.find(".js-app-input-wrap");
    var $error = $form.find(".js-app-error");
    var $prefix = $form.find(".js-app-prefix");
    var $formState = $(".js-app-form-state");
    var $successState = $(".js-app-success");

    function validate(value) {
      if (!value) return "Please enter your mobile number";
      if (!/^\d{10}$/.test(value)) return "Mobile number must be 10 digits";
      if (!/^[6-9]/.test(value)) return "Please enter a valid Indian mobile number";
      return "";
    }

    function showError(msg) {
      $wrap.toggleClass("is-invalid", !!msg);
      $input.attr("aria-invalid", msg ? "true" : null);
      $error.text(msg).prop("hidden", !msg);
    }

    function syncPrefix() {
      $prefix.prop("hidden", !$input.val() && document.activeElement !== $input[0]);
    }

    /* Digits only, max 10 */
    $input.on("input", function () {
      this.value = this.value.replace(/\D/g, "").slice(0, 10);
      if ($wrap.hasClass("is-invalid") && !validate(this.value)) showError("");
      syncPrefix();
    });
    $input.on("focus blur", syncPrefix);

    $form.on("submit", function (e) {
      e.preventDefault();
      var value = $input.val();
      var msg = validate(value);
      showError(msg);
      if (msg) {
        $input.trigger("focus");
        return;
      }
      var $btn = $form.find("button[type=submit]").addClass("is-loading").prop("disabled", true);
      setTimeout(function () {
        $btn.removeClass("is-loading");
        $formState.prop("hidden", true);
        $successState.prop("hidden", false);
        $successState.find(".home-app__success-title").trigger("focus");
      }, 900);
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  $(function () {
    initHero();
    initStarChips();
    initSearchLinks();
    initDestTabs();
    initAccordions();
    initAppForm();

    /* Skeletons for the card rows, then reveal and start the carousels */
    SOTC.fakeLoad().then(function () {
      SOTC.revealStaticSkeletons();
      initOffers();
      initTrending();
      initFlights();
      SOTC.lazyImages();
    });
  });
})(window, window.jQuery);
