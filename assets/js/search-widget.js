/* ==========================================================================
   SOTC Hotels - Search widget behaviour (jQuery)
   The markup is plain static HTML in each page (form.js-search-widget).
   This script only opens / closes panels, toggles classes and updates text.
   Figma: 3:195 (bar), 25:1710 (city), 25:1812 (calendar), 39:9308 + 38:9130
   (guests / multi-room), mobile 25:1447 (stacked card + full-screen sheets).
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = (window.SOTC = window.SOTC || {});
  var MAX_ROOMS = 4;
  var MAX_GUESTS = 4; /* per room */
  var MAX_SUGGESTIONS = 6;
  var CALENDAR_MONTHS = 12;
  var MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var WEEKDAY_INITIALS = ["M", "T", "W", "T", "F", "S", "S"];
  var mq = window.matchMedia("(max-width: 991.98px)");

  function h() { return SOTC.helpers; }

  function Widget(form) {
    this.$f = $(form);
    this.open = null;
    this.cursor = 0;
    this.today = new Date();
    this.today.setHours(0, 0, 0, 0);
    this.monthStart = new Date(this.today.getFullYear(), this.today.getMonth(), 1);
    this.monthCount = CALENDAR_MONTHS;
    this.maxDate = new Date(this.monthStart.getFullYear(), this.monthStart.getMonth() + this.monthCount, 0);
    this.renderCalendar();
    this.bind();
    this.restore();
  }

  /* ---------- Panels ---------- */
  Widget.prototype.openPanel = function (name) {
    var $f = this.$f;
    this.closeConfirm();
    $f.find(".search-dd").prop("hidden", true);
    $f.find(".js-sw-field").removeClass("is-open").attr("aria-expanded", "false");
    $f.find('[data-dd="' + name + '"]').prop("hidden", false);
    $f.find('.js-sw-field[data-panel="' + name + '"]').addClass("is-open").attr("aria-expanded", "true");
    $f.find(".js-sw-city").attr("aria-expanded", String(name === "city"));
    this.open = name;
    $("body").toggleClass("is-locked", mq.matches);
    if (name === "calendar") {
      var checkIn = h().parseISODate($f.find("[name=checkIn]").val());
      this.cursor = Math.max(0, Math.min(this.monthCount - 2, this.monthIndex(checkIn)));
      this.showMonths();
      if (mq.matches) this.scrollToMonth(checkIn);
    }
    if (name === "city") {
      var input = $f.find(".js-sw-city")[0];
      if (document.activeElement !== input) { input.focus(); input.select(); }
      this.filter(true);
    }
  };

  Widget.prototype.close = function () {
    if (!this.open) return;
    if (this.open === "calendar" && !this.$f.find("[name=checkOut]").val()) {
      /* Never leave the search without a check-out: default to +1 night */
      var ci = h().parseISODate(this.$f.find("[name=checkIn]").val());
      this.setDates(ci, new Date(ci.getFullYear(), ci.getMonth(), ci.getDate() + 1));
    }
    this.$f.find(".search-dd").prop("hidden", true);
    this.$f.find(".js-sw-field").removeClass("is-open").attr("aria-expanded", "false");
    this.$f.find(".js-sw-city").attr("aria-expanded", "false");
    this.open = null;
    this.closeConfirm();
    $("body").removeClass("is-locked");
  };

  /* ---------- City suggestions ---------- */
  Widget.prototype.filter = function (showAll) {
    var q = $.trim(this.$f.find(".js-sw-city").val()).toLowerCase();
    var shown = 0;
    this.$f.find(".city-list li").each(function () {
      var text = $(this).text().toLowerCase();
      var match = showAll || !q || text.indexOf(q) > -1;
      var visible = match && shown < MAX_SUGGESTIONS;
      if (visible) shown++;
      $(this).prop("hidden", !visible).attr("aria-selected", "false").find(".city-option").removeClass("is-highlighted");
    });
    this.$f.find(".city-list__empty").prop("hidden", shown > 0);
    this.highlight = showAll ? -1 : (shown ? 0 : -1);
    this.paintHighlight();
  };

  Widget.prototype.visibleOptions = function () {
    return this.$f.find(".city-list li:not([hidden]) .city-option");
  };

  Widget.prototype.paintHighlight = function () {
    var i = this.highlight;
    this.visibleOptions().each(function (n) {
      $(this).toggleClass("is-highlighted", n === i).parent().attr("aria-selected", String(n === i));
    });
  };

  Widget.prototype.pickCity = function (value) {
    this.$f.find(".js-sw-city").val(value);
    this.$f.find(".search-widget__error").prop("hidden", true);
    this.$f.find(".search-widget__field--city").removeClass("is-invalid");
    this.openPanel("calendar");
  };

  /* ---------- Calendar ---------- */
  Widget.prototype.monthIndex = function (date) {
    return (date.getFullYear() - this.monthStart.getFullYear()) * 12 + date.getMonth() - this.monthStart.getMonth();
  };

  Widget.prototype.renderCalendar = function () {
    var self = this;
    var $months = this.$f.find(".calendar__months");
    var $next = $months.find(".calendar__nav--next");
    var fragment = document.createDocumentFragment();

    $months.find(".calendar__month").remove();
    for (var i = 0; i < this.monthCount; i++) {
      var month = new Date(this.monthStart.getFullYear(), this.monthStart.getMonth() + i, 1);
      var monthName = MONTH_NAMES[month.getMonth()] + " " + month.getFullYear();
      var $month = $("<div>", { "class": "calendar__month", "data-month": i });
      var $weekdays = $("<div>", { "class": "calendar__weekdays", "aria-hidden": "true" });
      var $grid = $("<div>", { "class": "calendar__grid", "aria-label": monthName });
      var firstWeekday = (month.getDay() + 6) % 7;
      var daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

      $.each(WEEKDAY_INITIALS, function (_, weekday) {
        $weekdays.append($("<span>", { "class": "calendar__weekday" }).text(weekday));
      });
      for (var empty = 0; empty < firstWeekday; empty++) {
        $grid.append($("<span>", { "class": "calendar__day calendar__day--empty", "aria-hidden": "true" }));
      }
      for (var dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
        var date = new Date(month.getFullYear(), month.getMonth(), dayNumber);
        var dateISO = h().toISODate(date);
        var isToday = date.getTime() === self.today.getTime();
        var $day = $("<button>", {
          type: "button",
          "class": "calendar__day" + (isToday ? " is-today" : ""),
          "data-date": dateISO,
          "aria-label": WEEKDAY_NAMES[date.getDay()] + ", " + dayNumber + " " + MONTH_NAMES[date.getMonth()] + " " + date.getFullYear(),
          "aria-pressed": "false",
          tabindex: -1
        }).text(dayNumber);
        if (date < self.today) $day.prop("disabled", true);
        if (isToday) $day.attr("aria-current", "date");
        $grid.append($day);
      }

      $month.append(
        $weekdays,
        $("<p>", { "class": "calendar__month-name" }).text(monthName),
        $grid
      );
      fragment.appendChild($month[0]);
    }
    $next.before(fragment);
    this.showMonths();
  };

  Widget.prototype.scrollToMonth = function (date) {
    var index = this.monthIndex(date);
    var $dialog = this.$f.find('.search-dd[data-dd="calendar"]');
    var $month = this.$f.find('.calendar__month[data-month="' + index + '"]');
    if (!$dialog.length || !$month.length) return;
    if (index === 0) {
      $dialog[0].scrollTop = 0;
      return;
    }
    window.requestAnimationFrame(function () {
      var header = $dialog.find(".search-dd__sheet-head").outerHeight() || 0;
      var offset = $month[0].getBoundingClientRect().top - $dialog[0].getBoundingClientRect().top + $dialog[0].scrollTop;
      $dialog[0].scrollTop = Math.max(0, offset - header - 16);
    });
  };

  Widget.prototype.setDates = function (checkIn, checkOut) {
    var fmt = h().formatShortDate;
    var iso = h().toISODate;
    this.$f.find("[name=checkIn]").val(iso(checkIn));
    this.$f.find("[name=checkOut]").val(checkOut ? iso(checkOut) : "");
    this.$f.find(".js-sw-in").text(fmt(checkIn));
    this.$f.find(".js-sw-out").text(checkOut ? fmt(checkOut) : "Select");
    this.$f.find(".js-cal-in").text(fmt(checkIn));
    this.$f.find(".js-cal-out").text(checkOut ? fmt(checkOut) : "Select");
    var a = iso(checkIn);
    var b = checkOut ? iso(checkOut) : "";
    var max = iso(this.maxDate);
    this.$f.find(".calendar__day[data-date]").each(function () {
      var d = this.getAttribute("data-date"); /* ISO strings compare correctly */
      $(this)
        .toggleClass("is-start", d === a)
        .toggleClass("is-end", d === b)
        .toggleClass("is-in-range", Boolean(b) && d > a && d < b)
        .attr("aria-pressed", String(d === a || d === b))
        .prop("tabIndex", d === a ? 0 : -1);
      if (d === max) $(this).prop("disabled", Boolean(b) && d !== b);
    });
    this.clearDatePreview();
  };

  /* Before checkout is confirmed, show the complete tentative stay on hover.
     This makes the second date choice understandable on both mouse and
     keyboard without persisting anything until the visitor clicks. */
  Widget.prototype.previewDateRange = function (hoverISO) {
    var checkIn = this.$f.find("[name=checkIn]").val();
    var checkOut = this.$f.find("[name=checkOut]").val();
    var $days = this.$f.find(".calendar__day[data-date]");
    $days.removeClass("is-preview-range is-preview-end");
    if (!checkIn || checkOut || !hoverISO || hoverISO <= checkIn) return;
    $days.each(function () {
      var value = this.getAttribute("data-date");
      $(this)
        .toggleClass("is-preview-range", value > checkIn && value < hoverISO)
        .toggleClass("is-preview-end", value === hoverISO);
    });
  };

  Widget.prototype.clearDatePreview = function () {
    this.$f.find(".calendar__day").removeClass("is-preview-range is-preview-end");
  };

  Widget.prototype.pickDay = function (iso) {
    var date = h().parseISODate(iso);
    var ci = this.$f.find("[name=checkIn]").val();
    var co = this.$f.find("[name=checkOut]").val();
    var self = this;
    if (co && (iso === ci || iso === co)) return;
    /* First click sets check-in; a later second click sets check-out */
    if (!co && iso > ci) {
      this.setDates(h().parseISODate(ci), date);
      if (!mq.matches) setTimeout(function () { self.openPanel("guests"); }, 250);
    } else {
      this.setDates(date, null);
    }
  };

  Widget.prototype.showMonths = function () {
    var c = this.cursor;
    var $months = this.$f.find(".calendar__month");
    $months.each(function (i) { $(this).toggleClass("is-off", i < c || i > c + 1); });
    var canPrev = c > 0;
    var canNext = c + 2 < this.monthCount;
    this.$f.find(".js-cal-prev").prop("disabled", !canPrev)
      .find(".calendar__nav-bg").attr("src", "assets/icons/" + (canPrev ? "cal-btn-bg-next.svg" : "cal-btn-bg-prev.svg")).end()
      .find(".calendar__nav-arrow").attr("src", "assets/icons/" + (canPrev ? "icon-arrow-next.svg" : "icon-arrow-prev-grey.svg"));
    this.$f.find(".js-cal-next").prop("disabled", !canNext);
  };

  Widget.prototype.moveCalendarFocus = function (event, button) {
    var date = h().parseISODate(button.getAttribute("data-date"));
    var next = new Date(date);
    var key = event.key;
    var delta = 0;

    if (key === "ArrowLeft") delta = -1;
    else if (key === "ArrowRight") delta = 1;
    else if (key === "ArrowUp") delta = -7;
    else if (key === "ArrowDown") delta = 7;
    else if (key === "Home" || key === "End") {
      var weekday = (date.getDay() + 6) % 7;
      delta = key === "Home" ? -weekday : 6 - weekday;
    } else if (key === "PageUp" || key === "PageDown") {
      var monthDelta = (key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1);
      var targetMonth = new Date(date.getFullYear(), date.getMonth() + monthDelta, 1);
      next = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), Math.min(date.getDate(), new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate()));
    } else {
      return;
    }

    event.preventDefault();
    if (delta) next.setDate(next.getDate() + delta);
    if (next < this.today) return;

    var $next = this.$f.find('.calendar__day[data-date="' + h().toISODate(next) + '"]');
    if (!$next.length || $next.prop("disabled")) return;

    if (!mq.matches) {
      var index = Number($next.closest(".calendar__month").attr("data-month"));
      if (index < this.cursor) this.cursor = index;
      else if (index > this.cursor + 1) this.cursor = index - 1;
      this.showMonths();
    }
    $next.trigger("focus");
  };

  /* ---------- Rooms & guests ---------- */
  Widget.prototype.updateGuests = function () {
    var $rooms = this.$f.find("[data-room]");
    var adults = 0;
    var children = 0;
    var many = $rooms.length > 1;
    $rooms.each(function (i) {
      var $r = $(this);
      var a = Number($r.find('[data-pax="adults"] .stepper__value').text());
      var c = Number($r.find('[data-pax="children"] .stepper__value').text());
      adults += a;
      children += c;
      $r.find("[data-room-no]").text(i + 1);
      $r.find("[data-room-total]").text(a + c);
      $r.find("[data-room-guest-label]").text(a + c === 1 ? "Guest" : "Guests");
      $r.find(".js-room-remove").prop("hidden", i === 0).attr("aria-label", "Remove room " + (i + 1));
      $r.find(".pax-row__title-note").prop("hidden", !many);
      $r.find(".stepper").each(function () {
        var $s = $(this);
        var v = Number($s.find(".stepper__value").text());
        var min = Number($s.data("min"));
        var full = a + c >= MAX_GUESTS;
        $s.find('[data-step="-1"]').prop("disabled", v <= min)
          .find("img").attr("src", "assets/icons/" + (v <= min ? "icon-minus-disabled.svg" : "icon-minus-red.svg"));
        $s.find('[data-step="1"]').prop("disabled", full);
      });
    });
    var text = adults + " " + (adults === 1 ? "Adult" : "Adults");
    if (children) text += ", " + children + " " + (children === 1 ? "Child" : "Children");
    this.$f.find(".js-sw-guests").text(many ? $rooms.length + " Rooms, " + text : text);
    this.$f.find(".js-sw-rooms-m").text($rooms.length + " Room" + (many ? "s" : ""));
    var total = adults + children;
    this.$f.find(".js-sw-guests-m").text(total + " Guest" + (total > 1 ? "s" : ""));
    this.$f.find(".js-room-add").prop("disabled", $rooms.length >= MAX_ROOMS);
  };

  Widget.prototype.addRoom = function (adults, children) {
    if (this.$f.find("[data-room]").length >= MAX_ROOMS) return;
    var tpl = this.$f.find(".js-room-template")[0];
    var $room = $(tpl.content.cloneNode(true)).find("[data-room]");
    if (adults) $room.find('[data-pax="adults"] .stepper__value').text(adults);
    if (children) $room.find('[data-pax="children"] .stepper__value').text(children);
    this.$f.find(".js-rooms").append($room);
    this.updateGuests();
  };

  Widget.prototype.closeConfirm = function () {
    this.$f.find(".room-confirm").prop("hidden", true);
  };

  Widget.prototype.rooms = function () {
    return this.$f.find("[data-room]").map(function () {
      return {
        adults: Number($(this).find('[data-pax="adults"] .stepper__value').text()),
        children: Number($(this).find('[data-pax="children"] .stepper__value').text())
      };
    }).get();
  };

  /* ---------- Restore the last search (sessionStorage) ---------- */
  Widget.prototype.restore = function () {
    var s = SOTC.getSearch ? SOTC.getSearch() : (SOTC.store && SOTC.store.get("search"));
    if (!s) return;
    if (s.cityLabel) this.$f.find(".js-sw-city").val(s.cityLabel);
    if (s.checkIn) this.setDates(h().parseISODate(s.checkIn), s.checkOut ? h().parseISODate(s.checkOut) : null);
    if (s.rooms && s.rooms.length) {
      var $first = this.$f.find("[data-room]").first();
      $first.find('[data-pax="adults"] .stepper__value').text(s.rooms[0].adults);
      $first.find('[data-pax="children"] .stepper__value').text(s.rooms[0].children);
      for (var i = 1; i < s.rooms.length; i++) this.addRoom(s.rooms[i].adults, s.rooms[i].children);
    }
    this.updateGuests();
    this.showMonths();
  };

  /* ---------- Events ---------- */
  Widget.prototype.bind = function () {
    var self = this;
    var $f = this.$f;

    $f.on("click", ".js-sw-field", function (e) {
      var name = $(this).data("panel");
      if (name === "city") { if (self.open !== "city") self.openPanel("city"); return; }
      e.preventDefault();
      if (self.open === name) self.close(); else self.openPanel(name);
    });
    $f.on("focus", ".js-sw-city", function () { if (self.open !== "city") self.openPanel("city"); });
    $f.on("click", ".js-sw-close", function () { self.close(); });

    /* City input: filter + keyboard */
    $f.on("input", ".js-sw-city", function () {
      $f.find(".search-widget__error").prop("hidden", true);
      $f.find(".search-widget__field--city").removeClass("is-invalid");
      if (self.open !== "city") self.openPanel("city");
      self.filter(false);
    });
    $f.on("keydown", ".js-sw-city", function (e) {
      var n = self.visibleOptions().length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!n) return;
        self.highlight = (self.highlight + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
        self.paintHighlight();
      } else if (e.key === "Enter") {
        e.preventDefault();
        var $opt = self.visibleOptions().eq(Math.max(self.highlight, 0));
        if ($opt.length) self.pickCity($opt.data("value"));
      }
    });
    $f.on("click", ".city-option", function () { self.pickCity($(this).data("value")); });
    $f.on("mouseenter", ".city-option", function () {
      self.highlight = self.visibleOptions().index(this);
      self.paintHighlight();
    });

    /* Calendar */
    $f.on("click", ".calendar__day[data-date]", function () { self.pickDay(this.getAttribute("data-date")); });
    $f.on("mouseenter focusin", ".calendar__day[data-date]", function () {
      self.previewDateRange(this.getAttribute("data-date"));
    });
    $f.on("mouseleave", ".calendar__months", function () { self.clearDatePreview(); });
    $f.on("keydown", ".calendar__day[data-date]", function (e) { self.moveCalendarFocus(e, this); });
    $f.on("click", ".js-cal-prev", function () { if (self.cursor > 0) { self.cursor--; self.showMonths(); } });
    $f.on("click", ".js-cal-next", function () { self.cursor++; self.showMonths(); });

    /* Guests */
    $f.on("click", ".stepper__btn", function () {
      var $v = $(this).siblings(".stepper__value");
      $v.text(Number($v.text()) + Number($(this).data("step")));
      self.updateGuests();
    });
    $f.on("click", ".js-room-add", function () { self.addRoom(); });
    $f.on("click", ".js-room-remove", function () {
      self.closeConfirm();
      $(this).closest("[data-room]").find(".room-confirm").prop("hidden", false);
    });
    $f.on("click", ".js-room-cancel", function () { self.closeConfirm(); });
    $f.on("click", ".js-room-confirm", function () {
      $(this).closest("[data-room]").remove();
      self.updateGuests();
    });

    /* Esc + outside click close the open panel */
    $f.on("keydown", function (e) { if (e.key === "Escape") self.close(); });
    $(document).on("click", function (e) {
      if (self.open && !$.contains($f[0], e.target)) self.close();
    });

    /* Submit: validate, remember the search, go to the loading page */
    $f.on("submit", function (e) {
      e.preventDefault();
      var label = $.trim($f.find(".js-sw-city").val());
      if (!label) {
        self.close();
        $f.find(".search-widget__error").prop("hidden", false);
        var $field = $f.find(".search-widget__field--city").removeClass("is-invalid");
        window.requestAnimationFrame(function () { $field.addClass("is-invalid"); });
        return;
      }
      self.close();
      var search = {
        city: label.split(",")[0].trim(),
        cityLabel: label,
        checkIn: $f.find("[name=checkIn]").val(),
        checkOut: $f.find("[name=checkOut]").val(),
        rooms: self.rooms()
      };
      SOTC.setSearch(search);
      $f.find(".search-widget__submit").addClass("is-loading");
      setTimeout(function () { window.location.href = $f.attr("action"); }, 350);
    });

    if (mq.addEventListener) {
      mq.addEventListener("change", function () { if (self.open) $("body").toggleClass("is-locked", mq.matches); });
    }
  };

  $(function () {
    $(".js-search-widget").each(function () { new Widget(this); });
  });
})(window, window.jQuery);
