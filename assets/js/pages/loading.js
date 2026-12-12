/* ==========================================================================
   SOTC Hotels - Search loading page (Figma 41:616 / mobile 117:5104)
   Markup is static. This script only:
   - shows the current search in the mobile summary (text values)
   - rotates the "Interesting Facts" tips (toggles hidden)
   - opens hotel-listing.html after ~2.5 s (Figma: after delay -> SRP)
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = window.SOTC;
  var ADVANCE_MS = 2500;
  var TIP_MS = 4500;
  var advanceTimer = null;
  var tipTimer = null;
  var current = 0;

  /* ---------- Search summary (mobile bar + page title) ---------- */
  var search = SOTC.getSearch();
  var h = SOTC.helpers;
  var city = search.city || "New Delhi";
  var shortDate = function (iso) { var d = h.parseISODate(iso); return d.getDate() + " " + d.toLocaleString("en-GB", { month: "short" }); };
  var rooms = search.rooms || [{ adults: 2, children: 0 }];
  var guests = rooms.reduce(function (sum, r) { return sum + r.adults + r.children; }, 0);

  $(".js-ld-city").text(city);
  if (search.checkIn && search.checkOut) $(".js-ld-dates").text(shortDate(search.checkIn) + " - " + shortDate(search.checkOut));
  $(".js-ld-rooms").text(rooms.length + " Room" + (rooms.length > 1 ? "s" : ""));
  $(".js-ld-guests").text(guests + " Guest" + (guests > 1 ? "s" : ""));
  document.title = "Searching Hotels in " + city + " | SOTC Hotels";

  /* ---------- Tips rotator ---------- */
  var $tips = $(".ld-tips__text");
  var $dots = $(".ld-tips__dot");

  function showTip(i) {
    current = i;
    $tips.prop("hidden", true).removeClass("is-active").eq(i).prop("hidden", false).addClass("is-active");
    $dots.removeClass("is-active").attr("aria-pressed", "false").eq(i).addClass("is-active").attr("aria-pressed", "true");
  }

  function startTips() {
    clearInterval(tipTimer);
    tipTimer = setInterval(function () { showTip((current + 1) % $tips.length); }, TIP_MS);
  }

  $dots.on("click", function () {
    showTip($dots.index(this));
    startTips();
  });
  startTips();

  /* ---------- Auto-advance to the results ---------- */
  function goToResults() {
    window.location.href = "hotel-listing.html";
  }

  advanceTimer = setTimeout(goToResults, ADVANCE_MS);

  /* Pause while the user edits the search and offer a manual link instead */
  $(".ld-band").on("focusin click", function () {
    clearTimeout(advanceTimer);
    $(".ld-skip").addClass("is-visible");
  });
})(window, window.jQuery);
