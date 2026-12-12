/* ==========================================================================
   SOTC Hotels - Hotel detail page (PDP)
   Figma: 144:691 PDP, 865:4798 Wishlisted, 878:33080 No Rooms,
   492:6182 Image preview, 852:5172 All Amenities, 887:4827 Fare Unavailable,
   mobile 228:3287 / 503:9240 / 230:2419 / 234:3711.
   All markup is static in hotel-detail.html; this file only adds behaviour
   (classes, hidden/aria attributes, small text values, carousels, modals).
   ========================================================================== */
(function (window, document, $) {
  "use strict";

  var SOTC = window.SOTC;
  var h = SOTC.helpers;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var mqMobile = window.matchMedia("(max-width: 991.98px)");
  var forceNoRooms = /(?:\?|&)rooms=none(?:&|$)/.test(window.location.search);
  var COUPONS = { ICICI2675: true, HDFC3456: true };

  var state = {
    roomId: "deluxe",
    planId: "deluxe-bf",
    ratePlan: "Room with Breakfast",
    roomName: "Deluxe Room, 1 Queen Bed With Breakfast",
    price: 12640,
    shownPrice: 12640,
    paymentMode: "zero",
    coupon: ""
  };

  /* ------------------------------------------------------------------------
     Search summary (mobile bar) from the stored search
     ------------------------------------------------------------------------ */
  function initSummary() {
    var s = SOTC.getSearch();
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var day = function (iso) {
      var d = h.parseISODate(iso);
      return d.getDate() + " " + months[d.getMonth()];
    };
    var rooms = (s.rooms || []).length || 1;
    var guests = (s.rooms || []).reduce(function (sum, r) { return sum + (r.adults || 0) + (r.children || 0); }, 0) || 2;
    $(".js-sum-city").text(String(s.city || "New Delhi").split(",")[0]);
    if (s.checkIn && s.checkOut) $(".js-sum-dates").text(day(s.checkIn) + " - " + day(s.checkOut));
    $(".js-sum-rooms").text(rooms + (rooms > 1 ? " Rooms" : " Room"));
    $(".js-sum-guests").text(guests + (guests > 1 ? " Guests" : " Guest"));
  }

  /* ------------------------------------------------------------------------
     Carousels
     ------------------------------------------------------------------------ */
  function initMobileGallery() {
    var $owl = $(".js-mgallery-owl");
    if (!$owl.length || !$.fn.owlCarousel) return;
    $owl.owlCarousel({
      items: 1, margin: 0, loop: true, dots: true, nav: false, smartSpeed: 500,
      autoplay: !reduceMotion, autoplayTimeout: 5000, autoplayHoverPause: true
    });
  }

  function initRoomCarousels() {
    $(".js-room-owl").each(function () {
      SOTC.carousel($(this), { items: 1, margin: 0, dots: true, loop: true, autoplay: false, smartSpeed: 450 });
    });
  }

  /* ------------------------------------------------------------------------
     Lightbox (Bootstrap modal). Thumbs are static; a group shows a subset.
     ------------------------------------------------------------------------ */
  function initLightbox() {
    var $modal = $("#pdpLightbox");
    if (!$modal.length) return;
    var modal = window.bootstrap.Modal.getOrCreateInstance($modal[0]);
    var $img = $modal.find(".js-lightbox-img");
    var $status = $modal.find(".js-lightbox-status");
    var index = 0;

    function visibleThumbs() {
      return $modal.find(".js-lightbox-thumb:not([hidden])");
    }

    function show(i) {
      var $thumbs = visibleThumbs();
      var n = $thumbs.length;
      if (!n) return;
      index = (i + n) % n;
      var $t = $thumbs.eq(index);
      $thumbs.removeClass("is-active").removeAttr("aria-current");
      $t.addClass("is-active").attr("aria-current", "true");
      $img.removeClass("is-swapping");
      $img.attr({ src: $t.data("src"), alt: $t.data("alt") });
      window.requestAnimationFrame(function () { $img.addClass("is-swapping"); });
      $status.text("Photo " + (index + 1) + " of " + n);
      if ($t[0].scrollIntoView && $modal.hasClass("show")) {
        $t[0].scrollIntoView({ block: "nearest", inline: "center", behavior: reduceMotion ? "auto" : "smooth" });
      }
    }

    $(document).on("click", ".js-lightbox-open", function () {
      var $btn = $(this);
      var group = $btn.data("group");
      $modal.find(".js-lightbox-title").text($btn.data("title"));
      $modal.find(".js-lightbox-thumb").each(function () {
        $(this).prop("hidden", String($(this).data("groups")).split(" ").indexOf(group) < 0);
      });
      var start = 0;
      visibleThumbs().each(function (i) {
        if ($(this).data("src") === $btn.data("src")) start = i;
      });
      show(start);
      modal.show();
    });

    $modal.on("click", ".js-lightbox-prev", function () { show(index - 1); });
    $modal.on("click", ".js-lightbox-next", function () { show(index + 1); });
    $modal.on("click", ".js-lightbox-thumb", function () { show(visibleThumbs().index(this)); });
    $modal.on("keydown", function (e) {
      if (e.key === "ArrowRight") { show(index + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { show(index - 1); e.preventDefault(); }
    });

    /* Swipe on touch screens */
    var startX = null;
    $modal.on("touchstart", ".pdp-lightbox__stage", function (e) {
      startX = e.originalEvent.touches[0].clientX;
    });
    $modal.on("touchend", ".pdp-lightbox__stage", function (e) {
      if (startX === null) return;
      var dx = e.originalEvent.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) show(index + (dx < 0 ? 1 : -1));
      startX = null;
    });
  }

  /* ------------------------------------------------------------------------
     Popovers / tooltips (All amenities, View Map, Pay at Hotel)
     ------------------------------------------------------------------------ */
  function closePopovers($except) {
    $(".js-pop-toggle[aria-expanded='true']").not($except || $()).each(function () {
      $(this).attr("aria-expanded", "false");
      $("#" + $(this).attr("aria-controls")).prop("hidden", true);
    });
  }

  function initPopovers() {
    $(document).on("click", ".js-pop-toggle", function (e) {
      e.stopPropagation();
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") !== "true";
      closePopovers($btn);
      $btn.attr("aria-expanded", String(open));
      $("#" + $btn.attr("aria-controls")).prop("hidden", !open);
    });
    $(document).on("click", ".js-pop-close", function (e) {
      e.stopPropagation();
      var id = $(this).closest(".pdp-popover").attr("id");
      var $btn = $('.js-pop-toggle[aria-controls="' + id + '"]');
      closePopovers();
      $btn.trigger("focus");
    });
    $(document).on("click", ".pdp-popover", function (e) { e.stopPropagation(); });
    $(document).on("click", function () { closePopovers(); });
    $(document).on("keydown", function (e) {
      if (e.key === "Escape") closePopovers();
    });
  }

  /* ------------------------------------------------------------------------
     Tabs: smooth scroll + scroll-spy
     ------------------------------------------------------------------------ */
  function initTabs() {
    var $tabs = $(".js-tabs");
    var $links = $tabs.find(".pdp-tabs__tab");
    var $sections = $(".js-spy");
    var ticking = false;
    var lockUntil = 0;

    function offset() {
      var top = parseFloat(window.getComputedStyle($tabs[0]).top) || 0;
      return top + $tabs.outerHeight() + 12;
    }

    function setActive(id) {
      var $active = $links.filter('[href="#' + id + '"]');
      if ($active.hasClass("is-active")) return;
      $links.removeClass("is-active").removeAttr("aria-current");
      $active.addClass("is-active").attr("aria-current", "true");
      /* keep the active tab visible when the bar scrolls horizontally (mobile) */
      var track = $tabs[0];
      if (track.scrollWidth > track.clientWidth) {
        var left = $active[0].offsetLeft - (track.clientWidth - $active[0].offsetWidth) / 2;
        track.scrollTo({ left: left, behavior: reduceMotion ? "auto" : "smooth" });
      }
    }

    function spy() {
      ticking = false;
      if (Date.now() < lockUntil) return;
      var line = offset() + 4;
      var current = $sections.first().attr("id");
      $sections.each(function () {
        if (!this.hidden && this.getBoundingClientRect().top <= line) current = this.id;
      });
      if (window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 2) {
        current = $sections.last().attr("id");
      }
      setActive(current);
    }

    $links.on("click", function (e) {
      var id = $(this).attr("href").slice(1);
      var el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      var y = el.getBoundingClientRect().top + window.pageYOffset - offset();
      lockUntil = Date.now() + (reduceMotion ? 50 : 700);
      setActive(id);
      window.scrollTo({ top: y, behavior: reduceMotion ? "auto" : "smooth" });
    });

    $(window).on("scroll resize", function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(spy);
      }
    });
    spy();
  }

  /* ------------------------------------------------------------------------
     About: Read More / Read Less
     ------------------------------------------------------------------------ */
  function initAbout() {
    $(".js-about-toggle").on("click", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") !== "true";
      $btn.attr("aria-expanded", String(open));
      $("#" + $btn.attr("aria-controls")).toggleClass("is-expanded", open);
      $btn.find(".js-about-ellipsis").prop("hidden", open);
      $btn.find(".js-about-label").text(open ? " Read Less" : "Read More");
    });
  }

  /* ------------------------------------------------------------------------
     Rooms: accordion, filters, rate selection
     ------------------------------------------------------------------------ */
  function setRoomOpen($room, open) {
    $room.toggleClass("is-open", open);
    $room.find(".js-room-toggle").attr("aria-expanded", String(open));
    $room.find(".pdp-room__collapse").prop("inert", !open);
  }

  function applyFilters() {
    var active = $(".js-filter.is-active").map(function () { return $(this).data("filter"); }).get();
    var anyRoom = false;
    $(".js-room").each(function () {
      var $room = $(this);
      var count = 0;
      $room.find(".js-plan").each(function () {
        var tags = String($(this).data("tags")).split(" ");
        var ok = !forceNoRooms && active.every(function (f) { return tags.indexOf(f) > -1; });
        $(this).prop("hidden", !ok);
        if (ok) count++;
      });
      $room.prop("hidden", count === 0);
      if (count) anyRoom = true;
    });
    $(".js-norooms").prop("hidden", anyRoom);
    $(".js-rooms").toggleClass("is-empty", !anyRoom);
  }

  function tweenPrice(to) {
    var from = state.shownPrice;
    var paint = function (v) {
      state.shownPrice = v;
      $(".js-price").text(h.formatINR(v));
      $(".js-price-bar").text(h.formatINR(v, { space: true }));
    };
    if (reduceMotion || from === to) { paint(to); return; }
    var start = null;
    window.cancelAnimationFrame(tweenPrice.id);
    var step = function (ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / 450);
      paint(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) tweenPrice.id = window.requestAnimationFrame(step);
    };
    tweenPrice.id = window.requestAnimationFrame(step);
  }

  function selectPlan($plan) {
    $(".js-plan.is-selected").removeClass("is-selected").find(".js-plan-select")
      .removeClass("is-selected").attr("aria-pressed", "false")
      .each(function () {
        $(this).find(".js-select-text").text("Select");
        $(this).attr("aria-label", "Select: " + $(this).closest(".js-plan").data("label"));
      });
    $plan.addClass("is-selected").find(".js-plan-select")
      .addClass("is-selected").attr({ "aria-pressed": "true", "aria-label": "Selected: " + $plan.data("label") })
      .find(".js-select-text").text("Selected");

    state.roomId = $plan.data("room");
    state.planId = $plan.data("plan");
    state.ratePlan = $plan.find(".pdp-plan__name").text();
    state.roomName = $plan.data("label");
    state.price = Number($plan.data("price"));

    $(".js-room-name").text(state.roomName).filter("[title]").attr("title", state.roomName);
    $(".js-full-amount").text(h.formatINR(state.price, { space: true }));
    tweenPrice(state.price);
  }

  function initRooms() {
    $(document).on("click", ".js-room-toggle", function () {
      var $room = $(this).closest(".js-room");
      setRoomOpen($room, !$room.hasClass("is-open"));
    });

    $(document).on("click", ".js-filter", function () {
      var on = !$(this).hasClass("is-active");
      $(this).toggleClass("is-active", on).attr("aria-pressed", String(on));
      applyFilters();
    });

    $(document).on("click", ".js-plan-select", function () {
      var $plan = $(this).closest(".js-plan");
      if ($plan.data("soldout")) {
        window.bootstrap.Modal.getOrCreateInstance(document.getElementById("pdpFareModal")).show();
        return;
      }
      if ($plan.hasClass("is-selected")) return;
      selectPlan($plan);
      SOTC.toast("Room selected: " + state.roomName + ".", "success");
    });

    /* Fare unavailable: "Edit Search" opens the search (sheet on mobile) */
    $(".js-fare-edit").on("click", function () {
      var fare = window.bootstrap.Modal.getOrCreateInstance(document.getElementById("pdpFareModal"));
      $("#pdpFareModal").one("hidden.bs.modal", function () {
        if (mqMobile.matches) {
          window.bootstrap.Offcanvas.getOrCreateInstance(document.getElementById("pdpSearch")).show();
        } else {
          window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
          $("#pdpSearch .js-sw-city").trigger("focus");
        }
      });
      fare.hide();
    });
  }

  /* ------------------------------------------------------------------------
     Payment mode (booking card radios + mobile sheet stay in sync)
     ------------------------------------------------------------------------ */
  function initPayment() {
    $(document).on("change", ".js-pay-mode", function () {
      state.paymentMode = this.value;
      $(".js-pay-mode").each(function () { this.checked = this.value === state.paymentMode; });
      $(".js-zero-note").prop("hidden", state.paymentMode !== "zero");
      $(".pdp-sheet__option").each(function () {
        $(this).toggleClass("is-active", $(this).find("input").prop("checked"));
      });
    });

    $(document).on("click", ".js-book", function () {
      var $btn = $(this);
      if ($btn.hasClass("is-loading")) return;
      $btn.addClass("is-loading").attr("aria-busy", "true");
      SOTC.store.set("booking", {
        hotelName: $(".pdp-title__name").text(),
        roomId: state.roomId,
        planId: state.planId,
        roomName: state.roomName,
        ratePlan: state.ratePlan,
        price: state.price,
        paymentMode: state.paymentMode,
        coupon: state.coupon || null
      });
      window.setTimeout(function () {
        window.location.href = "booking-review.html";
      }, reduceMotion ? 150 : 700);
    });
  }

  /* ------------------------------------------------------------------------
     Wishlist, share, PDF
     ------------------------------------------------------------------------ */
  function initActions() {
    $(".js-pdp-wish").on("click", function () {
      var on = $(this).attr("aria-pressed") !== "true";
      $(this).attr("aria-pressed", String(on)).toggleClass("is-active", on);
      $(this).find(".js-wish-label").text(on ? "Remove from Wishlist" : "Add to Wishlist");
      if (on) {
        SOTC.toast("Added to your Wishlist. Login to keep it across devices.", "success");
        $(".js-open-login").first().trigger("click");
      } else {
        SOTC.toast("Removed from your Wishlist.");
      }
    });

    $(".js-share").on("click", function () {
      var url = window.location.href.split("#")[0];
      var done = function () { SOTC.toast("Hotel link copied to clipboard.", "success"); };
      if (navigator.share && mqMobile.matches) {
        navigator.share({ title: document.title, url: url }).catch(function () {});
      } else if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(done, function () { SOTC.toast("Could not copy the link. Please copy it from the address bar.", "error"); });
      } else {
        SOTC.toast("Copy the link from the address bar to share this hotel.");
      }
    });

    $(".js-pdf").on("click", function () {
      SOTC.toast("Your hotel details PDF is being prepared (demo).");
    });
  }

  /* ------------------------------------------------------------------------
     Offers / coupon code
     ------------------------------------------------------------------------ */
  function initCoupon() {
    var $form = $(".js-coupon");
    var $input = $form.find(".js-coupon-input");
    var $apply = $form.find(".js-coupon-apply");
    var $msg = $form.find(".js-coupon-msg");

    function message(text, ok) {
      $msg.text(text).prop("hidden", !text).toggleClass("is-error", !ok).toggleClass("is-success", !!ok);
    }

    function reset() {
      state.coupon = "";
      $input.prop("readonly", false).removeClass("is-valid is-invalid").removeAttr("aria-invalid").val("");
      $apply.text("Apply").removeClass("is-ready");
      $(".js-offer").prop("checked", false).closest(".pdp-offer").removeClass("is-active");
      message("");
    }

    function apply() {
      var code = $.trim($input.val()).toUpperCase();
      $input.val(code);
      var invalid = function (text) {
        $input.removeClass("is-valid").addClass("is-invalid").attr("aria-invalid", "true");
        window.requestAnimationFrame(function () { $input.removeClass("is-shaking"); });
        message(text, false);
      };
      if (!code) return invalid("Please enter a coupon code.");
      if (!/^[A-Z0-9]{4,20}$/.test(code)) return invalid("Coupon codes use letters and numbers only.");
      if (!COUPONS[code]) return invalid("This coupon code is not valid. Please try another.");
      state.coupon = code;
      $input.removeClass("is-invalid").addClass("is-valid").removeAttr("aria-invalid").prop("readonly", true);
      $apply.text("Remove").addClass("is-ready");
      $(".js-offer").each(function () {
        this.checked = this.value === code;
        $(this).closest(".pdp-offer").toggleClass("is-active", this.checked);
      });
      message("Coupon " + code + " applied successfully!", true);
    }

    $input.on("input", function () {
      this.value = this.value.replace(/[^A-Za-z0-9]/g, "");
      $apply.toggleClass("is-ready", !!this.value);
      if ($input.hasClass("is-invalid")) {
        $input.removeClass("is-invalid").removeAttr("aria-invalid");
        message("");
      }
    });

    $form.on("submit", function (e) {
      e.preventDefault();
      if (state.coupon) reset(); else apply();
    });

    $(".js-offer").on("change", function () {
      if (state.coupon) reset();
      $input.val(this.value);
      apply();
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  $(document).on("sotc:ready", function () {
    initSummary();
    initMobileGallery();
    initLightbox();
    initPopovers();
    initTabs();
    initAbout();
    initRooms();
    initPayment();
    initActions();
    initCoupon();

    /* Rooms list: skeleton for ~1.2s, then the static list (or the No Rooms block) */
    SOTC.fakeLoad(1200).then(function () {
      SOTC.revealStaticSkeletons();
      applyFilters();
      initRoomCarousels();
      SOTC.lazyImages();
      $(window).trigger("scroll");
    });
  });
})(window, document, window.jQuery);
