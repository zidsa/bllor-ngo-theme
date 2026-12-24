(() => {
  "use strict";
  const get = (id) => document.getElementById(id);
  const ar = document.documentElement.lang.startsWith("ar");
  const t = (key) => window.campaignTexts[key];
  const form = get("campaign-form");
  const entry = /** @type {HTMLSelectElement} */ (get("entry"));
  const goal = /** @type {HTMLInputElement} */ (get("request-goal"));
  const status = get("request-status");
  const error = get("request-error");
  const send = /** @type {HTMLButtonElement} */ (get("send-request"));
  const edit = /** @type {HTMLButtonElement} */ (get("edit-request"));
  const agree = /** @type {HTMLInputElement} */ (get("agree"));
  const account = "/api/v1/account/campaigns";
  const selected = () => products.find((product) => product.id === entry.value);
  const nameOf = (item) =>
    item.name[ar ? "ar" : "en"] || item.name.ar || item.name.en;
  const units = (item) => (item.unit === "units" ? t("units") : t("sar"));
  const number = (n) => Number(n).toLocaleString("en-US");
  const unavailable = t("unavailable");
  const retry = t("retry");
  let products = [];
  let review = false;
  let sending = false;

  function setStep(next) {
    review = next;
    get("request-fields").hidden = next;
    get("request-review").hidden = edit.hidden = !next;
    agree.checked = false;
    agree.required = next;
    send.disabled = next;
    send.textContent = next ? t("submit") : t("review");
    get("request-title").textContent = next ? t("reviewTitle") : t("title");
    error.textContent = "";
    (next ? agree : entry).focus();
  }

  function showLimit() {
    const item = selected();
    get("goal-unit").textContent = item ? "(" + units(item) + ")" : "";
    get("goal-limit").textContent = item
      ? t("upTo") + " " + number(item.goal_max) + " " + units(item)
      : "";
    error.textContent = "";
  }

  async function load() {
    try {
      const response = await fetch(account + "/products", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      products = data.available
        ? data.products.filter((item) => item.goal_max > 0)
        : [];
      if (!products.length) {
        status.textContent = unavailable;
        return;
      }
      entry.add(new Option(t("select"), ""));
      products.forEach((item) => entry.add(new Option(nameOf(item), item.id)));
      const requested = location.pathname.match(
        /\/campaigns\/new\/([^/]+)/,
      )?.[1];
      if (requested && products.some((item) => item.id === requested))
        entry.value = requested;
      status.textContent =
        requested && !selected() ? t("entryUnavailable") : "";
      showLimit();
      form.hidden = false;
    } catch (e) {
      status.textContent = ["403", "404"].includes(e.message)
        ? unavailable
        : retry;
    }
  }

  entry.addEventListener("change", showLimit);
  edit.addEventListener("click", () => setStep(false));
  agree.addEventListener("change", () => {
    send.disabled = sending || !agree.checked;
  });
  get("read-terms").addEventListener("click", () =>
    /** @type {HTMLDialogElement} */ (get("terms")).showModal(),
  );
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    const product = selected();
    const name = /** @type {HTMLInputElement} */ (
      get("request-name")
    ).value.trim();
    const value = window.bllorCart.toEnglishDigits(goal.value.trim());
    const amount = Number(value);
    if (
      !product ||
      !name ||
      !/^\d+$/.test(value) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > product.goal_max
    ) {
      if (review) setStep(false);
      error.textContent = !name ? t("enterName") : t("enterGoal");
      return;
    }
    const payload = {
      product_id: product.id,
      goal: amount,
      name,
      message: /** @type {HTMLTextAreaElement} */ (
        get("request-message")
      ).value.trim(),
      show_first_name: /** @type {HTMLInputElement} */ (get("show-name"))
        .checked,
    };
    if (!review) {
      get("review-name").textContent = name;
      get("review-entry").textContent = nameOf(product);
      get("review-goal").textContent = number(amount) + " " + units(product);
      get("review-message").textContent = payload.message;
      get("review-privacy").textContent = payload.show_first_name
        ? t("namePublic")
        : t("nameHidden");
      setStep(true);
      return;
    }
    if (!agree.checked) return;
    sending = send.disabled = edit.disabled = agree.disabled = true;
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
          setStep(false);
          error.textContent =
            typeof result.detail === "string"
              ? result.detail
              : t("checkRequest");
          return;
        }
        throw new Error();
      }
      form.hidden = true;
      get("request-title").textContent = t("pendingTitle");
      status.textContent = t("pending");
      get("my-campaigns").hidden = false;
      get("my-campaigns").focus();
    } catch {
      error.textContent = t("unconfirmed");
      get("my-campaigns").hidden = false;
    } finally {
      sending = edit.disabled = agree.disabled = false;
      send.disabled = review && !agree.checked;
    }
  });
  load();
})();
