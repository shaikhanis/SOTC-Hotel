/* ==========================================================================
   SOTC Hotels - Payment result reference binding
   ========================================================================== */
(function (window, document) {
  "use strict";

  var status = document.body.classList.contains("page-result--success") ? "success" : "failed";
  /* Result pages stay directly viewable static screens. A matching simulated
     payment may personalise the reference, but never gates page access. */
  var payment = window.SOTC && window.SOTC.store ? window.SOTC.store.get("payment", null) : null;
  var defaultReference = status === "success" ? "HO00158913" : "HP00019087";
  var reference = payment && payment.status === status && payment.reference ? payment.reference : defaultReference;
  document.querySelectorAll(".js-payment-reference").forEach(function (node) {
    node.textContent = reference;
  });
  document.querySelectorAll(".js-copy").forEach(function (button) {
    button.setAttribute("data-copy", reference);
  });

  document.querySelectorAll(".js-policy-open").forEach(function (button) {
    button.addEventListener("click", function () {
      var name = button.getAttribute("data-policy");
      var panel = document.querySelector('.js-policy-panel[data-policy-panel="' + name + '"]');
      if (!panel) return;
      document.querySelectorAll(".js-policy-panel").forEach(function (item) {
        item.hidden = item !== panel;
      });
      var title = document.getElementById("pgPolicyTitle");
      if (title) title.textContent = button.textContent.trim();
      window.bootstrap.Modal.getOrCreateInstance(document.getElementById("pgPolicyModal")).show();
    });
  });
})(window, document);
