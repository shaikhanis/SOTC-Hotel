/* ==========================================================================
   SOTC Hotels - Payment gateway interactions (payment.html)
   Markup is static; sensitive payment fields remain in the page only.
   ========================================================================== */
(function (window, $) {
  "use strict";

  var SOTC = window.SOTC;
  var CO = SOTC.checkout;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $form = $(".js-payment-form");
  var $methods = $form.find(".co-method");
  var $terms = $("#termsCheck");
  var card = CO.cardForm($form.find(".js-card-form"));
  var selectedMethod = "";
  var paypalReady = false;
  var submitting = false;
  var redeemTimer = null;
  var UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

  if (!$form.length) return;

  SOTC.store.set("payment", null);

  function showError($input, $error, message) {
    $input.toggleClass("is-invalid", !!message).attr("aria-invalid", message ? "true" : "false");
    $error.text(message || "").prop("hidden", !message);
  }

  function methodReady() {
    if (selectedMethod === "upi") {
      return !!$form.find("input[name=upiApp]:checked").length || UPI_RE.test($.trim($("#upiId").val()));
    }
    if (selectedMethod === "card") return card.isValid();
    if (selectedMethod === "netbanking") return !!($form.find("input[name=bank]:checked").length || $("#otherBank").val());
    if (selectedMethod === "paypal") return paypalReady;
    return false;
  }

  function updatePayState() {
    var ready = methodReady() && $terms.is(":checked");
    $(".js-pay-action").toggleClass("is-pending", !ready);
    $(".js-method-step").toggleClass("is-done", methodReady());
    $(".js-pay-amount").text(CO.money(CO.total()));
  }

  function selectMethod(key) {
    selectedMethod = key;
    $methods.each(function () {
      var $method = $(this);
      var open = $method.data("method") === key;
      $method.toggleClass("is-open", open).removeClass("has-error");
      $method.find(".js-method-toggle").attr("aria-expanded", String(open));
      $method.find(".co-method__body").prop("hidden", !open);
    });
    $(".js-method-error").prop("hidden", true).text("");
    updatePayState();
  }

  $form.on("click", ".js-method-toggle", function () {
    var key = $(this).closest(".co-method").data("method");
    selectMethod(selectedMethod === key ? "" : key);
  });

  $form.on("change", "input[name=upiApp]", function () {
    $("#upiId").val("").removeClass("is-invalid").attr("aria-invalid", "false");
    $("#upiError").prop("hidden", true).text("");
    updatePayState();
  });

  $form.on("input", "#upiId", function () {
    $form.find("input[name=upiApp]").prop("checked", false);
    if ($(this).data("touched")) showError($(this), $("#upiError"), "");
    updatePayState();
  });

  $form.on("blur", "#upiId", function () {
    $(this).data("touched", true);
    if (this.value && !UPI_RE.test($.trim(this.value))) showError($(this), $("#upiError"), "Enter a valid UPI ID (e.g. name@okbank)");
  });

  $form.on("change", "input[name=bank]", function () {
    $("#otherBank").val("").removeClass("is-invalid").attr("aria-invalid", "false");
    $("#bankError").prop("hidden", true);
    updatePayState();
  });

  $form.on("change", "#otherBank", function () {
    $form.find("input[name=bank]").prop("checked", false);
    $("#bankError").prop("hidden", true);
    updatePayState();
  });

  $form.on("click", ".js-paypal-ready", function () {
    paypalReady = true;
    $(".js-paypal-error").prop("hidden", true);
    $(this).addClass("is-selected").text("PayPal selected");
    updatePayState();
  });

  $form.on("input change", ".js-card-form :input", updatePayState);

  $terms.on("change", function () {
    $("#termsError").prop("hidden", true);
    $("#termsLabel").removeClass("is-invalid");
    $terms.attr("aria-invalid", "false");
    updatePayState();
  });

  $("#redeemMobile").on("input", function () {
    this.value = this.value.replace(/\D/g, "").slice(0, 10);
    $("#redeemError, #redeemResult").prop("hidden", true).text("");
    $(this).removeClass("is-invalid").attr("aria-invalid", "false");
    $(".js-check-points").toggleClass("btn-sotc--soft", !/^[6-9]\d{9}$/.test(this.value))
      .attr("aria-disabled", String(!/^[6-9]\d{9}$/.test(this.value)));
  });

  $(".js-check-points").on("click", function () {
    if (redeemTimer) return;
    var $input = $("#redeemMobile");
    var value = $.trim($input.val());
    if (!/^[6-9]\d{9}$/.test(value)) {
      var message = value ? "Enter a valid 10 digit mobile number" : "Please enter your mobile number";
      showError($input, $("#redeemError"), message);
      $input.trigger("focus");
      return;
    }
    var $button = $(this).addClass("is-loading").prop("disabled", true);
    redeemTimer = window.setTimeout(function () {
      redeemTimer = null;
      $button.removeClass("is-loading").prop("disabled", false);
      $("#redeemResult").text("No redeemable points found for this number.").prop("hidden", false);
    }, 700);
  });

  $(".js-policy-open").on("click", function () {
    var name = $(this).data("policy");
    var $panel = $('.js-policy-panel[data-policy-panel="' + name + '"]');
    if (!$panel.length) return;
    $(".js-policy-panel").prop("hidden", true);
    $panel.prop("hidden", false);
    $("#pgPolicyTitle").text($.trim($(this).text()));
    window.bootstrap.Modal.getOrCreateInstance(document.getElementById("pgPolicyModal")).show();
  });

  function checkSelectedMethod() {
    var $method = $methods.filter('[data-method="' + selectedMethod + '"]');
    if (selectedMethod === "upi") {
      var app = $form.find("input[name=upiApp]:checked").val();
      var id = $.trim($("#upiId").val());
      if (app) return app;
      if (!UPI_RE.test(id)) {
        $("#upiId").data("touched", true);
        showError($("#upiId"), $("#upiError"), id ? "Enter a valid UPI ID (e.g. name@okbank)" : "Select a UPI app or enter your UPI ID");
        CO.focusFirstError($method);
        return "";
      }
      return id.toLowerCase() === "fail@upi" ? "failed" : "success";
    }
    if (selectedMethod === "card") {
      if (!card.check()) {
        CO.focusFirstError($method);
        return "";
      }
      return card.last4() === "0002" ? "failed" : "success";
    }
    if (selectedMethod === "netbanking") {
      if (!$form.find("input[name=bank]:checked").length && !$("#otherBank").val()) {
        showError($("#otherBank"), $("#bankError"), "Please select your bank");
        CO.focusFirstError($method);
        return "";
      }
      return "success";
    }
    if (selectedMethod === "paypal") {
      if (!paypalReady) {
        $(".js-paypal-error").prop("hidden", false);
        $(".js-paypal-ready").trigger("focus");
        return "";
      }
      return "success";
    }
    $(".js-method-error").text("Please select a payment method.").prop("hidden", false);
    $methods.first().find(".js-method-toggle").trigger("focus");
    return "";
  }

  function pay(e) {
    if (e) e.preventDefault();
    if (submitting) return;

    var result = checkSelectedMethod();
    if (!result) return;

    if (!$terms.is(":checked")) {
      $("#termsError").prop("hidden", false);
      $("#termsLabel").addClass("is-invalid");
      $terms.attr("aria-invalid", "true");
      $terms[0].scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      $terms.trigger("focus");
      return;
    }

    submitting = true;
    $(".js-pay-action").addClass("is-loading").attr("aria-busy", "true");
    SOTC.store.set("payment", {
      status: result,
      mode: CO.ctx.mode,
      at: new Date().toISOString(),
      reference: result === "failed" ? "HP00019087" : "HO00158913"
    });
    window.setTimeout(function () {
      window.location.href = "payment-processing.html";
    }, 450);
  }

  $form.on("submit", pay);
  $(".co-bar .js-pay-action").on("click", pay);
  $(document).on("sotc:fare-updated", updatePayState);
  $(updatePayState);
})(window, window.jQuery);
