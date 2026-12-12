/* ==========================================================================
   SOTC Hotels - Booking review / TDP (booking-review.html)
   Figma 258:1781 -> 867:24880 (step states), 975:38824 / 975:62109 /
   958:26332 (variants), mobile 276:3656 ... 276:5576.
   Behaviour only: room tabs, accordion steps (auto-advance when a step is
   complete), validation, saved details, PAN / GSTIN verify, LRS, card
   guarantee, terms, price update modal, Continue -> payment.html.
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = window.SOTC;

  $(function () {
    var C = SOTC.checkout;
    var ctx = C.ctx;
    var $form = $(".js-review-form");
    if (!$form.length) return;

    var $steps = $form.find(".js-step");
    var card = C.cardForm($("#stepCard .js-card-form"));
    var $barBtn = $(".js-bar-action");

    /* ----------------------------------------------------------------------
       Room tabs (Room 1 / Room 2)
       ---------------------------------------------------------------------- */
    var $tabs = $(".js-room-tab");

    function showRoom($tab, focus) {
      $tabs.each(function () {
        var on = this === $tab[0];
        $(this).toggleClass("is-active", on).attr({ "aria-selected": String(on), tabindex: on ? "0" : "-1" });
        var $panel = $("#" + $(this).attr("aria-controls"));
        $panel.prop("hidden", !on);
        if (on) {
          $panel.removeClass("is-entering");
          window.requestAnimationFrame(function () { $panel.addClass("is-entering"); });
        }
      });
      if (focus) $tab.trigger("focus");
    }

    $tabs.on("click", function () { showRoom($(this), false); });
    $tabs.on("keydown", function (e) {
      var i = $tabs.index(this);
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var next = (i + (e.key === "ArrowRight" ? 1 : -1) + $tabs.length) % $tabs.length;
        showRoom($tabs.eq(next), true);
      }
    });

    /* ----------------------------------------------------------------------
       Date of birth: shared custom calendar, bounded to valid past dates
       ---------------------------------------------------------------------- */
    var $dobModal = $("#dobCalendar");
    var $dobMonth = $("#dobCalendarMonth");
    var $dobYear = $("#dobCalendarYear");
    var $dobDays = $dobModal.find(".js-dob-days");
    var dobModal = window.bootstrap.Modal.getOrCreateInstance($dobModal[0]);
    var activeDOB = null;
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var minimumDOB = new Date(1925, 0, 1);
    var monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var viewDate = new Date(today.getFullYear(), today.getMonth(), 1);

    function parseDOB(value) {
      var text = String(value || "");
      var match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
      if (match) {
        var parsed = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
        return parsed.getFullYear() === Number(match[3]) && parsed.getMonth() === Number(match[2]) - 1 && parsed.getDate() === Number(match[1]) ? parsed : null;
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        var isoDate = SOTC.helpers.parseISODate(text);
        return SOTC.helpers.toISODate(isoDate) === text ? isoDate : null;
      }
      return null;
    }

    function dobISO(date) {
      return SOTC.helpers.toISODate(date);
    }

    function isSelectableDOB(date) {
      return date >= minimumDOB && date < today;
    }

    function formatDOB(date) {
      return String(date.getDate()).padStart(2, "0") + "/" +
        String(date.getMonth() + 1).padStart(2, "0") + "/" + date.getFullYear();
    }

    function changeView(year, month) {
      $dobYear.val(String(year));
      $dobMonth.val(String(month));
      renderDOBCalendar();
    }

    function renderDOBCalendar(preferredFocus) {
      var year = Number($dobYear.val());
      var month = Number($dobMonth.val());
      if (year === today.getFullYear() && month > today.getMonth()) month = today.getMonth();
      if (year === today.getFullYear() && today.getDate() === 1 && month === today.getMonth()) month--;
      if (month < 0) { year--; month = 11; }
      $dobYear.val(String(year));
      $dobMonth.val(String(month));
      $dobMonth.find("option").each(function () {
        var optionMonth = Number(this.value);
        var unavailable = year === today.getFullYear() &&
          (optionMonth > today.getMonth() || (today.getDate() === 1 && optionMonth === today.getMonth()));
        $(this).prop("disabled", unavailable);
      });
      viewDate = new Date(year, month, 1);

      var selected = activeDOB ? parseDOB(activeDOB.val()) : null;
      var daysInMonth = new Date(year, month + 1, 0).getDate();
      var targetFocus = preferredFocus || (selected && selected.getFullYear() === year && selected.getMonth() === month ? selected : null);
      if (!targetFocus || targetFocus.getFullYear() !== year || targetFocus.getMonth() !== month || !isSelectableDOB(targetFocus)) {
        targetFocus = null;
        for (var candidate = 1; candidate <= daysInMonth; candidate++) {
          var candidateDate = new Date(year, month, candidate);
          if (isSelectableDOB(candidateDate)) { targetFocus = candidateDate; break; }
        }
      }

      $dobDays.empty().attr("aria-label", monthNames[month] + " " + year);
      var leadingDays = (new Date(year, month, 1).getDay() + 6) % 7;
      for (var empty = 0; empty < leadingDays; empty++) {
        $dobDays.append($("<span>", { "class": "co-dob-calendar__day--empty", "aria-hidden": "true" }));
      }
      for (var day = 1; day <= daysInMonth; day++) {
        var date = new Date(year, month, day);
        var iso = dobISO(date);
        var isSelected = selected && dobISO(selected) === iso;
        var enabled = isSelectableDOB(date);
        var $day = $("<button>", {
          type: "button",
          "class": "co-dob-calendar__day" + (isSelected ? " is-selected" : ""),
          "data-date": iso,
          "aria-label": weekdays[date.getDay()] + ", " + day + " " + monthNames[month] + " " + year,
          "aria-pressed": String(Boolean(isSelected)),
          tabindex: targetFocus && dobISO(targetFocus) === iso && enabled ? 0 : -1
        }).text(day);
        if (!enabled) $day.prop("disabled", true);
        $dobDays.append($day);
      }

      var earliestMonth = minimumDOB.getFullYear() * 12 + minimumDOB.getMonth();
      var currentMonth = today.getFullYear() * 12 + today.getMonth();
      var shownMonth = year * 12 + month;
      var latestMonth = currentMonth - (today.getDate() === 1 ? 1 : 0);
      $dobModal.find(".js-dob-prev").prop("disabled", shownMonth <= earliestMonth);
      $dobModal.find(".js-dob-next").prop("disabled", shownMonth >= latestMonth);
    }

    monthNames.forEach(function (name, index) {
      $dobMonth.append($("<option>", { value: index }).text(name));
    });
    for (var year = today.getFullYear(); year >= minimumDOB.getFullYear(); year--) {
      $dobYear.append($("<option>", { value: year }).text(year));
    }

    function openDOB(input) {
      activeDOB = $(input);
      $form.find(".js-date").attr("aria-expanded", "false");
      activeDOB.attr("aria-expanded", "true");
      var selected = parseDOB(activeDOB.val());
      if (!selected || !isSelectableDOB(selected)) {
        selected = new Date(today);
        selected.setDate(selected.getDate() - 1);
      }
      $dobYear.val(String(selected.getFullYear()));
      $dobMonth.val(String(selected.getMonth()));
      renderDOBCalendar(selected);
      dobModal.show();
    }

    $form.on("click", ".js-date", function () { openDOB(this); });
    $form.on("keydown", ".js-date", function (event) {
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
        event.preventDefault();
        openDOB(this);
      }
    });

    $dobModal.on("shown.bs.modal", function () {
      $dobDays.find("[tabindex='0']").trigger("focus");
    });
    $dobModal.on("hidden.bs.modal", function () {
      if (!activeDOB) return;
      activeDOB.attr("aria-expanded", "false");
      if (activeDOB.is(":visible")) activeDOB.trigger("focus");
      activeDOB = null;
    });
    $dobModal.on("change", "#dobCalendarMonth", function () {
      changeView(Number($dobYear.val()), Number(this.value));
    });
    $dobModal.on("change", "#dobCalendarYear", function () {
      changeView(Number(this.value), Number($dobMonth.val()));
    });
    $dobModal.on("click", ".js-dob-prev, .js-dob-next", function () {
      var delta = $(this).hasClass("js-dob-prev") ? -1 : 1;
      changeView(viewDate.getFullYear(), viewDate.getMonth() + delta);
    });
    $dobModal.on("click", ".co-dob-calendar__day[data-date]", function () {
      if (!activeDOB) return;
      var selectedDate = parseDOB(this.getAttribute("data-date"));
      if (!selectedDate || !isSelectableDOB(selectedDate)) return;
      activeDOB.val(formatDOB(selectedDate)).trigger("change");
      dobModal.hide();
    });
    $dobModal.on("click", ".js-dob-clear", function () {
      if (!activeDOB) return;
      activeDOB.val("").trigger("change");
      dobModal.hide();
    });
    $dobModal.on("keydown", ".co-dob-calendar__day[data-date]", function (event) {
      var date = parseDOB(this.getAttribute("data-date"));
      var next = new Date(date);
      var delta = 0;
      if (event.key === "ArrowLeft") delta = -1;
      else if (event.key === "ArrowRight") delta = 1;
      else if (event.key === "ArrowUp") delta = -7;
      else if (event.key === "ArrowDown") delta = 7;
      else if (event.key === "Home" || event.key === "End") {
        var mondayOffset = (date.getDay() + 6) % 7;
        delta = event.key === "Home" ? -mondayOffset : 6 - mondayOffset;
      } else if (event.key === "PageUp" || event.key === "PageDown") {
        var monthDelta = (event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1);
        var targetMonth = new Date(date.getFullYear(), date.getMonth() + monthDelta, 1);
        next = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), Math.min(date.getDate(), new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate()));
      } else {
        return;
      }
      event.preventDefault();
      if (delta) next.setDate(next.getDate() + delta);
      if (!isSelectableDOB(next)) return;
      changeView(next.getFullYear(), next.getMonth());
      window.requestAnimationFrame(function () {
        $dobDays.find('[data-date="' + dobISO(next) + '"]').trigger("focus");
      });
    });

    /* ----------------------------------------------------------------------
       Section validity
       ---------------------------------------------------------------------- */
    function fieldsValid($root, show) {
      var ok = true;
      /* Skip fields of blocks switched off for this booking (intl / member / GST) */
      $root.find("[data-validate], .js-date").filter(function () {
        return !$(this).closest(".js-intl-only[hidden], .js-member-only[hidden], .js-gst-fields[hidden]").length;
      }).each(function () {
        if (!C.checkField($(this), show)) ok = false;
      });
      return ok;
    }

    function hasValue($root) {
      return $root.find("input[type=text], input[type=email], input[type=tel], input[type=date], select").filter(function () {
        return $.trim($(this).val() || "") !== "";
      }).length > 0;
    }

    var checks = {
      guests: function (show) {
        var ok = true;
        $(".js-room").each(function () {
          if (!roomValid($(this), show)) ok = false;
        });
        return ok;
      },
      contact: function (show) { return fieldsValid($("#stepContact"), show); },
      address: function (show) {
        var $s = $("#stepAddress");
        return !hasValue($s) || fieldsValid($s, show);
      },
      gst: function (show) {
        if (!$(".js-gst-use").is(":checked")) return true;
        var ok = $(".js-gst-input").data("verified") === true;
        if (!ok && show) C.setError($(".js-gst-input"), "Please verify your GSTIN number");
        return ok;
      },
      lrs: function (show) {
        if ($("#stepLrs").prop("hidden")) return true;
        var ok = $("input[name=lrs]:checked").length > 0;
        if (show) $(".js-lrs-error").prop("hidden", ok);
        return ok;
      },
      card: function (show) {
        if ($("#stepCard").prop("hidden")) return true;
        return show ? card.check() : card.isValid();
      }
    };

    function roomValid($room, show) {
      var ok = fieldsValid($room, show);
      /* International lead guest: PAN must be verified */
      $room.find(".js-pan-guest.has-pan .js-pan").each(function () {
        if ($(this).data("verified") !== true) {
          ok = false;
          if (show) C.setError($(this), $(this).val() ? "Please verify your PAN" : "Please enter PAN number");
        }
      });
      return ok;
    }

    function stepValid($step, show) {
      var fn = checks[$step.data("step")];
      return fn ? fn(show) : true;
    }

    function allValid() {
      var ok = true;
      $steps.each(function () {
        if (!$(this).prop("hidden") && !stepValid($(this), false)) ok = false;
      });
      return ok && $("#termsCheck").is(":checked");
    }

    /* Ticks + mobile CTA state */
    function refresh() {
      $steps.each(function () {
        var $s = $(this);
        if ($s.data("optional")) return;
        C.setStepDone($s, !$s.prop("hidden") && stepValid($s, false));
      });
      var guestsDone = $("#stepGuests").hasClass("is-done");
      $(".js-guests-title").text(guestsDone && !$("#stepGuests").hasClass("is-open") ? "Traveler Details" : "Guest Details");
      $barBtn.toggleClass("is-pending", !allValid());
    }

    function nextStep($step) {
      return $step.nextAll(".js-step").filter(function () { return !$(this).prop("hidden"); }).first();
    }

    /* When focus leaves a completed step: collapse it and open the next one
       (Figma 867:19629 -> 867:22999 sequence) */
    $steps.on("focusout", function (e) {
      var $step = $(this);
      var to = e.relatedTarget;
      if (to && $.contains(this, to)) return;
      setTimeout(function () {
        if ($.contains($step[0], document.activeElement)) return;
        refresh();
        if (!$step.hasClass("is-open")) return;
        if (to && $(to).closest(".modal, .js-panel-toggle").length) return;
        var optional = $step.data("optional");
        if (!stepValid($step, false) || (optional && !hasValue($step) && !$step.find(".js-gst-use").is(":checked"))) return;
        var $next = nextStep($step);
        C.setPanel($step, false);
        refresh();
        if ($next.length && !$next.hasClass("is-done")) C.setPanel($next, true);
      }, 0);
    });

    /* Room 1 complete -> show Room 2 (Figma 867:18869) */
    $(".js-room").on("focusout", function (e) {
      var $room = $(this);
      if (e.relatedTarget && $.contains(this, e.relatedTarget)) return;
      var $last = $room.find("input.input-sotc:visible").last();
      if (e.target !== $last[0] || !roomValid($room, false)) return;
      var $other = $(".js-room").not($room).filter(function () { return !roomValid($(this), false); }).first();
      if ($other.length) {
        showRoom($("[aria-controls='" + $other.attr("id") + "']"), false);
        setTimeout(function () { $other.find("input.input-sotc").first().trigger("focus"); }, 30);
      }
    });

    $form.on("input change", refresh);
    $(document).on("sotc:member", refresh);

    /* ----------------------------------------------------------------------
       Logged-in extras: saved travellers (Figma 867:19587) + PAN verify
       ---------------------------------------------------------------------- */
    $form.on("change", ".js-saved", function () {
      var parts = String(this.value || "").split(" ");
      if (!this.value) return;
      var $guest = $(this).closest(".js-guest");
      var key = $guest.find(".co-tag").attr("id").replace("Tag", "");
      $("#" + key + "First").val(parts[0]).data("touched", true);
      $("#" + key + "Last").val(parts.slice(1).join(" ")).data("touched", true);
      fieldsValid($guest, true);
      refresh();
    });

    $form.on("input", ".js-pan", function () {
      this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      $(this).data("verified", false);
      $(this).closest(".co-pan").find(".js-pan-ok").prop("hidden", true);
      C.setError($(this), "");
    });

    $form.on("click", ".js-pan-verify", function () {
      var $btn = $(this);
      var $input = $btn.closest(".co-pan").find(".js-pan");
      if ($input.data("verified") === true) return;
      var msg = C.validate.pan($input.val());
      C.setError($input, msg);
      if (msg) {
        $input.trigger("focus");
        return;
      }
      $btn.addClass("is-loading");
      setTimeout(function () {
        var v = $input.val();
        /* Show the PAN masked once verified (privacy) */
        $input.val(v.slice(0, 2) + "******" + v.slice(-2)).prop("readonly", true).data("verified", true);
        $btn.removeClass("is-loading").text("Verified").addClass("is-done");
        $input.closest(".co-pan").find(".js-pan-ok").prop("hidden", false);
        refresh();
      }, 900);
    });

    /* ----------------------------------------------------------------------
       GSTIN (Figma 867:22547)
       ---------------------------------------------------------------------- */
    var $gstInput = $(".js-gst-input");
    var $gstBtn = $(".js-gst-verify");

    $(".js-gst-use").on("change", function () {
      $(".js-gst-fields").prop("hidden", !this.checked);
      if (this.checked) $gstInput.trigger("focus");
      refresh();
    });

    $gstInput.on("input", function () {
      this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      $gstInput.data("verified", false);
      $(".js-gst-ok").prop("hidden", true);
      var ready = this.value.length === 15;
      $gstBtn.toggleClass("btn-sotc--soft", !ready).attr("aria-disabled", String(!ready));
      C.setError($gstInput, "");
    });

    $gstBtn.on("click", function () {
      if ($gstInput.data("verified") === true) return;
      var msg = C.validate.gstin($gstInput.val());
      C.setError($gstInput, msg);
      if (msg) {
        $gstInput.trigger("focus");
        return;
      }
      $gstBtn.addClass("is-loading");
      setTimeout(function () {
        $gstBtn.removeClass("is-loading").addClass("btn-sotc--soft").attr("aria-disabled", "true");
        $gstInput.data("verified", true);
        $(".js-gst-ok").prop("hidden", false);
        refresh();
      }, 900);
    });

    /* LRS + card ticks */
    $form.on("change", "input[name=lrs]", function () {
      $(".js-lrs-error").prop("hidden", true);
      refresh();
    });
    $("#stepCard").on("sotc:card", refresh);

    /* ----------------------------------------------------------------------
       Terms + Continue
       ---------------------------------------------------------------------- */
    $("#termsCheck").on("change", function () {
      $(".js-terms").removeClass("is-invalid");
      $("#termsErr").prop("hidden", true);
      $(this).attr("aria-invalid", "false");
      refresh();
    });

    function submit() {
      var firstBad = null;
      $steps.each(function () {
        var $s = $(this);
        if ($s.prop("hidden")) return;
        if (!stepValid($s, true) && !firstBad) firstBad = $s;
      });
      if (firstBad) {
        if (!firstBad.hasClass("is-open")) C.setPanel(firstBad, true);
        if (firstBad.is("#stepGuests")) {
          var $badRoom = $(".js-room").filter(function () { return !roomValid($(this), false); }).first();
          showRoom($("[aria-controls='" + $badRoom.attr("id") + "']"), false);
          roomValid($badRoom, true);
        }
        refresh();
        SOTC.toast("Please complete the highlighted details.", "error");
        setTimeout(function () { C.focusFirstError(firstBad); }, 60);
        return;
      }
      if (!$("#termsCheck").is(":checked")) {
        var $label = $(".js-terms").removeClass("is-invalid");
        window.requestAnimationFrame(function () { $label.addClass("is-invalid"); });
        $("#termsErr").prop("hidden", false);
        $("#termsCheck").attr("aria-invalid", "true").trigger("focus");
        $label[0].scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      $(".js-submit").add($barBtn).addClass("is-loading").attr("aria-busy", "true");
      C.saveContext();
      setTimeout(function () { window.location.href = "payment.html"; }, 900);
    }

    $form.on("submit", function (e) {
      e.preventDefault();
      submit();
    });
    $barBtn.on("click", submit);

    /* ----------------------------------------------------------------------
       Price update (Figma 987:56050): ?price=updated
       ---------------------------------------------------------------------- */
    if (new URLSearchParams(window.location.search).get("price") === "updated" && window.bootstrap) {
      var priceModal = window.bootstrap.Modal.getOrCreateInstance(document.getElementById("priceModal"));
      SOTC.fakeLoad(1000).then(function () { priceModal.show(); });
      $(".js-price-accept").on("click", function () {
        ctx.priceDelta = 260;
        C.renderFare();
        C.saveContext();
        SOTC.toast("Updated price " + C.money(C.total()) + " applied.", "success");
      });
    }

    refresh();
  });
})(window, window.jQuery);
