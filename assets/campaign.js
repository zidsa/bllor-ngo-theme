(() => {
  "use strict";
  const get = (id) => document.getElementById(id);
  const ar = document.documentElement.lang.startsWith("ar");
  const t = (arabic, english) => (ar ? arabic : english);
  const number = (value) => Number(value).toLocaleString("en-US");
  const campaignId = document
    .querySelector("[data-campaign-id]")
    .getAttribute("data-campaign-id");
  const url = "/api/v1/campaigns/" + encodeURIComponent(campaignId);
  const unavailable = t(
    "الحملة غير متاحة حاليًا.",
    "This campaign is unavailable.",
  );
  const retry = t(
    "تعذر تحميل البيانات. حدّث الصفحة وحاول مرة أخرى.",
    "Unable to load. Please refresh and try again.",
  );
  const status = get("campaign-status");
  const controls = get("campaign-controls");
  const button = /** @type {HTMLButtonElement} */ (get("campaign-donate"));
  const error = get("campaign-error");
  let input;
  let campaign;

  async function read(path) {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }

  function showResult(data) {
    const units = data.unit === "units";
    const unit = units ? t("وحدة", "units") : t("ريال", "SAR");
    const amount = number(data.progress) + " " + unit;
    const percent = data.goal
      ? Math.floor((data.progress * 100) / data.goal)
      : 0;
    get("raised").textContent = amount;
    get("target").textContent =
      t("الهدف ", "Goal ") + number(data.goal) + " " + unit;
    get("percent").textContent = number(percent) + "%";
    /** @type {HTMLProgressElement} */ (get("campaign-progress")).max =
      Math.max(1, data.goal);
    /** @type {HTMLProgressElement} */ (get("campaign-progress")).value =
      Math.min(data.progress, data.goal);
    get("donations").textContent =
      t("عدد التبرعات ", "Donations ") + number(data.donations);
    const messages = {
      paused: t("الحملة متوقفة مؤقتًا.", "This campaign is paused."),
      expired: t("انتهت مدة الحملة.", "This campaign has expired."),
      completed: units
        ? t(
            "ساهمت هذه الحملة بـ " + amount + " في إكمال الكمية المطلوبة.",
            "This campaign contributed " +
              amount +
              " to fulfil the required quantity.",
          )
        : t(
            "ساهمت هذه الحملة بـ " + amount + " في إكمال الفرصة.",
            "This campaign contributed " +
              amount +
              " to complete the opportunity.",
          ),
    };
    get("campaign-result").textContent = data.accepts_donations
      ? data.progress >= data.goal
        ? t(
            "حققنا الهدف، وما زال التبرع متاحًا.",
            "Goal reached. Donations are still open.",
          )
        : ""
      : messages[data.status] ||
        t(
          "التبرع لهذه الفرصة غير متاح حاليًا.",
          "Donations are unavailable for this entry.",
        );
    controls.hidden = !data.accepts_donations;
  }

  function limitFor(product) {
    const meta = product.meta || {};
    const units = campaign.unit === "units";
    const rest = units ? meta.remaining_units : meta.project_remaining_amount;
    const max = product.purchase_restrictions?.max_quantity_per_cart;
    if (
      product.id !== campaign.product_id ||
      product.in_stock === false ||
      product.product_class !==
        (units ? "donation_item" : "crowdfunding_project")
    )
      return 0;
    if (!meta.is_open_donation && rest == null && !product.is_infinite)
      return 0;
    return Math.min(
      max > 0 ? max : Infinity,
      meta.is_open_donation || rest == null ? Infinity : rest,
    );
  }

  async function initApplePay(product) {
    const container = get("apple_pay_quick_checkout_widget");
    if (!container) return;
    const zid = await window.bllorCart.waitForZid();
    // Never initialize a legacy checkout kit that cannot send the campaign reference.
    if (!zid.cart.supportsCampaignCheckout) return;
    const kit = await (window.__vitrinKitPromise ||
      import(container.dataset.kitUrl));
    if (!kit || controls.hidden) return;
    window.productObj = {
      ...product,
      selected_product: { ...product, campaign_id: campaignId },
    };
    kit.initKit("apple_pay_quick_checkout", container, {
      ...JSON.parse(get("campaign-kit-config").textContent),
      store_settings: window.__vitrinStoreSettings,
    });
  }

  async function load() {
    try {
      campaign = await read(url);
      get("campaign-name").textContent = campaign.name;
      document.title = campaign.name;
      get("campaign-message").textContent = campaign.message;
      get("initiator").textContent =
        campaign.initiator_first_name || t("فاعل خير", "Anonymous supporter");
      showResult(campaign);
      controls.hidden = true;
      status.hidden = true;
      get("campaign-body").hidden = false;
    } catch (e) {
      status.textContent = e.message === "404" ? unavailable : retry;
      return;
    }
    try {
      const product = await read(
        "/api/v1/products/" + encodeURIComponent(campaign.product_id),
      );
      get("campaign-product").textContent =
        typeof product.name === "string"
          ? product.name
          : product.name[ar ? "ar" : "en"] ||
            product.name.ar ||
            product.name.en;
      const image =
        product.main_image?.image?.large || product.images?.[0]?.image?.large;
      if (image && image.startsWith("https://")) {
        /** @type {HTMLImageElement} */ (get("campaign-cover")).src = image;
        /** @type {HTMLImageElement} */ (get("campaign-cover")).hidden = false;
      }
      if (!campaign.accepts_donations) return;
      const limit = limitFor(product);
      if (!(limit > 0)) {
        get("campaign-result").textContent = unavailable;
        return;
      }
      const picker = get("campaign-picker");
      picker.append(
        /** @type {HTMLTemplateElement} */ (
          get(campaign.unit + "-picker")
        ).content.cloneNode(true),
      );
      input = get("product-quantity");
      if (Number.isFinite(limit)) {
        input.max = limit;
        if (+input.value > limit) input.value = limit;
      } else input.removeAttribute("max");
      const price = picker.querySelector(".price-product span");
      if (price)
        price.textContent =
          product.formatted_sale_price || product.formatted_price;
      controls.hidden = false;
      initApplePay(product).catch(() => {
        /* Keep the standard donation action available. */
      });
    } catch (e) {
      if (campaign.accepts_donations)
        get("campaign-result").textContent =
          e.message === "404" ? unavailable : retry;
    }
  }

  button.addEventListener("click", async () => {
    const quantity = Number(
      window.bllorCart.toEnglishDigits(input.value.trim()),
    );
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      error.textContent = t(
        "أدخل قيمة صحيحة أكبر من صفر.",
        "Enter a positive whole number.",
      );
      input.focus();
      return;
    }
    button.disabled = true;
    error.textContent = "";
    try {
      const [current, product] = await Promise.all([
        read(url),
        read("/api/v1/products/" + encodeURIComponent(campaign.product_id)),
      ]);
      showResult(current);
      if (
        !current.accepts_donations ||
        current.product_id !== campaign.product_id
      )
        return;
      const limit = limitFor(product);
      if (quantity > limit) {
        error.textContent =
          limit > 0
            ? t("الحد المتاح حاليًا ", "Current limit ") + number(limit)
            : unavailable;
        return;
      }
      const zid = await window.bllorCart.waitForZid();
      const added = await zid.cart.buyNow(
        { product_id: product.id, quantity, campaign_id: campaignId },
        { showErrorNotification: true },
      );
      if (!added) throw new Error();
      if (!window.checkout_dialog && !window.checkoutDialogOpenBuyNow) {
        location.assign(document.body.dataset.checkoutUrl || "/checkout");
      }
    } catch (e) {
      if (e.message === "404") {
        get("campaign-body").hidden = true;
        status.hidden = false;
        status.textContent = unavailable;
      } else
        error.textContent = t(
          "تعذر بدء التبرع. تحقق من إتاحة الحملة وحاول مرة أخرى.",
          "Could not start the donation. Check availability and try again.",
        );
    } finally {
      button.disabled = false;
    }
  });

  get("copy-campaign").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      get("copy-result").textContent = t("تم نسخ الرابط", "Link copied");
    } catch {
      get("copy-result").textContent = location.origin + location.pathname;
    }
  });
  load();
})();
