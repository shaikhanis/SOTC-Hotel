/* ==========================================================================
   SOTC Hotels - Search results (SRP) behaviour (jQuery)
   Figma 41:856 (grid) / 72:1191 (list) / 633:6592 (no results) / 117:5152 (mobile)
   All markup is static in hotel-listing.html; this file only:
   - filters / sorts / pages the existing .lst-card elements via data-*
   - toggles accordions, sheets, sort menu, tooltips, view mode
   - updates small text values (result count, city, summary, slider labels)
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = window.SOTC;
  var PAGE_SIZE = 8;
  var BASE_TOTAL = 265; /* Figma result count for the default search */
  var mqDesktop = window.matchMedia("(min-width: 1200px)");
  var mqSingle = window.matchMedia("(max-width: 767.98px)");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var $results = $("#lstResults");
  var $cards = $results.children(".lst-card");
  var $banners = $results.children(".lst-banner");
  var $empty = $("#lstEmpty");
  var $more = $(".lst-more");
  var $moreSkeleton = $(".lst-results--more");
  var forceEmpty = /(?:^|[?&])results=none(?:&|$)/.test(window.location.search);

  var state = {
    sort: "price-asc",
    limit: PAGE_SIZE,
    quick: { zero: true, breakfast: false, refundable: false, airport: false }
  };
  var DEFAULT_QUICK = $.extend({}, state.quick);

  /* "125950" -> "1 25 950" (Indian grouping, space separated as in Figma) */
  function indianNumber(n) {
    var s = String(Math.round(n));
    if (s.length <= 3) return s;
    var last = s.slice(-3);
    var rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, " ");
    return rest + " " + last;
  }

  /* ------------------------------------------------------------------------
     Search summary (city, dates, guests) from the stored search
     ------------------------------------------------------------------------ */
  function initSummary() {
    var search = SOTC.getSearch();
    var city = String(search.city || "New Delhi").split(",")[0];
    var h = SOTC.helpers;
    $(".js-city").text(city);
    document.title = "Hotels in " + city + " | SOTC Hotels";
    try {
      var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      var a = h.parseISODate(search.checkIn);
      var b = h.parseISODate(search.checkOut);
      if (!isNaN(a) && !isNaN(b)) {
        $(".js-sum-dates").text(a.getDate() + " " + months[a.getMonth()] + " - " + b.getDate() + " " + months[b.getMonth()]);
      }
    } catch (e) { /* keep the static default */ }
    var rooms = $.isArray(search.rooms) && search.rooms.length ? search.rooms : [{ adults: 2, children: 0 }];
    var guests = 0;
    $.each(rooms, function (i, r) { guests += (Number(r.adults) || 0) + (Number(r.children) || 0); });
    $(".js-sum-rooms").text(rooms.length + (rooms.length > 1 ? " Rooms" : " Room"));
    $(".js-sum-guests").text(guests + (guests === 1 ? " Guest" : " Guests"));
  }

  /* ------------------------------------------------------------------------
     Filter state from the (shared) filter panel
     ------------------------------------------------------------------------ */
  function checked(name) {
    return $('#lstFilters input[name="' + name + '"]:checked').map(function () { return this.value; }).get();
  }

  function readFilters() {
    return {
      name: checked("name"),
      star: checked("star"),
      locality: checked("locality"),
      type: checked("type"),
      cancel: checked("cancel"),
      meals: checked("meals"),
      amenity: checked("amenity"),
      min: Number($(".js-range-min").val()),
      max: Number($(".js-range-max").val())
    };
  }

  function activeFilterCount(f) {
    var n = f.name.length + f.star.length + f.locality.length + f.type.length + f.cancel.length + f.meals.length + f.amenity.length;
    var $min = $(".js-range-min");
    if (f.min > Number($min.attr("min")) || f.max < Number($min.attr("max"))) n += 1;
    return n;
  }

  function isDefault(f) {
    if (activeFilterCount(f)) return false;
    for (var k in state.quick) {
      if (state.quick[k] !== DEFAULT_QUICK[k]) return false;
    }
    return true;
  }

  function matches($c, f) {
    var d = $c.data();
    var amen = String(d.amenities).split(" ");
    if (f.name.length && $.inArray(String(d.name), f.name) < 0) return false;
    if (f.star.length && $.inArray(String(d.star), f.star) < 0) return false;
    if (f.locality.length && $.inArray(d.locality, f.locality) < 0) return false;
    if (f.type.length && $.inArray(d.type, f.type) < 0) return false;
    if (f.cancel.length && $.inArray(d.cancel, f.cancel) < 0) return false;
    if (f.meals.length && $.inArray(d.meals, f.meals) < 0) return false;
    for (var i = 0; i < f.amenity.length; i++) {
      if ($.inArray(f.amenity[i], amen) < 0) return false;
    }
    if (d.price < f.min || d.price > f.max) return false;
    if (state.quick.zero && Number(d.zero) !== 1) return false;
    if (state.quick.breakfast && d.meals === "none") return false;
    if (state.quick.refundable && d.cancel !== "refundable") return false;
    if (state.quick.airport && Number(d.airport) !== 1) return false;
    return true;
  }

  var SORTERS = {
    "price-asc": function (a, b) { return $(a).data("price") - $(b).data("price"); },
    "price-desc": function (a, b) { return $(b).data("price") - $(a).data("price"); },
    "star-desc": function (a, b) { return $(b).data("star") - $(a).data("star") || $(a).data("price") - $(b).data("price"); },
    "star-asc": function (a, b) { return $(a).data("star") - $(b).data("star") || $(a).data("price") - $(b).data("price"); },
    "recommended": function (a, b) { return $(a).data("rank") - $(b).data("rank"); }
  };

  /* ------------------------------------------------------------------------
     Apply: sort existing cards, show the first `limit` matches, place banners
     ------------------------------------------------------------------------ */
  function render(animate) {
    var f = readFilters();
    var sorted = $cards.get().sort(SORTERS[state.sort] || SORTERS["price-asc"]);
    var matched = forceEmpty ? [] : $.grep(sorted, function (el) { return matches($(el), f); });
    var shown = matched.slice(0, state.limit);

    $results.append(sorted); /* reorder (banners are re-inserted below) */
    $cards.prop("hidden", true).removeClass("is-entering");
    $(shown).each(function (i) {
      var $c = $(this).prop("hidden", false);
      if (animate && !reduceMotion) $c.addClass("is-entering")[0].style.animationDelay = (i % 4) * 60 + "ms";
    });

    /* Banners after every 2nd grid row (41:856) or every 3rd card in one column (list 72:1191, mobile 117:5152) */
    var every = mqSingle.matches || $results.hasClass("is-list") ? 3 : 4;
    $banners.each(function (i) {
      var anchor = shown[(i + 1) * every - 1];
      if (anchor) $(this).insertAfter(anchor).prop("hidden", false);
      else $(this).appendTo($results).prop("hidden", true);
    });

    var none = matched.length === 0;
    $results.prop("hidden", none);
    $empty.prop("hidden", !none);
    $empty.find(".js-clear-filters").prop("hidden", forceEmpty);
    $more.prop("hidden", none || matched.length <= state.limit);

    var count = forceEmpty ? 0 : (isDefault(f) ? BASE_TOTAL : matched.length);
    $(".js-count").text(count);

    var active = activeFilterCount(f);
    $(".js-filter-count").text(active).prop("hidden", active === 0);
  }

  /* ------------------------------------------------------------------------
     Sheets (edit search, filters, sort, offers) - bottom sheets on mobile
     ------------------------------------------------------------------------ */
  var $backdrop = $(".lst-backdrop");
  var lastFocus = null;

  function openSheet(id) {
    var $s = $("#" + id);
    if (!$s.length) return;
    closeTips();
    closeSheet(true);
    lastFocus = document.activeElement;
    if (id === "lstFilters") expandAllGroups();
    $s.addClass("is-open").attr("aria-hidden", "false");
    $('[aria-controls="' + id + '"].js-sheet-open').attr("aria-expanded", "true");
    $backdrop.prop("hidden", false);
    $("html").addClass("lst-locked");
    setTimeout(function () {
      $s.find("button, input, [tabindex]:not([tabindex='-1'])").filter(":visible").first().trigger("focus");
    }, 60);
  }

  function closeSheet(silent) {
    var $open = $(".lst-sheet.is-open");
    if (!$open.length) return;
    $open.removeClass("is-open");
    $open.each(function () {
      $('[aria-controls="' + this.id + '"].js-sheet-open').attr("aria-expanded", "false");
    });
    $backdrop.prop("hidden", true);
    $("html").removeClass("lst-locked");
    if (!silent && lastFocus && $(lastFocus).is(":visible")) lastFocus.focus();
  }

  /* Sheets only exist below their breakpoints; leaving them closes the sheet */
  function closeIfStatic() {
    var $open = $(".lst-sheet.is-open");
    if (!$open.length) return;
    var id = $open.attr("id");
    if ((id === "lstFilters" && mqDesktop.matches) || (id === "lstSearchSheet" && window.innerWidth >= 992)) closeSheet(true);
  }

  var expandedOnce = false;
  function expandAllGroups() {
    if (expandedOnce || mqDesktop.matches) return;
    expandedOnce = true;
    $("#lstFilters .js-fgroup").each(function () { toggleGroup($(this), true); });
  }

  function toggleGroup($btn, open) {
    $btn.attr("aria-expanded", String(open));
    $("#" + $btn.attr("aria-controls")).prop("hidden", !open);
  }

  /* ------------------------------------------------------------------------
     Tooltips: address, pay at hotel, all amenities (one shared element each)
     ------------------------------------------------------------------------ */
  var $tipTrigger = null;

  function closeTips() {
    $(".lst-tip").prop("hidden", true).removeClass("is-below");
    if ($tipTrigger) $tipTrigger.attr("aria-expanded", "false");
    $tipTrigger = null;
  }

  function openTip($trigger) {
    var id = $trigger.data("tip");
    var $tip = $("#" + id);
    if ($tipTrigger && $tipTrigger[0] === $trigger[0]) { closeTips(); return; }
    closeTips();
    if (id === "lstTipAddress") $tip.find(".js-tip-text").text($.trim($trigger.find(".lst-card__address-text").text()));
    $tip.prop("hidden", false);
    var r = $trigger[0].getBoundingClientRect();
    var w = $tip.outerWidth();
    var h = $tip.outerHeight();
    var vw = document.documentElement.clientWidth;
    var left = Math.max(8, Math.min(r.left - 8, vw - w - 8));
    var below = r.top - h - 12 < 0;
    var top = below ? r.bottom + 12 : r.top - h - 12;
    var arrow = Math.max(12, Math.min(r.left + Math.min(r.width, 24) / 2 - left - 7, w - 26));
    $tip.toggleClass("is-below", below).css({ left: left + window.scrollX, top: top + window.scrollY });
    $tip[0].style.setProperty("--lst-arrow", arrow + "px");
    $trigger.attr("aria-expanded", "true");
    $tipTrigger = $trigger;
  }

  /* ------------------------------------------------------------------------
     Price range slider
     ------------------------------------------------------------------------ */
  function paintRange() {
    var $min = $(".js-range-min");
    var $max = $(".js-range-max");
    var lo = Number($min.attr("min"));
    var hi = Number($min.attr("max"));
    var a = Number($min.val());
    var b = Number($max.val());
    var $range = $(".js-range");
    $range[0].style.setProperty("--lst-from", ((a - lo) / (hi - lo)) * 100 + "%");
    $range[0].style.setProperty("--lst-to", ((b - lo) / (hi - lo)) * 100 + "%");
    $(".js-range-min-out").text("₹ " + indianNumber(a));
    $(".js-range-max-out").text("₹ " + indianNumber(b));
  }

  /* ------------------------------------------------------------------------
     Sorting UI (desktop listbox + mobile sheet)
     ------------------------------------------------------------------------ */
  function setSort(key) {
    if (!SORTERS[key]) return;
    state.sort = key;
    var $opt = $('.lst-sort__opt[data-sort="' + key + '"]');
    $(".lst-sort__opt").attr("aria-selected", "false");
    $opt.attr("aria-selected", "true");
    $(".js-sort-value").text($.trim($opt.text()));
    $('input[name="lstSortM"][value="' + key + '"]').prop("checked", true);
    render(true);
  }

  function toggleSortMenu(open) {
    var $btn = $(".js-sort-toggle");
    var $menu = $("#lstSortMenu");
    $btn.attr("aria-expanded", String(open));
    $menu.prop("hidden", !open);
    if (open) $menu.find('[aria-selected="true"]').trigger("focus");
  }

  /* ------------------------------------------------------------------------
     Clear all filters (quick filters back to the Figma default)
     ------------------------------------------------------------------------ */
  function clearFilters() {
    $("#lstFilters input[type=checkbox]").prop("checked", false);
    $(".js-range-min").val($(".js-range-min").attr("min"));
    $(".js-range-max").val($(".js-range-max").attr("max"));
    $(".js-fsearch").val("").trigger("input");
    state.quick = $.extend({}, DEFAULT_QUICK);
    syncQuick();
    paintRange();
    state.limit = PAGE_SIZE;
    render(true);
  }

  function syncQuick() {
    $(".js-quick").each(function () {
      $(this).attr("aria-pressed", String(!!state.quick[$(this).data("quick")]));
    });
  }

  /* ------------------------------------------------------------------------
     Bindings
     ------------------------------------------------------------------------ */
  function bind() {
    var $doc = $(document);

    /* Filter accordions */
    $doc.on("click", ".js-fgroup", function () {
      toggleGroup($(this), $(this).attr("aria-expanded") !== "true");
    });

    /* Checkbox filters apply instantly */
    $("#lstFilters").on("change", "input[type=checkbox]", function () {
      state.limit = PAGE_SIZE;
      render(true);
    });

    /* Search inside a filter group (hotel name / locality) */
    $doc.on("input", ".js-fsearch", function () {
      var q = $.trim(this.value).toLowerCase();
      var listId = $(this).data("target");
      var $list = $("#" + listId);
      var expanded = $list.siblings(".js-see-more").attr("aria-expanded") === "true";
      var visible = 0;
      $list.find(".lst-check").each(function () {
        var $l = $(this);
        var isMore = $l.hasClass("js-more-item");
        var hit = $l.text().toLowerCase().indexOf(q) > -1;
        var show = q ? hit : (!isMore || expanded);
        $l.prop("hidden", !show);
        if (show) visible += 1;
      });
      $('[data-empty-for="' + listId + '"]').prop("hidden", visible > 0);
    });

    /* See More / See Less */
    $doc.on("click", ".js-see-more", function () {
      var $btn = $(this);
      var open = $btn.attr("aria-expanded") !== "true";
      $btn.attr("aria-expanded", String(open)).text(open ? "See Less" : "See More");
      $("#" + $btn.attr("aria-controls")).find(".js-more-item").prop("hidden", !open);
    });

    /* Price range */
    $doc.on("input", ".js-range-min, .js-range-max", function () {
      var $min = $(".js-range-min");
      var $max = $(".js-range-max");
      var gap = 1000;
      if ($(this).is($min) && Number($min.val()) > Number($max.val()) - gap) $min.val(Number($max.val()) - gap);
      if ($(this).is($max) && Number($max.val()) < Number($min.val()) + gap) $max.val(Number($min.val()) + gap);
      paintRange();
    });
    $doc.on("change", ".js-range-min, .js-range-max", function () {
      state.limit = PAGE_SIZE;
      render(true);
    });

    /* Quick filters (desktop chips + mobile toolbar chips share state) */
    $doc.on("click", ".js-quick", function () {
      var key = $(this).data("quick");
      state.quick[key] = !state.quick[key];
      syncQuick();
      state.limit = PAGE_SIZE;
      render(true);
    });

    $doc.on("click", ".js-clear-filters", function () {
      clearFilters();
      SOTC.toast("All filters cleared.");
    });

    /* Sort: desktop listbox */
    $doc.on("click", ".js-sort-toggle", function (e) {
      e.stopPropagation();
      toggleSortMenu($(this).attr("aria-expanded") !== "true");
    });
    $doc.on("click", ".lst-sort__opt", function () {
      setSort($(this).data("sort"));
      toggleSortMenu(false);
      $(".js-sort-toggle").trigger("focus");
    });
    $("#lstSortMenu").on("keydown", function (e) {
      var $opts = $(this).find(".lst-sort__opt");
      var i = $opts.index(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        var next = (i + (e.key === "ArrowDown" ? 1 : -1) + $opts.length) % $opts.length;
        $opts.eq(next).trigger("focus");
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        $(document.activeElement).trigger("click");
      } else if (e.key === "Escape" || e.key === "Tab") {
        toggleSortMenu(false);
        if (e.key === "Escape") $(".js-sort-toggle").trigger("focus");
      }
    });

    /* Sort: mobile sheet */
    $doc.on("click", ".js-sort-apply", function () {
      setSort($('input[name="lstSortM"]:checked').val());
      closeSheet();
    });

    /* View toggle */
    $doc.on("click", ".js-view", function () {
      var view = $(this).data("view");
      $(".js-view").attr("aria-pressed", "false");
      $(this).attr("aria-pressed", "true");
      $results.toggleClass("is-list", view === "list");
      SOTC.store.set("lstView", view);
      render(false);
    });

    /* Load more: skeleton shimmer, then reveal the next static cards */
    $doc.on("click", ".js-load-more", function () {
      var $btn = $(this).addClass("is-loading").prop("disabled", true);
      $moreSkeleton.prop("hidden", false).toggleClass("is-list", $results.hasClass("is-list"));
      SOTC.fakeLoad(1200).then(function () {
        $moreSkeleton.prop("hidden", true);
        $btn.removeClass("is-loading").prop("disabled", false);
        state.limit += PAGE_SIZE;
        render(true);
      });
    });

    /* Sheets */
    $doc.on("click", ".js-sheet-open", function () {
      openSheet($(this).attr("aria-controls"));
    });
    $doc.on("click", ".js-sheet-close", function () {
      closeSheet();
    });

    /* Tooltips */
    $doc.on("click", ".js-tip", function (e) {
      e.preventDefault();
      e.stopPropagation();
      openTip($(this));
    });
    $doc.on("click", ".js-tip-close", function () {
      var $t = $tipTrigger;
      closeTips();
      if ($t) $t.trigger("focus");
    });
    $doc.on("click", function (e) {
      if (!$(e.target).closest(".lst-tip").length) closeTips();
      if (!$(e.target).closest(".lst-sort__wrap").length) toggleSortMenu(false);
    });
    if (mqSingle.addEventListener) mqSingle.addEventListener("change", function () { render(false); });
    $(window).on("resize", function () {
      closeTips();
      closeIfStatic();
    });

    /* Wishlist (needs login) + share */
    $doc.on("click", ".js-wish", function () {
      var $b = $(this);
      var on = $b.attr("aria-pressed") !== "true";
      $b.attr("aria-pressed", String(on));
      if (on) {
        SOTC.toast("Login to save hotels to your wishlist.");
        $(".js-open-login").first().trigger("click");
      }
    });
    $doc.on("click", ".js-share", function () {
      var title = $.trim($(this).closest(".lst-card").find(".lst-card__link").text());
      var url = window.location.href.split("?")[0].replace(/hotel-listing\.html$/, "hotel-detail.html");
      if (navigator.share) {
        navigator.share({ title: title, url: url }).catch(function () { /* user cancelled */ });
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () {
          SOTC.toast("Link copied to clipboard.", "success");
        }, function () { SOTC.toast("Unable to copy the link."); });
      } else {
        SOTC.toast("Sharing is not supported on this browser.");
      }
    });

    /* Copy coupon code */
    $doc.on("click", ".js-copy", function () {
      var code = String($(this).data("code")).replace(/[^A-Z0-9]/gi, "");
      var done = function () { SOTC.toast("Code " + code + " copied.", "success"); };
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, done);
      else done();
    });

    /* FAQ + link cloud accordions, "View More" FAQs */
    $doc.on("click", ".js-faq", function () {
      var $b = $(this);
      var open = $b.attr("aria-expanded") !== "true";
      $b.attr("aria-expanded", String(open));
      $("#" + $b.attr("aria-controls")).prop("hidden", !open);
    });
    $doc.on("click", ".js-faq-more", function () {
      var $b = $(this);
      var open = $b.attr("aria-expanded") !== "true";
      $b.attr("aria-expanded", String(open)).text(open ? "View Less" : "View More");
      $("[data-faq-more]").prop("hidden", !open);
    });

    /* About the city: Read More / Read Less */
    $doc.on("click", ".js-read-more", function () {
      $(this).attr("aria-expanded", "true").prop("hidden", true);
      $(".lst-about").addClass("is-expanded");
      $(".lst-about__rest, #lstAboutMore").prop("hidden", false);
    });
    $doc.on("click", ".js-read-less", function () {
      $(".lst-about__rest, #lstAboutMore").prop("hidden", true);
      $(".lst-about").removeClass("is-expanded");
      $(".js-read-more").attr("aria-expanded", "false").prop("hidden", false).trigger("focus");
    });

    /* Map modal: "Modify Search" goes to the search (band or edit sheet) */
    $doc.on("click", ".js-modify-search", function () {
      var modal = window.bootstrap && window.bootstrap.Modal.getInstance(document.getElementById("lstMapModal"));
      if (modal) modal.hide();
      setTimeout(function () {
        if (window.innerWidth < 992) {
          openSheet("lstSearchSheet");
        } else {
          window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
          $(".js-sw-city").first().trigger("focus");
        }
      }, 320);
    });

    /* Esc closes sheets / tooltips */
    $doc.on("keydown", function (e) {
      if (e.key !== "Escape") return;
      if ($(".lst-tip:not([hidden])").length) {
        var $t = $tipTrigger;
        closeTips();
        if ($t) $t.trigger("focus");
        return;
      }
      if ($(".search-dd:not([hidden])").length) return; /* search widget closes its own panel first */
      closeSheet();
    });

    /* Hide the floating map button while the footer is in view */
    var $fab = $(".lst-map-fab");
    var footer = document.querySelector(".site-footer");
    if (footer && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        $fab.toggleClass("is-hidden", entries[0].isIntersecting);
      }).observe(footer);
    }
  }

  /* ------------------------------------------------------------------------
     Bank offers carousel (Owl, auto width cards)
     ------------------------------------------------------------------------ */
  function initOffers() {
    SOTC.carousel($(".js-offers"), {
      autoWidth: true, items: 4, margin: 16, loop: false, autoplay: false, dots: false, nav: false
    });
  }

  $(function () {
    initSummary();
    paintRange();
    if (SOTC.store.get("lstView", "grid") === "list") $('.js-view[data-view="list"]').trigger("click");
    syncQuick();
    bind();
    render(false);
    initOffers();
    SOTC.fakeLoad().then(function () {
      SOTC.revealStaticSkeletons();
      SOTC.lazyImages();
      render(false); /* results container visibility depends on matches */
    });
  });
})(window, window.jQuery);
