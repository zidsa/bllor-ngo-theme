(function () {
  // Keep one general action even when a merchant adds several donation sections.
  function placeCampaignAction() {
    var fallback = document.querySelector(".home > .campaign-home");
    if (!fallback) return;
    var target = document.querySelector(".home [data-home-latest]:not(.d-none), .home section .list-home-tabs");
    var section = target && target.closest("section");
    if (!section) return;
    var heading = fallback.querySelector(".campaign-heading");
    var title = section.querySelector(".section-title");
    if (title) {
      title.before(heading);
      heading.querySelector(".single-title").replaceWith(title);
    } else {
      section.querySelector(".container").prepend(heading);
    }
    fallback.remove();
  }

  document.addEventListener("bllor:latest-ready", placeCampaignAction);
  placeCampaignAction();
})();
