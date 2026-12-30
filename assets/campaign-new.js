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
  const preview = get("preview");
  const summary = preview.querySelector(".request-summary");
  const messageLabel = fields.querySelector('label[for="request-message"]');
  const send = /** @type {HTMLButtonElement} */ (get("send-request"));
  const entry = get("review-entry");
  const privacy = get("review-privacy");
  const raised = document.createElement("div");
  const badge = document.createElement("span");
  const choices = document.createElement("div");
  let firstName = "";
  const tr = (arabic, english) => (ar ? arabic : english);
  // Strings absent from the original cached template must also work before its refresh.
  title.placeholder = tr(
    "مثال: سقيا عن والدي",
    "Example: Water in honor of my father",
  );
  goal.placeholder = tr("اكتب هدفك", "Enter your goal");
  message.placeholder = tr(
    "اكتب كلمة لمن يشاركك الأجر…",
    "Tell others why this campaign matters to you…",
  );
  message.rows = 2;
  get("terms").querySelector("form button").textContent = tr("إغلاق", "Close");
  fields.querySelector(".request-note").textContent = tr(
    "تراجع الجمعية حملتك قبل النشر، ومدتها 30 يومًا. ما تقدر تعدّلها بعد الإرسال.",
    "The charity reviews your campaign before it goes live for 30 days. You can’t edit it after submission.",
  );
  const purposes = ar
    ? ["عن والدي", "عن والدتي", "عن متوفى", "اسم من عندي"]
    : ["My father", "My mother", "In memory", "My own title"];
  const suggestions = ar
    ? ["صدقة عن والدي", "صدقة عن والدتي", "صدقة عن فقيد غالٍ", ""]
    : [
        "In honor of my father",
        "In honor of my mother",
        "In memory of a loved one",
        "",
      ];
  choices.className = "dedications";
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-labelledby", "request-title");
  let customName = false;
  title.addEventListener("input", () => {
    customName = !!title.value.trim();
  });
  purposes.forEach((text, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.setAttribute("aria-pressed", "false");
    button.onclick = () => {
      for (const child of choices.children)
        child.setAttribute("aria-pressed", String(child === button));
      if (!customName) title.value = suggestions[i];
      title.focus();
      updatePreview();
    };
    choices.append(button);
  });
  fields.prepend(choices);
  badge.textContent = tr("بانتظار المراجعة", "Pending review");
  badge.className = "pending-badge";
  badge.hidden = true;
  preview.querySelector(".request-photo").append(badge);
  privacy.setAttribute("aria-live", "polite");
  raised.className = "progress-product";
  raised.innerHTML =
    '<div class="campaign-row"><strong></strong><span></span></div><progress value="0" max="1"></progress><div class="campaign-row"><span></span><strong>0%</strong></div>';
  raised
    .querySelector("progress")
    .setAttribute("aria-label", tr("تقدم الحملة", "Campaign progress"));
  raised
    .querySelector("span")
    .append(tr("الهدف ", "Goal "), get("review-goal"));
  raised.querySelector(".campaign-row:last-child span").textContent = tr(
    "التبرعات 0",
    "Donations 0",
  );
  const donate = document.createElement("button");
  donate.className = "btn btn-primary w-100";
  donate.type = "button";
  donate.disabled = true;
  donate.textContent = tr("تبرع الآن", "Donate now");
  const panel = document.createElement("section");
  panel.className = "campaign-panel";
  panel.append(raised, donate);
  summary.querySelector(".preview-goal").remove();
  summary.append(privacy, messageLabel, message, get("review-message"));
  preview.append(panel);
  const consentError = document.createElement("small");
  consentError.id = "consent-error";
  consentError.className = "text-danger";
  consentError.setAttribute("role", "alert");
  agree.setAttribute("aria-describedby", consentError.id);
  agree.parentElement.after(consentError);
  function clearConsentError() {
    consentError.textContent = "";
    agree.removeAttribute("aria-invalid");
  }
  agree.addEventListener("change", clearConsentError);
  agree.addEventListener("invalid", (event) => {
    event.preventDefault();
    consentError.textContent = tr(
      "وافق على شروط حملات التبرع لإرسال طلبك.",
      "Agree to the campaign terms before sending.",
    );
    agree.setAttribute("aria-invalid", "true");
    agree.focus({ preventScroll: true });
    agree.scrollIntoView({ block: "center" });
  });
  let reviewing = false;
  let group = edit;
  for (const child of Array.from(fields.children)) {
    if (child.contains(showName)) group = review;
    if (child !== error) group.append(child);
  }
  next.type = "submit";
  next.className = "btn btn-primary w-100";
  next.textContent = tr("شف حملتك", "Preview your campaign");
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
  const dock = document.createElement("div");
  dock.className = "send-dock";
  send.before(dock);
  dock.append(send);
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
      ? tr("كذا بتظهر حملتك", "Your campaign preview")
      : tr("لمين هذه الحملة؟", "Who is this campaign for?");
    if (toReview) {
      step.after(heading);
      root.scrollTop = 0;
      panel.prepend(entry);
    } else {
      edit.prepend(heading);
      summary.prepend(entry);
    }
    clearConsentError();
    edit.hidden = next.hidden = toReview;
    back.hidden = review.hidden = !toReview;
    next.disabled = toReview;
    agree.required = toReview;
    agree.checked = false;
    error.textContent = "";
    if (focus) {
      heading.focus({ preventScroll: true });
      if (getComputedStyle(root).position !== "fixed")
        step.scrollIntoView({ block: "start" });
    }
  }

  async function loadName() {
    try {
      const result = await fetch("/api/v1/account/", { cache: "no-store" });
      if (!result.ok) return;
      firstName = (await result.json()).name?.trim().split(/\s+/)[0] || "";
      updateIdentity();
    } catch {
      /* Keep the privacy explanation when the profile cannot be read. */
    }
  }
  function updateIdentity() {
    const name = showName.checked
      ? firstName
      : tr("فاعل خير", "Anonymous supporter");
    privacy.textContent = name
      ? tr("بمبادرة من ", "Started by ") + name
      : t("namePublic");
  }

  async function photo(item) {
    try {
      const res = await fetch(
        "/api/v1/products/" + encodeURIComponent(item.id),
      );
      if (!res.ok) return;
      const data = await res.json();
      item.open = data.meta?.is_open_donation;
      const image = data.images?.[0]?.image;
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
    updateIdentity();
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
    product = item;
    agree.checked = false;
    error.textContent = status.textContent = "";
    entry.textContent = nameOf(item);
    goal.value = String(
      Math.min(item.unit === "units" ? 5 : 500, item.goal_max),
    );
    const cover = get("preview-image");
    cover.hidden = true;
    const limit = number(item.goal_max) + " " + units(item);
    const cap = tr("أعلى هدف ", "Maximum goal ");
    get("goal-limit").textContent = cap + limit;
    image.then((url) => {
      if (product !== item) return;
      displayPhoto(cover, url);
      if (item.open === false)
        get("goal-limit").textContent =
          tr("المتبقي للفرصة ", "Remaining for this opportunity ") + limit;
    });
    get("goal-unit").textContent = "(" + units(item) + ")";
    raised.querySelector("strong").textContent = "0 " + units(item);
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
  message.addEventListener("input", updatePreview);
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
    message.disabled = true;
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
      root.dataset.stage = "sent";
      badge.hidden = false;
      message.hidden = true;
      messageLabel.setAttribute("hidden", "");
      heading.textContent = tr(
        "وصل طلبك للجمعية",
        "The charity received your request",
      );
      status.textContent = tr(
        "تراجع الجمعية حملتك. تابع النتيجة من «حملاتي»، وبعد النشر تقدر تشارك الرابط.",
        "The charity will review your campaign. Check My campaigns for the result and share your link once published.",
      );
      status.after(get("my-campaigns"));
      get("my-campaigns").hidden = false;
      heading.focus();
      root.scrollIntoView({ block: "start" });
    } catch {
      error.textContent = t("unconfirmed");
      get("my-campaigns").hidden = false;
    } finally {
      message.disabled = false;
      sending =
        back.disabled =
        picker.disabled =
        /** @type {HTMLFieldSetElement} */ (get("request-fields")).disabled =
          false;
    }
  });
  loadName();
  load();
})();
