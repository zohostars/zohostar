// Zohostar website chat assistant: a short guided chat. Once the visitor has
// given a name and email, the answers are posted to /chat, which saves them as
// an enquiry and emails the chat to info@zohostar.com.
(() => {
  const root = document.querySelector("[data-chat]");
  if (!root) return;

  const SERVICES = [
    "Zoho Books & finance",
    "Zoho CRM & sales",
    "Zoho Creator / custom app",
    "Zoho Inventory",
    "Website",
    "Something else",
  ];
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const STORE = "zohostar-chat-v1";

  const fab = root.querySelector("[data-chat-toggle]");
  const panel = root.querySelector(".zchat-panel");
  const log = root.querySelector("[data-chat-log]");
  const foot = root.querySelector("[data-chat-foot]");
  const whatsapp = root.dataset.whatsapp || "";

  let state = { step: "service", answers: {}, messages: [], done: false };
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
    if (saved && Array.isArray(saved.messages)) state = saved;
  } catch (_) {}
  const save = () => {
    try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (_) {}
  };

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const scroll = () => { log.scrollTop = log.scrollHeight; };

  function bubble(from, text, record = true) {
    const row = el("div", `zchat-msg zchat-${from}`);
    row.append(el("p", "zchat-bubble", text));
    log.append(row);
    if (record) { state.messages.push({ from, text }); save(); }
    scroll();
  }

  function botSay(text, then) {
    const typing = el("div", "zchat-msg zchat-bot zchat-typing");
    typing.append(el("p", "zchat-bubble", "…"));
    log.append(typing);
    scroll();
    setTimeout(() => {
      typing.remove();
      bubble("bot", text);
      if (then) then();
    }, 450);
  }

  function clearFoot() { foot.replaceChildren(); }

  function chips(options, onPick) {
    clearFoot();
    const wrap = el("div", "zchat-chips");
    options.forEach((label) => {
      const b = el("button", "zchat-chip", label);
      b.type = "button";
      b.addEventListener("click", () => onPick(label));
      wrap.append(b);
    });
    foot.append(wrap);
    scroll();
  }

  function input({ placeholder, type = "text", multiline = false, skip = false, onSend }) {
    clearFoot();
    const form = el("form", "zchat-form");
    form.noValidate = true;
    const field = el(multiline ? "textarea" : "input", "zchat-input");
    if (!multiline) field.type = type;
    if (multiline) field.rows = 2;
    field.placeholder = placeholder;
    field.maxLength = multiline ? 2000 : type === "email" ? 254 : type === "tel" ? 20 : 100;
    field.setAttribute("aria-label", placeholder);
    const err = el("p", "zchat-err");
    err.hidden = true;
    const send = el("button", "zchat-send");
    send.type = "submit";
    send.setAttribute("aria-label", "Send");
    send.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    form.append(field, send);
    foot.append(err, form);
    if (skip) {
      const s = el("button", "zchat-skip", "Skip");
      s.type = "button";
      s.addEventListener("click", () => onSend(""));
      foot.append(s);
    }
    if (multiline) {
      field.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
      });
    }
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const value = field.value.trim();
      const problem = onSend(value, true);
      if (problem) { err.textContent = problem; err.hidden = false; field.focus(); }
    });
    scroll();
    if (!window.matchMedia("(max-width: 520px)").matches) field.focus();
  }

  const steps = {
    service() {
      chips(SERVICES, (pick) => {
        state.answers.service = pick;
        bubble("user", pick);
        go("need");
      });
    },
    need() {
      botSay("Tell us a little about what you need. A line or two is enough.", () =>
        input({
          placeholder: "e.g. We want to move from Tally to Zoho Books",
          multiline: true,
          skip: true,
          onSend(value) {
            state.answers.need = value;
            bubble("user", value || "(skipped)");
            go("name");
          },
        }));
    },
    name() {
      botSay("Got it. What's your name?", () =>
        input({
          placeholder: "Your name",
          onSend(value) {
            if (!value) return "Please type your name.";
            state.answers.name = value;
            bubble("user", value);
            go("email");
          },
        }));
    },
    email() {
      botSay(`Thanks, ${state.answers.name.split(" ")[0]}! Which email should we reply to?`, () =>
        input({
          placeholder: "you@company.com",
          type: "email",
          onSend(value) {
            if (!EMAIL.test(value)) return "Please enter a valid email address.";
            state.answers.email = value;
            bubble("user", value);
            go("phone");
          },
        }));
    },
    phone() {
      botSay("And a phone or WhatsApp number, if you'd like a call back? (optional)", () =>
        input({
          placeholder: "+91 98765 43210",
          type: "tel",
          skip: true,
          onSend(value, typed) {
            if (typed && value && !/^[0-9+()\-\s]{7,20}$/.test(value)) {
              return "Please enter a valid number, or press Skip.";
            }
            state.answers.phone = value;
            bubble("user", value || "(skipped)");
            go("send");
          },
        }));
    },
    async send() {
      clearFoot();
      const typing = el("div", "zchat-msg zchat-bot zchat-typing");
      typing.append(el("p", "zchat-bubble", "Sending…"));
      log.append(typing);
      scroll();
      let ok = false;
      let message = "";
      try {
        const res = await fetch("/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "X-CSRF-Token": root.dataset.csrf || "",
          },
          body: JSON.stringify({ ...state.answers, website: "" }),
        });
        const data = res.headers.get("content-type")?.includes("json") ? await res.json() : {};
        ok = res.ok && data.ok;
        if (res.status === 429) message = "You've sent a few messages already. Please wait a little, or reach us directly.";
        else if (data.errors) message = Object.values(data.errors)[0];
        else if (data.message) message = data.message;
      } catch (_) {}
      typing.remove();
      if (ok) {
        state.done = true;
        botSay(
          `Thank you, ${state.answers.name.split(" ")[0]}! We've got your message and sent a copy to ${state.answers.email}. Our team will get back to you shortly.`,
          () => go("done"),
        );
      } else {
        botSay(message || "Sorry, something went wrong while sending. Please try again.", () =>
          chips(["Try again", "Start over"], (pick) => (pick === "Try again" ? go("send") : restart())));
      }
    },
    done() {
      clearFoot();
      const wrap = el("div", "zchat-chips");
      if (whatsapp) {
        const wa = el("a", "zchat-chip", "Chat on WhatsApp");
        wa.href = `https://wa.me/${whatsapp}`;
        wa.target = "_blank";
        wa.rel = "noopener noreferrer";
        wrap.append(wa);
      }
      const again = el("button", "zchat-chip", "Start a new chat");
      again.type = "button";
      again.addEventListener("click", restart);
      wrap.append(again);
      foot.append(wrap);
      scroll();
    },
  };

  function go(step) {
    state.step = step;
    save();
    steps[step]();
  }

  function restart() {
    state = { step: "service", answers: {}, messages: [], done: false };
    save();
    log.replaceChildren();
    start();
  }

  function start() {
    botSay("Hi! 👋 I'm the Zohostar assistant. What can we help you with?", () => go("service"));
  }

  let started = false;
  function open() {
    panel.hidden = false;
    root.classList.add("is-open");
    fab.setAttribute("aria-expanded", "true");
    if (!started) {
      started = true;
      if (state.messages.length) {
        state.messages.forEach((m) => bubble(m.from, m.text, false));
        steps[state.step === "send" ? "send" : state.step]();
      } else {
        start();
      }
    }
  }
  function close() {
    panel.hidden = true;
    root.classList.remove("is-open");
    fab.setAttribute("aria-expanded", "false");
    fab.focus();
  }

  fab.addEventListener("click", () => (panel.hidden ? open() : close()));
  root.querySelector("[data-chat-close]").addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) close();
  });
})();
