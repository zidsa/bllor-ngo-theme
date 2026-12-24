/*
 * Public campaign page. The campaign itself is printed by the template; this fills in what
 * comes from its product: the name, image, donation limit, unit price and Apple Pay.
 */
(async () => {
  const get = (id) => document.getElementById(id);
  const { campaignId, productId } = document.querySelector(".ngo-campaign").dataset;

  const response = await fetch("/api/v1/products/" + productId);
  if (!response.ok) return;
  const product = await response.json();

  get("campaign-product").textContent =
    product.name[document.documentElement.lang] || product.name.ar || product.name.en || product.name;
  const image = product.main_image?.image?.large || product.images?.[0]?.image?.large;
  if (image) {
    get("campaign-cover").src = image;
    get("campaign-cover").hidden = false;
  }

  const input = get("product-quantity");
  if (!input) return;

  // The remaining figures are null when the merchant hides them.
  const meta = product.meta || {};
  const limit = Math.min(
    product.purchase_restrictions?.max_quantity_per_cart || Infinity,
    meta.remaining_units || meta.project_remaining_amount || Infinity,
  );
  if (Number.isFinite(limit)) {
    input.setAttribute("max", limit);
    if (Number(input.value) > limit) input.value = limit;
  }
  const price = document.querySelector("#campaign-picker .price-product span");
  if (price) price.textContent = product.formatted_sale_price || product.formatted_price;

  // Apple Pay reads the product when it starts, so it cannot load with the page.
  const container = get("apple_pay_quick_checkout_widget");
  if (!container) return;
  await window.bllorCart.waitForZid();
  window.productObj = { ...product, selected_product: { ...product, campaign_id: campaignId } };
  const kit = await (window.__vitrinKitPromise || import(container.dataset.kitUrl));
  kit.initKit("apple_pay_quick_checkout", container, {
    ...JSON.parse(get("campaign-kit-config").textContent),
    store_settings: window.__vitrinStoreSettings,
  });
})();
