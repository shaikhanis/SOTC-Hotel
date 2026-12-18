/* ==========================================================================
   SOTC Hotels - Shared checkout behaviour (TDP / Payment / Success / Failed)
   All markup is static HTML; this file only adds behaviour (jQuery):
   - Checkout context: payment mode (zero / full / hotel), region, member
     (from ?mode= / ?region= / ?user= or the PDP selection in SOTC.store)
   - Fare totals (promo / edge points / price update) written into static text
   - Accordion panels, field validation helpers, card form, coupon + offers
   - Copy reference number, skeleton swap, offers card placement on mobile
   Privacy: card number / CVV / PAN are never stored or sent anywhere.
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = (window.SOTC = window.SOTC || {});
  var H = SOTC.helpers;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var MODE_LABELS = { zero: "Zero Payment", full: "Full Payment", hotel: "Pay At Hotel" };
  /* Amount before promo; Figma shows promo ₹600 + payable ₹12 380 */
  var PRE_PROMO_TOTAL = 12980;
  var BASE_EDGE = 300;
  var COUPONS = { ICICI2675: 600, HDFC3456: 550, GPAY2560: 550, CRED25OFF: 550, PAYTM500: 500, SOTC500: 500 };

  /* ------------------------------------------------------------------------
     Context (mode / region / member) + fare state
     ------------------------------------------------------------------------ */
  function readContext() {
    var q = new URLSearchParams(window.location.search);
    var picked = SOTC.store.get("booking", null) || {};
    var saved = SOTC.store.get("checkout", null) || {};
    var mode = q.get("mode") || saved.mode || picked.paymentMode || "hotel";
    if (!MODE_LABELS[mode]) mode = "hotel";
    var region = q.get("region") || saved.region || picked.region || "dom";
    return {
      mode: mode,
      region: region === "intl" ? "intl" : "dom",
      member: q.get("user") === "member" || !!SOTC.store.get("member", false),
      coupon: saved.coupon !== undefined ? saved.coupon : "ICICI2675",
      edgeExtra: saved.edgeExtra || 0,
      priceDelta: saved.priceDelta || 0
    };
  }

  var ctx = readContext();

  function money(value) {
    return "₹ " + H.formatNumber(value);
  }

  function promoValue() {
    /* Pay at Hotel / Zero Payment keep the PDP promo (no offers card) */
    if (ctx.mode !== "full") return 600;
    return COUPONS[ctx.coupon] || 0;
  }

  function total() {
    return PRE_PROMO_TOTAL - promoValue() - ctx.edgeExtra + ctx.priceDelta;
  }

  function saveContext() {
    /* Only non-personal flags are kept for the next steps */
    SOTC.store.set("checkout", {
      mode: ctx.mode, region: ctx.region, coupon: ctx.coupon,
      edgeExtra: ctx.edgeExtra, priceDelta: ctx.priceDelta
    });
  }

  function renderFare() {
    var promo = promoValue();
    $(".js-fare-promo").text(promo ? "- " + money(promo) : money(0));
    $(".js-fare-edge").text("- " + money(BASE_EDGE + ctx.edgeExtra));
    $(".js-fare-total").text(money(total()));
    $(".js-pay-amount").text(money(total()));
  }

  /* Static blocks per mode / region / member state (toggle hidden only) */
  function applyContext() {
    var full = ctx.mode === "full";
    var $body = $("body");
    $body.toggleClass("is-mode-full", full).toggleClass("is-intl", ctx.region === "intl").toggleClass("is-member", ctx.member);
    $(".js-mode-label").text(MODE_LABELS[ctx.mode]);
    $(".js-total-label").text(full || $body.hasClass("page-payment") ? "Grand Total" : "Payment Due");
    $(".co-fare__total").toggleClass("co-fare__total--grand", full || $body.hasClass("page-payment"));
    $(".js-mode-full").prop("hidden", !full);
    $(".js-mode-pay").prop("hidden", full);
    $(".js-intl-only").prop("hidden", ctx.region !== "intl");
    applyMember();
    renderFare();
  }

  function applyMember() {
    $(".js-guest-only").prop("hidden", ctx.member);
    $(".js-member-only").prop("hidden", !ctx.member);
    $(".js-save-check").prop("disabled", !ctx.member);
    /* Header login button (shared header markup) */
    $(".checkout-header .btn-login, .site-header .btn-login").prop("hidden", ctx.member);
    $(".js-pan-guest").toggleClass("has-pan", ctx.region === "intl");
  }

  function setMember(on) {
    ctx.member = !!on;
    SOTC.store.set("member", ctx.member);
    applyMember();
    $(document).trigger("sotc:member", [ctx.member]);
  }

  /* main.js logs the user in after a 6 digit OTP (900ms): mirror that here */
  $(document).on("submit", "#loginModal .js-login-step-2", function () {
    var code = $(this).find(".js-otp-box").map(function () { return this.value; }).get().join("");
    if (code.length === 6) setTimeout(function () { setMember(true); }, 950);
  });

  /* ------------------------------------------------------------------------
     Validators
     ------------------------------------------------------------------------ */
  var validate = {
    name: function (v) {
      v = $.trim(v);
      if (!v) return "Please enter a name";
      return /^[A-Za-z][A-Za-z .']{0,39}$/.test(v) ? "" : "Use letters only";
    },
    city: function (v) {
      v = $.trim(v);
      if (!v) return "Please enter your city";
      return /^[A-Za-z][A-Za-z .'-]{1,39}$/.test(v) ? "" : "Enter a valid city";
    },
    address: function (v) {
      v = $.trim(v);
      if (!v) return "Please enter your address";
      return v.length >= 8 ? "" : "Address is too short";
    },
    select: function (v) {
      return v ? "" : "Please select an option";
    },
    email: function (v) {
      v = $.trim(v);
      if (!v) return "Please enter your email id";
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Invalid email id";
    },
    mobile: function (v) {
      v = String(v || "").replace(/\D/g, "");
      if (!v) return "Please enter your mobile number";
      return /^[6-9]\d{9}$/.test(v) ? "" : "Enter a valid 10 digit mobile number";
    },
    pin: function (v) {
      v = $.trim(v);
      if (!v) return "Please enter PIN code";
      return /^[1-9]\d{5}$/.test(v) ? "" : "Enter a valid 6 digit PIN code";
    },
    dob: function (v) {
      if (!v) return "Please select date of birth";
      var text = String(v);
      var display = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
      var iso = /^\d{4}-\d{2}-\d{2}$/.test(text);
      var d = display
        ? new Date(Number(display[3]), Number(display[2]) - 1, Number(display[1]))
        : (iso ? H.parseISODate(text) : null);
      if (!d || isNaN(d.getTime())) return "Enter a valid date of birth";
      var matchesInput = display
        ? d.getFullYear() === Number(display[3]) && d.getMonth() === Number(display[2]) - 1 && d.getDate() === Number(display[1])
        : H.toISODate(d) === text;
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      return matchesInput && d < today && d.getFullYear() >= 1925 ? "" : "Enter a valid date of birth";
    },
    pan: function (v) {
      v = $.trim(v).toUpperCase();
      if (!v) return "Please enter PAN number";
      return /^[A-Z]{5}\d{4}[A-Z]$/.test(v) ? "" : "Enter a valid 10 character PAN";
    },
    gstin: function (v) {
      v = $.trim(v).toUpperCase();
      if (!v) return "Please enter GSTIN number";
      return /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v) ? "" : "Invalid GSTIN number";
    },
    upi: function (v) {
      v = $.trim(v);
      if (!v) return "Please enter your UPI ID";
      return /^[\w.-]{2,}@[A-Za-z]{2,}$/.test(v) ? "" : "Enter a valid UPI ID (e.g. name@okbank)";
    },
    luhn: function (digits) {
      var sum = 0;
      var dbl = false;
      for (var i = digits.length - 1; i >= 0; i -= 1) {
        var d = Number(digits.charAt(i));
        if (dbl) {
          d *= 2;
          if (d > 9) d -= 9;
        }
        sum += d;
        dbl = !dbl;
      }
      return sum % 10 === 0;
    },
    cardNumber: function (v) {
      var digits = String(v || "").replace(/\D/g, "");
      if (!digits) return "Please enter your card number";
      if (digits.length < 13 || digits.length > 16) return "Card number must be 13 to 16 digits";
      return validate.luhn(digits) ? "" : "Invalid card number";
    },
    expiry: function (month, year) {
      if (!month || !year) return "Please select expiry month and year";
      return new Date(Number(year), Number(month), 1) > new Date() ? "" : "Card has expired";
    },
    cvv: function (v) {
      if (!v) return "Enter CVV";
      return /^\d{3}$/.test(v) ? "" : "CVV must be 3 digits";
    }
  };

  /* Show / clear a field error (static <p class="field__error" id="<input id>Err">) */
  function setError($input, message) {
    var id = $input.attr("id");
    var $err = $("#" + (($input.attr("aria-describedby") || "").split(" ")[0] || id + "Err"));
    $input.toggleClass("is-invalid", !!message).attr("aria-invalid", message ? "true" : "false");
    if ($err.length) $err.text(message || "").prop("hidden", !message);
  }

  function checkField($input, show) {
    var rule = $input.data("validate") || ($input.hasClass("js-date") ? "dob" : "");
    if (!rule || !validate[rule]) return true;
    var msg = validate[rule]($input.val());
    if (show || $input.data("touched")) setError($input, msg);
    return !msg;
  }

  function focusFirstError($root) {
    var $el = ($root || $(document)).find("[aria-invalid='true']:visible").first();
    if (!$el.length) return;
    $el[0].scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    $el.trigger("focus");
  }

  /* Digits-only inputs (mobile, PIN, CVV) */
  $(document).on("input", ".js-digits", function () {
    var clean = this.value.replace(/\D/g, "");
    if (clean !== this.value) this.value = clean;
  });

  /* Generic blur / input validation for [data-validate] fields */
  $(document).on("blur change", "[data-validate], .js-date", function (e) {
    /* A date field loses focus to its own picker: validate after a choice instead */
    if (e.type !== "change" && $(this).is(".js-date") && $(this).attr("aria-expanded") === "true") return;
    $(this).data("touched", true);
    checkField($(this), true);
  });
  $(document).on("input", "[data-validate], .js-date", function () {
    if ($(this).data("touched")) checkField($(this), true);
  });

  /* ------------------------------------------------------------------------
     Accordion panels (.js-panel > .js-panel-toggle + body)
     ------------------------------------------------------------------------ */
  function setPanel($panel, open) {
    var $btn = $panel.find(".js-panel-toggle").first();
    var $body = $("#" + $btn.attr("aria-controls"));
    $panel.toggleClass("is-open", open);
    $btn.attr("aria-expanded", String(open));
    $body.prop("hidden", !open);
    if (open) {
      $body.removeClass("is-entering");
      window.requestAnimationFrame(function () { $body.addClass("is-entering"); });
    }
    $panel.trigger("sotc:panel", [open]);
  }

  $(document).on("click", ".js-panel-toggle", function () {
    var $panel = $(this).closest(".js-panel");
    setPanel($panel, !$panel.hasClass("is-open"));
  });

  function setStepDone($panel, done) {
    $panel.toggleClass("is-done", done);
    $panel.find(".co-step").first().toggleClass("is-done", done);
    $panel.find(".js-step-status").first().text(done ? "(completed)" : "");
  }

  /* ------------------------------------------------------------------------
     Card form (static markup .js-card-form). Values live only in the inputs.
     ------------------------------------------------------------------------ */
  function cardForm($root) {
    var $num = $root.find(".js-card-number");
    var $month = $root.find(".js-card-month");
    var $year = $root.find(".js-card-year");
    var $cvv = $root.find(".js-card-cvv");
    var $name = $root.find(".js-card-name");
    var touched = {};

    function errors() {
      return {
        number: validate.cardNumber($num.val()),
        expiry: validate.expiry($month.val(), $year.val()),
        cvv: validate.cvv($cvv.val()),
        name: validate.name($name.val()) === "Please enter a name" ? "Please enter the name on the card" : validate.name($name.val())
      };
    }

    function paint(all) {
      var e = errors();
      if (all || touched.number) setError($num, e.number);
      if (all || touched.expiry) {
        $month.add($year).toggleClass("is-invalid", !!e.expiry).attr("aria-invalid", e.expiry ? "true" : "false");
        $("#" + $month.attr("id").replace("Month", "ExpErr")).text(e.expiry).prop("hidden", !e.expiry);
      }
      if (all || touched.cvv) setError($cvv, e.cvv);
      if (all || touched.name) setError($name, e.name);
      var ok = !e.number && !e.expiry && !e.cvv && !e.name;
      /* Summary shows the last 4 digits only */
      $root.find(".js-card-last4").text("•••• " + $num.val().replace(/\D/g, "").slice(-4));
      $root.find(".js-card-masked").prop("hidden", !ok);
      return ok;
    }

    /* "5687233282332324" -> "5687-2332-8233-2324" (Figma format), caret kept */
    $num.on("input", function () {
      var el = this;
      var caret = el.selectionStart;
      var before = el.value.length;
      var formatted = el.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1-");
      el.value = formatted;
      var pos = Math.max(0, caret + (formatted.length - before));
      el.setSelectionRange(pos, pos);
      paint(false);
      $root.trigger("sotc:card");
    });
    $cvv.on("input", function () {
      this.value = this.value.replace(/\D/g, "").slice(0, 3);
      paint(false);
      $root.trigger("sotc:card");
    });
    $name.on("input", function () { paint(false); $root.trigger("sotc:card"); });
    $month.add($year).on("change", function () {
      if ($month.val() && $year.val()) touched.expiry = true;
      paint(false);
      $root.trigger("sotc:card");
    });
    $num.on("blur", function () { touched.number = true; paint(false); });
    $cvv.on("blur", function () { touched.cvv = true; paint(false); });
    $name.on("blur", function () { touched.name = true; paint(false); });
    $year.on("blur", function () { touched.expiry = true; paint(false); });

    return {
      check: function () {
        touched = { number: true, expiry: true, cvv: true, name: true };
        return paint(true);
      },
      isValid: function () {
        var e = errors();
        return !e.number && !e.expiry && !e.cvv && !e.name;
      },
      last4: function () { return $num.val().replace(/\D/g, "").slice(-4); }
    };
  }

  /* ------------------------------------------------------------------------
     Coupon + offers card (Figma 975:71940)
     ------------------------------------------------------------------------ */
  function initOffers() {
    var $card = $(".js-offers");
    if (!$card.length) return;
    var $box = $card.find(".js-coupon-box");
    var $input = $card.find(".js-coupon-input");
    var $err = $card.find(".js-coupon-error");

    function paint() {
      var applied = !!ctx.coupon && !!COUPONS[ctx.coupon];
      $input.val(applied ? ctx.coupon : $input.val()).prop("readonly", applied);
      $box.toggleClass("is-applied", applied).removeClass("is-invalid");
      $card.find(".js-coupon-remove, .js-coupon-applied").prop("hidden", !applied);
      $card.find(".js-coupon-apply").prop("hidden", applied);
      $card.find(".js-offer").each(function () {
        var on = applied && $(this).find("input").val() === ctx.coupon;
        $(this).toggleClass("is-active", on).find("input").prop("checked", on);
      });
      $err.prop("hidden", true);
      renderFare();
    }

    function apply(code) {
      code = $.trim(code || "").toUpperCase();
      if (!code) {
        $err.text("Please enter a coupon code").prop("hidden", false);
        $box.addClass("is-invalid");
        $input.attr("aria-invalid", "true");
        return;
      }
      if (!COUPONS[code]) {
        $err.text("This coupon code is not valid").prop("hidden", false);
        $box.addClass("is-invalid");
        $input.attr("aria-invalid", "true");
        return;
      }
      ctx.coupon = code;
      $input.attr("aria-invalid", "false");
      saveContext();
      paint();
      SOTC.toast("Coupon " + code + " applied. You save " + money(COUPONS[code]) + ".", "success");
    }

    $card.on("click", ".js-coupon-apply", function () { apply($input.val()); });
    $input.on("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        apply($input.val());
      }
    });
    $input.on("input", function () {
      this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      $box.removeClass("is-invalid");
      $err.prop("hidden", true);
    });
    $card.on("click", ".js-coupon-remove", function () {
      ctx.coupon = "";
      saveContext();
      $input.val("");
      paint();
      $input.trigger("focus");
      SOTC.toast("Coupon removed.");
    });
    $card.on("change", ".js-offer input", function () { apply(this.value); });

    paint();
  }

  /* Offers card sits in the aside on desktop, in the main flow below 992px */
  function placeOffers() {
    var $card = $(".js-offers");
    if (!$card.length) return;
    var mobile = window.matchMedia("(max-width: 991.98px)").matches;
    var $slot = mobile ? $(".js-offers-slot-main") : $(".js-offers-slot-aside");
    if ($slot.length && !$.contains($slot[0], $card[0])) $slot.append($card);
  }

  /* ------------------------------------------------------------------------
     Copy reference number (Success / Failed)
     ------------------------------------------------------------------------ */
  $(document).on("click", ".js-copy", function () {
    var $btn = $(this);
    var text = $btn.data("copy");
    var done = function () {
      $btn.addClass("is-copied").find(".js-copy-label").text("Copied");
      SOTC.toast("Reference number copied.", "success");
      setTimeout(function () {
        $btn.removeClass("is-copied").find(".js-copy-label").text("Copy");
      }, 1800);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, done);
    } else {
      var $tmp = $("<textarea readonly></textarea>").val(text).addClass("visually-hidden").appendTo("body");
      $tmp[0].select();
      try { document.execCommand("copy"); } catch (e) { /* ignore */ }
      $tmp.remove();
      done();
    }
  });

  /* ------------------------------------------------------------------------
     Public API + boot
     ------------------------------------------------------------------------ */
  SOTC.checkout = {
    ctx: ctx,
    MODE_LABELS: MODE_LABELS,
    COUPONS: COUPONS,
    money: money,
    total: total,
    renderFare: renderFare,
    saveContext: saveContext,
    setMember: setMember,
    validate: validate,
    setError: setError,
    checkField: checkField,
    focusFirstError: focusFirstError,
    setPanel: setPanel,
    setStepDone: setStepDone,
    cardForm: cardForm
  };

  $(function () {
    applyContext();
    initOffers();
    placeOffers();
    var resizeTimer;
    $(window).on("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(placeOffers, 120);
    });
    SOTC.fakeLoad(900).then(SOTC.revealStaticSkeletons);
  });
})(window, window.jQuery);
