// iPad縦向き用の手書きメモ欄(Apple Pencil向け)
// 描けるのはペンとマウスだけ。指や手のひらでは描かない(「指でも書く」で切り替え)
(() => {
  const wide = window.matchMedia("(orientation: portrait) and (min-width: 700px)");
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const pad = document.getElementById("memo");
  const canvas = pad.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const openBtn = document.getElementById("memoOpen");
  const btn = name => pad.querySelector(`[data-act="${name}"]`);
  const SIZES = [32, 42, 55]; // 画面の高さに対する割合(%)

  const pref = { open: true, size: 1, finger: false };
  try { Object.assign(pref, JSON.parse(localStorage.getItem("gmapcrt.memo") || "{}")); } catch (e) {}
  const savePref = () => { try { localStorage.setItem("gmapcrt.memo", JSON.stringify(pref)); } catch (e) {} };

  // メモは問題ごとに保持する(ページを閉じると消える)
  const pages = {};
  let key = 0, onQuestion = true, eraser = false, stroke = null, pointer = null;
  const ops = () => pages[key] || (pages[key] = []);

  function segment(s, from) {
    ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
    ctx.strokeStyle = ctx.fillStyle = getComputedStyle(pad).color;
    ctx.lineCap = ctx.lineJoin = "round";
    const p = s.points;
    if (p.length === 1) {
      ctx.beginPath(); ctx.arc(p[0].x, p[0].y, p[0].w / 2, 0, Math.PI * 2); ctx.fill(); return;
    }
    for (let i = Math.max(1, from); i < p.length; i++) {
      ctx.lineWidth = p[i].w;
      ctx.beginPath(); ctx.moveTo(p[i - 1].x, p[i - 1].y); ctx.lineTo(p[i].x, p[i].y); ctx.stroke();
    }
  }

  function redraw() {
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    const list = ops();
    // 最後の「全消し」より後だけを描く
    for (let i = list.map(o => !!o.clear).lastIndexOf(true) + 1; i < list.length; i++) segment(list[i], 1);
  }

  function resize() {
    const r = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
    if (!w || !h) return;
    canvas.width = w; canvas.height = h;
    ctx.setTransform(r, 0, 0, r, 0, 0);
    redraw();
  }

  function layout() {
    const usable = wide.matches && onQuestion;
    const shown = usable && pref.open;
    pad.hidden = !shown;
    openBtn.hidden = !usable || pref.open;
    pad.style.height = SIZES[pref.size] + "vh";
    // 問題文や「次へ」ボタンがメモ欄に隠れないように余白を空ける
    document.body.style.paddingBottom = shown ? pad.offsetHeight + "px" : "";
    btn("eraser").classList.toggle("on", eraser);
    btn("finger").classList.toggle("on", pref.finger);
    if (shown) resize();
  }

  function point(e) {
    const r = canvas.getBoundingClientRect();
    const base = e.pointerType === "pen" ? 1 + (e.pressure || 0.5) * 2.5 : 2.2;
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: eraser ? 28 : base };
  }

  canvas.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" && !pref.finger) return;
    if (stroke && !(e.pointerType === "pen")) return;
    e.preventDefault();
    pointer = e.pointerId;
    try { canvas.setPointerCapture(pointer); } catch (err) {}
    stroke = { erase: eraser, points: [point(e)] };
    ops().push(stroke);
    segment(stroke, 1);
  });
  canvas.addEventListener("pointermove", e => {
    if (!stroke || e.pointerId !== pointer) return;
    e.preventDefault();
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    const from = stroke.points.length;
    (list.length ? list : [e]).forEach(ev => stroke.points.push(point(ev)));
    segment(stroke, from);
  });
  const end = e => { if (e.pointerId === pointer) { stroke = null; pointer = null; } };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  // iPadで書くときに画面がスクロールしたり、文字が選択されたりするのを防ぐ
  ["touchstart", "touchmove"].forEach(t => canvas.addEventListener(t, e => e.preventDefault(), { passive: false }));

  btn("eraser").onclick = () => { eraser = !eraser; layout(); };
  btn("undo").onclick = () => { ops().pop(); redraw(); };
  btn("clear").onclick = () => { const l = ops(); if (l.length && !l[l.length - 1].clear) l.push({ clear: true }); redraw(); };
  btn("size").onclick = () => { pref.size = (pref.size + 1) % SIZES.length; savePref(); layout(); };
  btn("finger").onclick = () => { pref.finger = !pref.finger; savePref(); layout(); };
  btn("close").onclick = () => { pref.open = false; savePref(); layout(); };
  openBtn.onclick = () => { pref.open = true; savePref(); layout(); };

  window.addEventListener("resize", layout);
  if (wide.addEventListener) wide.addEventListener("change", layout);
  if (dark.addEventListener) dark.addEventListener("change", redraw);

  window.memo = {
    show(i) { if (i !== key) { key = i; stroke = null; eraser = false; layout(); } },
    setVisible(v) { onQuestion = v; layout(); }
  };
  layout();
})();
