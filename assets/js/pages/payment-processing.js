/* ==========================================================================
   SOTC Hotels - Payment processing (payment-processing.html)
   Walks the progress steps (~3 s) then redirects based on a validated
   payment result. Direct access without a result returns to payment.
   ========================================================================== */
(function (window, document) {
  "use strict";

  var SOTC = window.SOTC;
  var STEP_MS = 1000;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var steps = Array.prototype.slice.call(document.querySelectorAll(".js-step"));
  var fill = document.querySelector(".js-progress-fill");
  var live = document.getElementById("processingStatus");

  var result = SOTC.store.get("payment", null);
  if (!result || (result.status !== "success" && result.status !== "failed")) {
    window.location.replace("payment.html");
    return;
  }
  var target = result.status === "failed" ? "payment-failed.html" : "booking-confirmation.html";

  function setStep(index) {
    steps.forEach(function (li, i) {
      li.classList.toggle("is-done", i < index);
      li.classList.toggle("is-active", i === index);
    });
    if (fill) fill.className = "co-progress__fill js-progress-fill is-step-" + index;
    if (live && steps[index]) live.textContent = steps[index].textContent;
  }

  var current = 0;
  setStep(current);

  var timer = window.setInterval(function () {
    current += 1;
    setStep(current);
    if (current >= steps.length) {
      window.clearInterval(timer);
      if (live) live.textContent = "Done. Redirecting...";
      window.setTimeout(function () { window.location.replace(target); }, reduced ? 100 : 350);
    }
  }, reduced ? 300 : STEP_MS);
})(window, document);
