/* HUD: scroll rail, section ticks, nav scroll-spy, reveals, mission clock.
   Everything here is progressive: with JS off the page is unchanged and
   fully readable. Honours prefers-reduced-motion. */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* styles.css sets html,body{height:100%} next to overflow-x:hidden, which makes
     BODY the scroll container rather than the window. Detect whichever it is so
     this works before and after that is cleaned up. */
  function scroller() {
    return document.body.scrollHeight > document.body.clientHeight &&
           getComputedStyle(document.body).overflowY !== "visible"
      ? document.body
      : document.scrollingElement || document.documentElement;
  }
  function scrollTop() { var s = scroller(); return s === document.body ? s.scrollTop : window.scrollY; }
  function viewH() { return window.innerHeight; }
  function docH() { return scroller().scrollHeight; }
  var sections = [].slice.call(document.querySelectorAll("main > section[id]"));
  var navLinks = [].slice.call(document.querySelectorAll(".nav.site a[href^='#']"));

  /* ---------- left rail: progress, one tick per section ---------- */
  var rail, fill, ticks = [], indexLabel;

  function buildRail() {
    if (!sections.length) return;
    rail = document.createElement("div");
    rail.className = "hud-rail";
    rail.setAttribute("aria-hidden", "true");

    indexLabel = document.createElement("span");
    indexLabel.className = "hud-index";
    rail.appendChild(indexLabel);

    fill = document.createElement("span");
    fill.className = "hud-fill";
    rail.appendChild(fill);

    sections.forEach(function (sec) {
      var t = document.createElement("span");
      t.className = "hud-tick";
      rail.appendChild(t);
      ticks.push({ el: t, sec: sec });
    });
    document.body.appendChild(rail);
    placeTicks();
  }

  function placeTicks() {
    var H = docH();
    ticks.forEach(function (t) {
      var top = t.sec.getBoundingClientRect().top + scrollTop();
      t.el.style.top = (top / H * 100).toFixed(3) + "%";
    });
  }

  /* ---------- right rail: a live clock in Montreal ---------- */
  function buildClock() {
    var c = document.createElement("div");
    c.className = "hud-clock";
    c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c);
    function tick() {
      var t = new Date().toLocaleTimeString("en-CA", {
        timeZone: "America/Montreal", hour12: false,
        hour: "2-digit", minute: "2-digit", second: "2-digit"
      });
      c.textContent = "MTL " + t;
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- scroll state: progress, active section, nav spy ---------- */
  var current = null;

  function onScroll() {
    var span = docH() - viewH();
    var p = span > 0 ? scrollTop() / span : 0;
    if (fill) fill.style.transform = "scaleY(" + p.toFixed(4) + ")";

    var line = scrollTop() + viewH() * 0.32;
    var active = null, i;
    for (i = 0; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top + scrollTop() <= line) active = sections[i];
    }
    if (active === current) return;
    current = active;

    ticks.forEach(function (t) { t.el.classList.toggle("on", t.sec === active); });

    if (indexLabel && active) {
      var n = sections.indexOf(active) + 1;
      indexLabel.textContent = (n < 10 ? "0" : "") + n;
    }
    navLinks.forEach(function (a) {
      a.classList.toggle("active", !!active && a.getAttribute("href") === "#" + active.id);
    });
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; onScroll(); });
  }

  /* ---------- reveal on first sight ---------- */
  function buildReveals() {
    if (reduced || !("IntersectionObserver" in window)) return;
    var groups = [].slice.call(document.querySelectorAll(
      ".grid, .tiles, .stats, .bullets, .certs, .sys, .contact-grid"));
    var items = [];
    groups.forEach(function (g) {
      [].slice.call(g.children).forEach(function (el, i) {
        el.classList.add("reveal");
        el.style.setProperty("--d", Math.min(i, 7) * 45 + "ms");
        items.push(el);
      });
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.04 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- hero eyebrow decodes once on load ---------- */
  function decodeEyebrow() {
    var el = document.querySelector("#home .eyebrow");
    if (!el || reduced) return;
    var target = el.textContent;
    var glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/\\|<>+*#%$";
    var start = null, dur = 900;
    el.style.minWidth = el.getBoundingClientRect().width + "px";
    function frame(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var shown = Math.floor(p * target.length);
      var out = target.slice(0, shown);
      for (var i = shown; i < target.length; i++) {
        out += target[i] === " " ? " " : glyphs[(Math.random() * glyphs.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = target;
    }
    requestAnimationFrame(frame);
  }

  function init() {
    buildRail();
    buildClock();
    buildReveals();
    decodeEyebrow();
    onScroll();
    window.addEventListener("scroll", schedule, { passive: true });
    document.body.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", function () { placeTicks(); schedule(); }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
