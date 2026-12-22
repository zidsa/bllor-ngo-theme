(() => {
  "use strict";
  const get = (id) => document.getElementById(id);
  const ar = document.documentElement.lang.startsWith("ar");
  const t = (arabic, english) => (ar ? arabic : english);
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
  const units = (item) =>
    item.unit === "units" ? t("وحدة", "units") : t("ريال", "SAR");
  const number = (n) => Number(n).toLocaleString("en-US");
  const unavailable = t(
    "طلبات الحملات غير متاحة حاليًا.",
    "Campaign requests are unavailable right now.",
  );
  const retry = t(
    "تعذر إكمال الطلب. حاول مرة أخرى.",
    "Unable to complete your request. Please try again.",
  );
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
    send.textContent = next
      ? t("إرسال الطلب", "Submit request")
      : t("مراجعة الطلب", "Review request");
    get("request-title").textContent = next
      ? t("مراجعة طلب الحملة", "Review campaign")
      : t("أنشئ حملة", "Create a campaign");
    error.textContent = "";
    (next ? agree : entry).focus();
  }

  function showLimit() {
    const item = selected();
    get("goal-unit").textContent = item ? "(" + units(item) + ")" : "";
    get("goal-limit").textContent = item
      ? t("حتى ", "Up to ") + number(item.goal_max) + " " + units(item)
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
      entry.add(
        new Option(
          t("اختر فرصة أو منتجًا", "Select an opportunity or product"),
          "",
        ),
      );
      products.forEach((item) => entry.add(new Option(nameOf(item), item.id)));
      const requested = location.pathname.match(
        /\/campaigns\/new\/([^/]+)/,
      )?.[1];
      if (requested && products.some((item) => item.id === requested))
        entry.value = requested;
      status.textContent =
        requested && !selected()
          ? t(
              "هذه الفرصة غير متاحة. اختر من القائمة.",
              "This entry is unavailable. Select another one.",
            )
          : "";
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
      error.textContent = !name
        ? t("أدخل اسم الحملة.", "Enter a campaign name.")
        : t(
            "أدخل هدفًا صحيحًا ضمن الحد الموضح.",
            "Enter a whole number within the displayed limit.",
          );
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
        ? t("يظهر اسمك الأول في الحملة.", "Your first name will be public.")
        : t("بمبادرة من فاعل خير", "Started by an anonymous supporter");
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
              : t(
                  "راجع الفرصة والهدف. قد تكون الإتاحة تغيرت.",
                  "Check the selected entry and goal. Availability may have changed.",
                );
          return;
        }
        throw new Error();
      }
      form.hidden = true;
      get("request-title").textContent = t(
        "طلبك بانتظار المراجعة",
        "Your request is pending review",
      );
      status.textContent = t(
        "تقدر تتابع حالة الطلب من حملاتي.",
        "Track your request in My campaigns.",
      );
      get("my-campaigns").hidden = false;
      get("my-campaigns").focus();
    } catch {
      error.textContent = t(
        "تعذر تأكيد الإرسال. تحقق من حملاتي قبل إعادة المحاولة.",
        "Check My campaigns before retrying. Submission could not be confirmed.",
      );
      get("my-campaigns").hidden = false;
    } finally {
      sending = edit.disabled = agree.disabled = false;
      send.disabled = review && !agree.checked;
    }
  });
  load();
})();
