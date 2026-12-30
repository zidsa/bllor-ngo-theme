(() => {
  "use strict";
  const get = (id) => document.getElementById(id);
  const ar = document.documentElement.lang.startsWith("ar");
  const t = (key) => window.campaignTexts[key];
  const form = get("campaign-form");
  // A cached two-step template can outlive its unversioned script on Bllor.
  // Reuse its translated fields, consent and terms until the template refreshes.
  if (get("entry") && !get("opportunities")) upgradeTwoStepForm();

  function upgradeTwoStepForm() {
    const main = form.closest(".campaign-request");
    const fields = /** @type {HTMLFieldSetElement} */ (get("request-fields"));
    const review = get("request-review");
    const send = get("send-request");
    const terms = /** @type {HTMLDialogElement} */ (get("terms"));
    const label = (id) => form.querySelector('label[for="' + id + '"]');
    window.campaignTexts.placeholder = label("request-name").textContent;
    form.insertAdjacentHTML(
      "beforebegin",
      `
      <fieldset id="opportunities" hidden>
        <legend></legend><div id="entry-list"></div>
      </fieldset>
      <div class="request-layout">
        <article class="request-preview" id="preview" hidden>
          <div class="request-photo">
            <i class="fa-solid fa-hand-holding-heart" aria-hidden="true"></i>
            <img id="preview-image" alt="" hidden>
          </div>
          <div class="request-summary">
            <div class="preview-goal"><span></span></div>
          </div>
        </article>
      </div>`,
    );
    /** @type {HTMLFieldSetElement} */ (get("opportunities")).querySelector(
      "legend",
    ).textContent = t("select");
    const summary = get("preview").querySelector(".request-summary");
    summary.prepend(
      main.querySelector(".campaign-kicker"),
      get("review-name"),
      get("review-entry"),
      get("review-message"),
    );
    summary.querySelector("span").textContent =
      label("request-goal").textContent.trim();
    summary.querySelector(".preview-goal").append(get("review-goal"));
    summary.append(get("review-privacy"));
    label("entry").remove();
    get("entry").remove();
    get("request-goal").insertAdjacentHTML(
      "beforebegin",
      '<div id="goal-options"></div>',
    );
    get("goal-limit").insertAdjacentHTML(
      "afterend",
      '<span id="goal-error" class="text-danger" aria-live="polite"></span>',
    );
    get("request-goal").setAttribute(
      "aria-describedby",
      "goal-limit goal-error",
    );
    const note = review.querySelector("p");
    note.className = "request-note";
    const warning = document.createElement("strong");
    warning.textContent = ar
      ? "بعد الإرسال لن تتمكن من تعديل بيانات الحملة."
      : "You cannot edit your campaign after submitting it.";
    note.append(warning);
    /** @type {HTMLInputElement} */ (get("agree")).required = true;
    const agreement = /** @type {HTMLInputElement} */ (get("agree"))
      .parentElement;
    agreement.className = "request-check";
    send.className = "btn btn-primary w-100";
    send.textContent = ar ? "إرسال للجمعية للمراجعة" : "Send for review";
    const group = document.createElement("fieldset");
    group.id = "request-fields";
    group.append(
      ...fields.children,
      note,
      agreement,
      get("request-error"),
      send,
    );
    form.replaceChildren(group);
    form.classList.remove("campaign-panel");
    get("preview").after(form);
    const body = document.createElement("div");
    body.className = "request-terms";
    const close = terms.querySelector("form");
    terms.removeChild(close);
    body.append(...terms.childNodes);
    terms.append(body, close);
  }

  const title = /** @type {HTMLInputElement} */ (get("request-name"));
  const message = /** @type {HTMLTextAreaElement} */ (get("request-message"));
  const showName = /** @type {HTMLInputElement} */ (get("show-name"));
  const picker = /** @type {HTMLFieldSetElement} */ (get("opportunities"));
  const options = get("goal-options");
  const goal = /** @type {HTMLInputElement} */ (get("request-goal"));
  const status = get("request-status");
  const error = get("request-error");
  const agree = /** @type {HTMLInputElement} */ (get("agree"));
  const account = "/api/v1/account/campaigns";
  let product;
  const nameOf = (item) =>
    item.name[ar ? "ar" : "en"] || item.name.ar || item.name.en;
  const units = (item) => (item.unit === "units" ? t("units") : t("sar"));
  const number = (n) => Number(n).toLocaleString("en-US");
  const unavailable = t("unavailable");
  const retry = t("retry");
  let sending = false;

  // Enhance both cached and current templates after normalizing their fields.
  const root = /** @type {HTMLElement} */ (form.closest(".campaign-request"));
  const heading = get("request-title");
  const fields = /** @type {HTMLFieldSetElement} */ (get("request-fields"));
  const edit = document.createElement("div");
  const review = document.createElement("div");
  const next = document.createElement("button");
  const back = document.createElement("button");
  const step = document.createElement("div");
  const counter = document.createElement("span");
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  const messageLabel = fields.querySelector('label[for="request-message"]');
  summary.textContent = messageLabel.textContent;
  messageLabel.classList.add("visually-hidden");
  messageLabel.before(details);
  details.append(summary, messageLabel, message);
  let reviewing = false;
  let group = edit;
  for (const child of Array.from(fields.children)) {
    if (child.contains(showName)) group = review;
    if (child !== error) group.append(child);
  }
  next.type = "submit";
  next.className = "btn btn-primary w-100";
  next.textContent = ar ? "معاينة الحملة" : "Preview campaign";
  back.type = "button";
  back.className = "btn btn-link";
  back.textContent = ar ? "تعديل" : "Edit";
  back.onclick = () => switchStep(false);
  step.className = "request-steps";
  step.hidden = true;
  step.append(counter, back);
  heading.before(step);
  heading.tabIndex = -1;
  fields.replaceChildren(edit, error, next, review);
  function switchStep(toReview, focus = true) {
    reviewing = toReview;
    root.dataset.stage = toReview ? "review" : "edit";
    step.hidden = false;
    counter.textContent = ar
      ? toReview
        ? "إنشاء حملة · ٢ من ٢"
        : "إنشاء حملة · ١ من ٢"
      : toReview
        ? "Create campaign · 2 of 2"
        : "Create campaign · 1 of 2";
    heading.textContent = toReview
      ? ar
        ? "كذا بتظهر حملتك"
        : "Preview your campaign"
      : ar
        ? "سمّ حملتك وحدّد هدفك"
        : "Name your campaign and set a goal";
    edit.hidden = next.hidden = toReview;
    back.hidden = review.hidden = !toReview;
    next.disabled = toReview;
    agree.required = toReview;
    agree.checked = false;
    error.textContent = "";
    if (focus) {
      heading.focus({ preventScroll: true });
      step.scrollIntoView({ block: "start" });
    }
  }

  async function photo(item) {
    try {
      const res = await fetch(
        "/api/v1/products/" + encodeURIComponent(item.id),
      );
      if (!res.ok) return;
      const image = (await res.json()).images?.[0]?.image;
      return image?.thumbnail || image?.small || image?.full_size;
    } catch {
      // The campaign can still be created without an image.
    }
  }

  function displayPhoto(img, url) {
    img.hidden = !url;
    if (!url) return;
    img.onerror = () => {
      img.hidden = true;
    };
    img.src = url;
  }

  function validGoal() {
    const value = window.bllorCart.toEnglishDigits(goal.value.trim());
    const amount = Number(value);
    return /^\d+$/.test(value) &&
      Number.isSafeInteger(amount) &&
      amount > 0 &&
      amount <= product.goal_max
      ? amount
      : null;
  }

  function updatePreview() {
    const amount = validGoal();
    get("review-name").textContent = title.value.trim() || t("placeholder");
    get("review-message").textContent = message.value.trim();
    get("review-privacy").textContent = showName.checked
      ? t("namePublic")
      : t("nameHidden");
    get("review-goal").textContent = amount
      ? number(amount) + " " + units(product)
      : "—";
    const invalid = !!goal.value && !amount;
    goal.setAttribute("aria-invalid", String(invalid));
    get("goal-error").textContent = invalid ? t("enterGoal") : "";
    for (const button of options.children)
      button.setAttribute(
        "aria-pressed",
        String(Number(button.getAttribute("value")) === amount),
      );
  }

  function choose(item, image) {
    if (product && product.unit !== item.unit) goal.value = "";
    product = item;
    agree.checked = false;
    error.textContent = status.textContent = "";
    get("review-entry").textContent = nameOf(item);
    const cover = get("preview-image");
    cover.hidden = true;
    image.then((url) => {
      if (product === item) displayPhoto(cover, url);
    });
    get("goal-unit").textContent = "(" + units(item) + ")";
    get("goal-limit").textContent =
      t("upTo") + " " + number(item.goal_max) + " " + units(item);
    const presets = item.unit === "units" ? [1, 5, 10] : [100, 500, 1000];
    options.replaceChildren();
    for (const n of new Set(presets.map((n) => Math.min(n, item.goal_max)))) {
      const button = document.createElement("button");
      button.type = "button";
      button.value = String(n);
      button.textContent = number(n);
      button.onclick = () => {
        goal.value = String(n);
        updatePreview();
      };
      options.append(button);
    }
    get("preview").hidden = form.hidden = false;
    switchStep(false, false);
    updatePreview();
  }

  function listProducts(products) {
    picker.hidden = false;
    const list = get("entry-list");
    const loaders = new WeakMap();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          loaders.get(entry.target)();
        }
      },
      { root: list },
    );
    for (const item of products) {
      const card = document.createElement("label");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "opportunity";
      const image = document.createElement("img");
      image.alt = "";
      image.hidden = true;
      const icon = document.createElement("i");
      icon.className = "fa-solid fa-hand-holding-heart";
      icon.setAttribute("aria-hidden", "true");
      const frame = document.createElement("span");
      frame.className = "request-photo";
      frame.append(icon, image);
      card.append(frame, nameOf(item), radio);
      let src;
      const loadPhoto = () => {
        if (!src) {
          src = photo(item);
          src.then((url) => displayPhoto(image, url));
        }
        return src;
      };
      loaders.set(card, loadPhoto);
      radio.onchange = () => choose(item, loadPhoto());
      list.append(card);
      observer.observe(card);
    }
  }

  async function load() {
    try {
      const response = await fetch(account + "/products", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      const products = data.available
        ? data.products.filter((item) => item.goal_max > 0)
        : [];
      if (!products.length) {
        status.textContent = unavailable;
        return;
      }
      const requested = location.pathname.match(
        /\/campaigns\/new\/([^/]+)/,
      )?.[1];
      const match = products.find((item) => item.id === requested);
      if (match) {
        choose(match, photo(match));
      } else {
        status.textContent = requested ? t("entryUnavailable") : "";
        listProducts(products);
      }
    } catch (e) {
      status.textContent = ["403", "404"].includes(e.message)
        ? unavailable
        : retry;
    }
  }

  form.addEventListener("input", updatePreview);
  get("read-terms").addEventListener("click", () => {
    /** @type {HTMLDialogElement} */ (get("terms")).showModal();
    /** @type {HTMLDialogElement} */ (get("terms")).querySelector(
      ".request-terms",
    ).scrollTop = 0;
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending || !product) return;
    const name = title.value.trim();
    const amount = validGoal();
    if (!name || !amount) {
      if (reviewing) switchStep(false);
      error.textContent = !name ? t("enterName") : t("enterGoal");
      (name ? goal : title).focus();
      return;
    }
    if (!reviewing) return switchStep(true);
    if (!agree.checked) return;
    const payload = {
      product_id: product.id,
      goal: amount,
      name,
      message: message.value.trim(),
      show_first_name: showName.checked,
    };
    error.textContent = "";
    sending =
      back.disabled =
      picker.disabled =
      /** @type {HTMLFieldSetElement} */ (get("request-fields")).disabled =
        true;
    try {
      const csrf = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
      const response = await fetch(account, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Zid-Client-Platform": "browser",
          ...(csrf ? { "x-csrftoken": decodeURIComponent(csrf[1]) } : {}),
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.id) {
        if ([400, 403, 404, 409, 422].includes(response.status)) {
          agree.checked = false;
          error.textContent =
            typeof result.detail === "string"
              ? result.detail
              : t("checkRequest");
          return;
        }
        throw new Error();
      }
      step.hidden = picker.hidden = form.hidden = true;
      delete root.dataset.stage;
      get("preview").classList.add("request-sent");
      get("request-title").textContent = t("pendingTitle");
      status.textContent = t("pending");
      get("my-campaigns").hidden = false;
      get("my-campaigns").focus();
    } catch {
      error.textContent = t("unconfirmed");
      get("my-campaigns").hidden = false;
    } finally {
      sending =
        back.disabled =
        picker.disabled =
        /** @type {HTMLFieldSetElement} */ (get("request-fields")).disabled =
          false;
    }
  });
  load();
})();
