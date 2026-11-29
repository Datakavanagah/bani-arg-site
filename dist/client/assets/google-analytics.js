(function () {
  "use strict";

  var containerId = "GTM-MWQS345M";
  var scriptId = "bani-arg-google-tag-manager";

  if (document.getElementById(scriptId)) return;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    "gtm.start": Date.now(),
    event: "gtm.js"
  });

  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());

  var script = document.createElement("script");
  script.id = scriptId;
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(containerId);
  document.head.appendChild(script);
})();
