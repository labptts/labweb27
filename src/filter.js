/* The type slider: a pill with a thumb that can be dragged or sent to a stop with a click or the arrow keys. */
import { TYPE_KEYS, t, typeName } from "./i18n.js";

export function makeFilter(root, onPick) {
  const thumb = document.createElement("span"); thumb.className = "thumb"; root.append(thumb);
  const stops = ["", ...TYPE_KEYS].map(key => {
    const label = document.createElement("label"), input = document.createElement("input"), text = document.createElement("span");
    input.type = "radio"; input.name = "type"; input.value = key; input.checked = !key; label.append(input, text); root.append(label);
    input.addEventListener("change", () => { mark(); onPick(key); });
    return { key, label, input, text };
  });
  const put = (x, w) => { thumb.style.width = w + "px"; thumb.style.transform = `translateX(${x}px)`; };
  const mark = (s = stops.find(s => s.input.checked)) => { for (const o of stops) o.label.classList.toggle("on", o === s); put(s.label.offsetLeft, s.label.offsetWidth); };
  const texts = () => { for (const s of stops) s.text.textContent = s.key ? typeName(s.key) : t("all"); mark(); };

  let drag = null;
  const under = x => stops.reduce((a, s) => { const d = o => Math.abs(o.label.offsetLeft + o.label.offsetWidth / 2 - x); return d(s) < d(a) ? s : a; });
  root.addEventListener("pointerdown", e => { drag = { x0: e.clientX, on: false }; });
  root.addEventListener("pointermove", e => {
    if (!drag || !e.buttons) return; if (!drag.on && Math.abs(e.clientX - drag.x0) < 6) return;
    if (!drag.on) { drag.on = true; root.setPointerCapture(e.pointerId); root.classList.add("drag"); }
    const x = e.clientX - root.getBoundingClientRect().left - root.clientLeft, s = drag.stop = under(x), w = s.label.offsetWidth, last = stops[stops.length - 1].label;
    for (const o of stops) o.label.classList.toggle("on", o === s);
    put(Math.min(Math.max(x - w / 2, stops[0].label.offsetLeft), last.offsetLeft + last.offsetWidth - w), w);
  });
  const drop = () => { if (drag && drag.on) { const s = drag.stop; root.classList.remove("drag"); if (!s.input.checked) { s.input.checked = true; onPick(s.key); } mark(); drag.done = true; } };
  root.addEventListener("pointerup", drop); root.addEventListener("pointercancel", drop);
  root.addEventListener("click", e => { if (drag && drag.done) { e.preventDefault(); drag = null; } }, true);      // the click that ends a drag picks nothing
  new ResizeObserver(() => mark()).observe(root);
  return { texts };
}
