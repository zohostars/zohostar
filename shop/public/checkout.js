(() => {
  const { $, $$, post } = window.Shop;
  const error = $("[data-error]");
  const rupees = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

  function openRazorpay(details, orderPage) {
    if (!window.Razorpay) {
      // The order exists and is held; its page has a Pay button.
      location.href = orderPage;
      return;
    }
    const box = new window.Razorpay({
      ...details,
      handler: async (result) => {
        try {
          const { go } = await post("/payment/verify", result);
          location.href = go;
        } catch {
          location.href = orderPage;
        }
      },
      modal: { ondismiss: () => (location.href = orderPage) },
    });
    box.open();
  }

  const form = $("[data-checkout]");
  if (form) {
    const total = () => Number(form.dataset.total) + (form.elements.method.value === "cod" ? Number(form.dataset.codfee) : 0);
    const showTotal = () => {
      const cod = form.elements.method.value === "cod";
      $("[data-total]:not(form)").textContent = rupees(total());
      $("[data-cod-row]").hidden = !cod || !Number(form.dataset.codfee);
    };
    $$("input[name=method]", form).forEach((input) => input.addEventListener("change", showTotal));
    $("[data-saved]", form)?.addEventListener("change", (event) => {
      Object.entries(JSON.parse(event.target.value)).forEach(([key, value]) => { form.elements[key].value = value; });
    });
    form.addEventListener("input", (event) => {
      const mark = $(".err", event.target.closest("[data-field]") || form);
      if (event.target.closest("[data-field]")) mark.textContent = "";
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = $("[data-place]", form);
      if (button.disabled) return;
      button.disabled = true;
      button.textContent = "Placing your order";
      error.textContent = "";
      $$("[data-field] .err", form).forEach((item) => (item.textContent = ""));
      try {
        const data = await post("/checkout/place", { ...Object.fromEntries(new FormData(form)), shownTotal: total() });
        if (data.pay) openRazorpay(data.pay, data.go);
        else location.href = data.go;
      } catch (problem) {
        error.textContent = problem.message;
        const wrong = Object.entries(problem.data?.errors || {});
        wrong.forEach(([key, message]) => { const field = $(`[data-field="${key}"] .err`, form); if (field) field.textContent = message; });
        const first = wrong.length && $$("[data-field]", form).find((field) => $(".err", field).textContent);
        if (first) $("input,select", first).focus();
        if (problem.data?.go) location.href = problem.data.go;
        if (problem.data?.reload) setTimeout(() => location.reload(), 2500);
        button.disabled = false;
        button.textContent = "Place order";
      }
    });
  }

  const pay = $("[data-pay]");
  pay?.addEventListener("click", () => {
    if (!window.Razorpay) error.textContent = "The payment window couldn't load. Check your connection and reload the page.";
    else openRazorpay(JSON.parse(pay.dataset.pay), location.pathname);
  });
})();
