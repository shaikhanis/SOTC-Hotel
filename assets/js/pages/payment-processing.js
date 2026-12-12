/* ==========================================================================
   SOTC Hotels - Payment processing (payment-processing.html)
   Walks the progress steps (~3 s) then redirects when a simulated payment
   result is available. Direct access stays on this static progress screen.
   ========================================================================== */
(function (window, document) {
  "use strict";

  var SOTC = window.SOTC;
  var STEP_MS = 1000;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var steps = Array.prototype.slice.call(document.querySelectorAll(".js-step"));
  var fill = document.querySelector(".js-progress-fill");
  var live = document.getElementById("processingStatus");

  var result = SOTC && SOTC.store ? SOTC.store.get("payment", null) : null;
  var hasPaymentResult = result && (result.status === "success" || result.status === "failed");
  var target = hasPaymentResult && result.status === "failed" ? "payment-failed.html" : hasPaymentResult ? "booking-confirmation.html" : null;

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
      if (target) {
        if (live) live.textContent = "Done. Redirecting...";
        window.setTimeout(function () { window.location.replace(target); }, reduced ? 100 : 350);
      } else if (live) {
        live.textContent = "Done.";
      }
    }
  }, reduced ? 300 : STEP_MS);
})(window, document);
