/*
 * bllor-ngo storefront behaviour: navigation, search, donation amount pickers and the
 * donation availability window.
 */
(function ($) {
  var rtl = $("html").attr("dir") === "rtl";
  var t = function (key) {
    return (window.bllorTranslations || {})[key] || "";
  };
  var toEnglishDigits = function (value) {
    return String(value || "").replace(/[٠-٩]/g, function (d) {
      return String(d.charCodeAt(0) - 0x0660);
    });
  };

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
  $(function () {
    placeCampaignAction();
    var nav = $("#main-nav");
    if (nav.length && $.fn.hcOffcanvasNav) {
      nav.removeClass("d-none");
      nav.hcOffcanvasNav({
        customToggle: $(".btn-show-offcanvas"),
        navTitle: nav.data("title"),
        levelTitles: true,
        rtl: rtl,
        position: rtl ? "right" : "left",
        levelTitleAsBack: true,
      });
    }

    $(".show-search-button").on("click", function (e) {
      e.preventDefault();
      $(".block-search-form").addClass("active");
    });

    if (window.bootstrap) {
      document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(function (el) {
        new bootstrap.Tooltip(el);
      });
    }

    initDonationWindows(document);
    initLicences(document);

    $("[data-share-variant] a").each(function () {
      var link = $(this);
      var productUrl = link.closest("[data-share-variant]").attr("data-share-variant");
      var share = new URL(link.attr("href"));
      var text = share.searchParams.get("text");

      link.on("pointerdown click", function () {
        var shared = text.replace(productUrl, function () {
          return sharedProductUrl(productUrl);
        });
        share.search = "?text=" + encodeURIComponent(shared);
        link.attr("href", share.href);
      });
    });
  });

  window.bllorInitDonationWindows = initDonationWindows;
  window.bllorInitLicences = initLicences;

  /*
   * NCNP licence status. The backend hides products whose licence lapsed, but cached
   * pages can outlive the end date, so a status past its end date is removed here.
   * The end date is a Riyadh calendar day ("YYYY-MM-DD"), compared as a string.
   */
  function riyadhToday() {
    try {
      return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  /*
   * Licence tooltip: hover or keyboard focus shows it, a tap/click pins it open, a tap
   * elsewhere or Escape closes it. Delegated, so cards loaded later need no setup.
   */
  function licenceTooltip(button) {
    if (!window.bootstrap) return null;
    return bootstrap.Tooltip.getOrCreateInstance(button, {
      title: button.getAttribute("data-ncnp-title") || "",
      trigger: "manual",
      placement: "bottom",
      container: "body",
      customClass: "ncnp-tooltip",
    });
  }

  // Show once: a tap fires mouseenter, focus and click, and repeated show() calls
  // make Bootstrap rebuild the tooltip and drop it.
  function showLicenceTooltip(button) {
    if (button.hasAttribute("data-open")) return;
    var tip = licenceTooltip(button);
    if (!tip) return;
    button.setAttribute("data-open", "");
    tip.show();
  }

  function hideLicenceTooltip(button) {
    button.removeAttribute("data-open");
    button.removeAttribute("data-pinned");
    var tip = window.bootstrap && bootstrap.Tooltip.getInstance(button);
    if (tip) tip.hide();
  }

  function hideLicenceTooltips(except) {
    $("[data-ncnp-tooltip][data-open]").each(function () {
      if (this !== except) hideLicenceTooltip(this);
    });
  }

  $(document)
    .on("mouseenter focus", "[data-ncnp-tooltip]", function () {
      showLicenceTooltip(this);
    })
    .on("mouseleave blur", "[data-ncnp-tooltip]", function () {
      if (!this.hasAttribute("data-pinned")) hideLicenceTooltip(this);
    })
    .on("click", "[data-ncnp-tooltip]", function (e) {
      e.preventDefault();
      // The first tap pins it open (hover already showed it on desktop); the next closes it.
      if (this.hasAttribute("data-pinned")) {
        hideLicenceTooltip(this);
      } else {
        hideLicenceTooltips(this);
        this.setAttribute("data-pinned", "");
        showLicenceTooltip(this);
      }
    })
    .on("click", function (e) {
      // Both handlers sit on document, so the label's own click must be skipped here.
      if (!$(e.target).closest(".ncnp-tooltip, [data-ncnp-tooltip]").length) hideLicenceTooltips();
    })
    .on("keydown", function (e) {
      if (e.key === "Escape") hideLicenceTooltips();
    });

  function initLicences(root) {
    var today = riyadhToday();
    $(root || document).find("[data-ncnp-licence]").each(function () {
      var end = String($(this).attr("data-end") || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return;
      if (today > end) {
        $(this).remove();
        return;
      }
      var time = this.querySelector("time");
      if (time) {
        time.textContent = new Date(end).toLocaleDateString(rtl ? "ar-EG-u-nu-latn" : "en-GB", {
          day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
        });
      }
    });
  }

  $(document).on("click", "[data-ncnp-copy]", async function () {
    var number = this.closest("[data-ncnp-licence]").querySelector("[data-ncnp-number]");
    var label = this.querySelector("span");
    var original = label.textContent;
    this.disabled = true;
    try {
      await navigator.clipboard.writeText(number.textContent);
      label.textContent = this.dataset.success;
    } catch (error) {
      label.textContent = this.dataset.failure;
    }
    setTimeout(() => {
      label.textContent = original;
      this.disabled = false;
    }, 1600);
  });

  $(document).on("mouseup", function (e) {
    var form = $(".block-search-form");
    if (!form.is(e.target) && form.has(e.target).length === 0) form.removeClass("active");
  });

  // Unit stepper (donation_item).
  $(document).on("click", ".btn-number", function (e) {
    e.preventDefault();
    var input = $(this).closest(".block-qty").find("#" + $(this).attr("data-field"));
    var value = parseInt(toEnglishDigits(input.val()), 10) || 0;
    var min = parseInt(input.attr("min"), 10) || 1;
    var max = parseInt(input.attr("max"), 10) || Infinity;
    if ($(this).attr("data-type") === "minus" && value > min) input.val(value - 1);
    if ($(this).attr("data-type") === "plus" && value < max) input.val(value + 1);
    input.trigger("change");
  });

  // Suggested amount buttons fill the amount input they point at.
  $(document).on("click", ".button-price", function () {
    var target = $(this).attr("data-target");
    var scope = $(this).closest(".donation-amount");
    scope.find(".button-price").removeClass("active");
    $(this).addClass("active");
    scope.find(target).val($(this).attr("data-price")).trigger("input");
  });

  // Amount inputs: Arabic digits become English. An amount above what the project still
  // needs stays as chosen; the donate buttons refuse it (cart.js readQuantity).
  $(document).on("input", ".donation-input", function () {
    var input = $(this);
    // The decimal point stays while typing: without it 10.50 would read 1050.
    var value = toEnglishDigits(input.val()).replace(/٫/g, ".").replace(/[^0-9.]/g, "");
    input.val(value);
    // A typed amount selects the matching suggestion, or none.
    input
      .closest(".donation-amount")
      .find(".button-price")
      .each(function () {
        $(this).toggleClass("active", $(this).attr("data-price") === value);
      });
  });

  // Donations are whole amounts.
  $(document).on("change", ".donation-input", function () {
    $(this).val(parseInt($(this).val(), 10) || "");
  });

  function sharedProductUrl(productUrl) {
    var pageUrl = window.location.origin + window.location.pathname;
    var variantUrl = (window.productShareUrl || String)(pageUrl);
    return variantUrl === pageUrl ? productUrl : variantUrl;
  }

  $(document).on("click", "[data-copy-url]", function () {
    var url = $(this).attr("data-copy-url");
    navigator.clipboard.writeText(
      $(this).closest("[data-share-variant]").length ? sharedProductUrl(url) : url
    );
    if (window.bllorCart) window.bllorCart.toast(t("copied"));
  });

  /*
   * Crowdfunding projects can have an availability window. Pages may be served from a
   * cache, so the window is evaluated in the browser, as the catalog theme did.
   */
  // The API sends "2024-03-27 10:29:00+00:00"; Safari only parses the ISO "T" form.
  function parseDate(value) {
    if (!value) return null;
    var date = new Date(String(value).replace(" ", "T"));
    return isNaN(date.getTime()) ? null : date;
  }

  function daysBetween(later, earlier) {
    return Math.floor((later - earlier) / (1000 * 3600 * 24));
  }

  function initDonationWindows(root) {
    var lang = $("html").attr("lang");
    var now = new Date();
    $(root || document).find("[data-donation-window]").each(function () {
      var label = $(this);
      var start = parseDate(label.attr("data-start"));
      var end = parseDate(label.attr("data-end"));
      var card = label.closest("[data-donation-product-id], [data-donation-page]");
      var text;
      var open = true;

      if (start && now < start) {
        var days = daysBetween(start, now);
        text = lang === "en" ? "Opportunity to donate begins after " + days + " day" : "تبدأ فرصة التبرع بعد " + days + " يوم";
        label.addClass("donation-product-message-tag-no-started");
        open = false;
      } else if (end && now > end) {
        text = lang === "en" ? "Period expired" : "انتهت مدة المشروع";
        label.addClass("donation-product-message-tag-ended");
        open = false;
      } else if (end) {
        text = (lang === "en" ? "Remaining period : " : "المدة المتبقية : ") + daysBetween(end, now) + (lang === "en" ? " day" : " يوم");
        label.addClass("donation-product-message-tag-remaining");
      } else {
        // No end date (and already started): always open.
        text = lang === "en" ? "Permanent chance" : "فرصة دائمة";
        label.addClass("donation-product-message-tag-open-permanent");
      }

      label.text(text).addClass("show");
      if (!open) {
        card.find("[data-donation-form]").remove();
        card.find("[data-donation-closed]").removeClass("d-none");
      }
    });
  }
})(jQuery);
