// /site.js — progressive enhancement for the Black Box pages. Every page is
// complete without it (standing rule 7); this adds the conveniences the
// prototypes have (docs/blackbox/README.md §Interactions):
//
//   /            focuses search on every page (or opens /search)
//   progress     the 2px cobalt bar under the header on long pages
//   toc          the rail's "In this …" list follows the reader
//   cite         "Copy" puts the APA line on the clipboard, then says Copied
//   passages     #q=<passage> (or ?q=) is found in the rendered text,
//                whitespace- and quote-insensitively, marked and scrolled to —
//                in every browser, not only those with text fragments
//   hero         the front page's arrows change the line in place; a swipe too
//   useful       "Mark useful" on library rows, kept in this browser only
//
// No backtick and no dollar-brace anywhere below: this is a template literal.

export const SITE_JS = `(function () {
  "use strict";
  var d = document;

  // ---- light or dark ------------------------------------------------------
  // The page follows the device; the button overrides it, and the choice is
  // kept in this browser (the head applies it before the first paint).
  var tt = d.querySelector("[data-theme-toggle]");
  if (tt) {
    var root = d.documentElement;
    var mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
    var isDark = function () {
      var t = root.dataset.theme;
      return t ? t === "dark" : !!(mq && mq.matches);
    };
    var label = function () {
      var dk = isDark();
      tt.setAttribute("aria-pressed", dk ? "true" : "false");
      tt.title = dk ? "Switch to light" : "Switch to dark";
    };
    tt.hidden = false;
    label();
    tt.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
      label();
    });
    if (mq && mq.addEventListener) mq.addEventListener("change", label);
  }

  // ---- the front page's hero ----------------------------------------------
  // Its arrows are links (/?hero=2), so they work without this. Here the next
  // one is fetched and put in the same place, with no reload and nothing
  // moving by itself. A swipe does the same.
  var hero = d.querySelector(".hero");
  if (hero && window.fetch && window.DOMParser) {
    var got = {}, busy = false;
    var bring = function (href) {
      if (!got[href]) {
        got[href] = fetch(href)
          .then(function (r) { if (!r.ok) throw 0; return r.text(); })
          .then(function (t) {
            var h = new DOMParser().parseFromString(t, "text/html").querySelector(".hero");
            if (!h) throw 0;
            var small = window.matchMedia && matchMedia("(max-width: 700px)").matches;
            var im = new Image();
            im.src = small ? h.querySelector("source").getAttribute("srcset") : h.querySelector("img").getAttribute("src");
            var ready = im.decode ? im.decode().catch(function () {}) : Promise.resolve();
            return ready.then(function () { return h; });
          });
        got[href].catch(function () { delete got[href]; });
      }
      return got[href];
    };
    var arrows = function () { return hero.querySelectorAll(".hero-n a"); };
    var turn = function (i) {
      if (busy) return;
      busy = true;
      var href = arrows()[i].getAttribute("href");
      bring(href).then(function (h) {
        hero.classList.add("going");
        setTimeout(function () {
          ["picture", ".hero-h", ".hero-c"].forEach(function (s) {
            var n = d.importNode(h.querySelector(s), true);
            hero.querySelector(s).replaceWith(n);
          });
          var to = h.querySelectorAll(".hero-n a");
          arrows().forEach(function (a, k) { a.setAttribute("href", to[k].getAttribute("href")); });
          hero.querySelector(".hero-h").setAttribute("aria-live", "polite");
          requestAnimationFrame(function () { hero.classList.remove("going"); busy = false; });
          bring(arrows()[i].getAttribute("href")).catch(function () {});
        }, 230);
      }).catch(function () { location.href = href; });
    };
    arrows().forEach(function (a, i) {
      a.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        turn(i);
      });
      a.addEventListener("pointerenter", function () { bring(a.getAttribute("href")).catch(function () {}); });
    });
    var sx = 0, sy = 0;
    hero.addEventListener("touchstart", function (e) {
      sx = e.changedTouches[0].clientX; sy = e.changedTouches[0].clientY;
    }, { passive: true });
    hero.addEventListener("touchend", function (e) {
      var x = e.changedTouches[0].clientX - sx, y = e.changedTouches[0].clientY - sy;
      if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) turn(x < 0 ? 1 : 0);
    }, { passive: true });
  }

  // ---- / focuses search ---------------------------------------------------
  d.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    e.preventDefault();
    var box = d.querySelector("[data-search-input]");
    if (box) { box.focus(); box.select && box.select(); }
    else location.href = "/search";
  });

  // ---- reading progress ---------------------------------------------------
  var bar = d.getElementById("read-progress");
  if (bar) {
    var tick = false;
    var paint = function () {
      tick = false;
      var h = d.documentElement.scrollHeight - innerHeight;
      bar.style.width = (h > 0 ? Math.min(100, Math.max(0, (scrollY / h) * 100)) : 0) + "%";
    };
    addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(paint); } }, { passive: true });
    paint();
  }

  // ---- the rail TOC follows the reader --------------------------------------
  d.querySelectorAll("[data-toc]").forEach(function (list) {
    var links = Array.prototype.slice.call(list.querySelectorAll('a[href^="#"]'));
    var targets = links.map(function (a) { return d.getElementById(decodeURIComponent(a.getAttribute("href").slice(1))); });
    var set = function () {
      var cur = -1;
      for (var i = 0; i < targets.length; i++) {
        if (targets[i] && targets[i].getBoundingClientRect().top < 120) cur = i;
      }
      if (cur < 0 && targets[0]) cur = 0;
      links.forEach(function (a, i) { a.parentNode.classList.toggle("on", i === cur); });
    };
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(set, { rootMargin: "-100px 0px -60% 0px" });
      targets.forEach(function (t) { if (t) io.observe(t); });
    }
    addEventListener("scroll", function () { requestAnimationFrame(set); }, { passive: true });
    set();
  });

  // ---- a wide table takes the side column's width --------------------------
  // On a wide screen a table of five or more columns runs under the side
  // column (styles: .tbl.wide). Without this it simply covers the contents
  // list as it passes; with it the list steps aside while they overlap.
  (function () {
    var wide = d.querySelectorAll(".rr .tbl.wide");
    var side = d.querySelector(".rr .rail-sticky");
    if (!wide.length || !side) return;
    var busy = false;
    var check = function () {
      busy = false;
      var s = side.getBoundingClientRect();
      var hit = false;
      for (var i = 0; i < wide.length; i++) {
        var t = wide[i].getBoundingClientRect();
        if (t.right > s.left + 8 && t.bottom > s.top - 16 && t.top < s.bottom + 16) { hit = true; break; }
      }
      side.classList.toggle("aside", hit);
    };
    var ask = function () { if (!busy) { busy = true; requestAnimationFrame(check); } };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    check();
  })();

  // ---- cite this ------------------------------------------------------------
  d.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy-cite]");
    if (!b) return;
    // Built pages mark their cite line; the ported papers keep the
    // prototype's markup, where the line is the button's sibling span.
    var row = b.closest(".cite-row") || b.parentElement;
    var text = row && (row.querySelector("[data-cite-text]") || row.querySelector("span"));
    if (!text || !navigator.clipboard) return;
    navigator.clipboard.writeText(text.textContent.trim()).then(function () {
      var label = b.querySelector("span");
      if (!label) return;
      label.textContent = "Copied";
      setTimeout(function () { label.textContent = "Copy"; }, 1800);
    });
  });

  // ---- copy a research prompt ("This thread is still open") -------------------
  d.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy-prompt]");
    if (!b || !navigator.clipboard) return;
    var text = b.parentElement && b.parentElement.querySelector("[data-prompt-text]");
    if (!text) return;
    navigator.clipboard.writeText(text.textContent.trim()).then(function () {
      var label = b.querySelector("span");
      if (!label) return;
      label.textContent = "Copied";
      setTimeout(function () { label.textContent = "Copy prompt"; }, 1800);
    });
  });

  // ---- copy a block by id (a method's instruction) ----------------------------
  d.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy-target]");
    if (!b || !navigator.clipboard) return;
    var el = d.getElementById(b.getAttribute("data-copy-target"));
    if (!el) return;
    navigator.clipboard.writeText("value" in el ? el.value : el.textContent).then(function () {
      var was = b.textContent; b.textContent = "Copied";
      setTimeout(function () { b.textContent = was; }, 1800);
    });
  });

  // ---- share a clip's vertical by hand while Buffer refuses posts ---------------
  // On a phone: the caption is copied, the video fetched, and the phone's own
  // share sheet opened with the file (a second tap when the browser wants
  // one). Anywhere else the link downloads the file.
  d.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-share-video]");
    if (!b) return;
    var lab = b.querySelector("[data-share-label]");
    var was = b.getAttribute("data-was") || lab.textContent;
    b.setAttribute("data-was", was);
    var say = function (t, back) { lab.textContent = t; if (back) setTimeout(function () { lab.textContent = was; }, 3500); };
    var text = b.getAttribute("data-share-text") || "";
    if (text && navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
    var phone = window.matchMedia && matchMedia("(pointer: coarse)").matches && navigator.share && navigator.canShare && window.File;
    if (!phone) { say("Downloading, caption copied", true); return; }
    e.preventDefault();
    if (b._busy) return;
    var share = function () {
      navigator.share({ files: [b._file] }).then(function () { say("Shared, caption copied", true); }, function (err) {
        if (err && err.name === "AbortError") say(was); else say("Ready, tap to share");
      });
    };
    if (b._file) { share(); return; }
    b._busy = true;
    say("Getting the video\u2026");
    fetch(b.href).then(function (r) { if (!r.ok) throw new Error(); return r.blob(); }).then(function (v) {
      b._busy = false;
      var f = new File([v], b.getAttribute("download") || "clip.mp4", { type: "video/mp4" });
      if (!navigator.canShare({ files: [f] })) { location.href = b.href; return; }
      b._file = f;
      share();
    }).catch(function () { b._busy = false; say("Could not get the video", true); });
  });

  // ---- Send it out: the count under a post, and the links built on its words ----
  d.addEventListener("input", function (e) {
    var t = e.target;
    if (!t || !t.hasAttribute || !t.hasAttribute("data-count")) return;
    var box = t.closest("article") || d;
    var out = box.querySelector("[data-count-out]");
    // X and Mastodon count any link as 23 characters.
    var n = Array.from(t.value.replace(/https?:[/][/][^\\s<>"']+/g, "xxxxxxxxxxxxxxxxxxxxxxx")).length;
    if (out) { out.textContent = n + " of 280"; out.classList.toggle("over", n > 280); }
    box.querySelectorAll("[data-intent]").forEach(function (a) {
      a.href = a.getAttribute("data-intent") + encodeURIComponent(t.value);
    });
  });

  // ---- copy link (the hand-built concept pages) -------------------------------
  d.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy-link]");
    if (!b || !navigator.clipboard) return;
    navigator.clipboard.writeText(location.href.split("#")[0]).then(function () {
      var was = b.textContent; b.textContent = "Copied";
      setTimeout(function () { b.textContent = was; }, 1800);
    });
  });

  // ---- passage links ----------------------------------------------------------
  function landOnPassage() {
    var h = "";
    try { h = decodeURIComponent((location.hash || "").slice(1)); } catch (err) { h = (location.hash || "").slice(1); }
    // ?q= is a passage only on a document page; everywhere else it is a
    // search or a filter and must not move the reader.
    var fromSearch = d.getElementById("doc-body") ? new URLSearchParams(location.search).get("q") : "";
    var q = fromSearch || (h.indexOf("q=") === 0 ? h.slice(2).split(":~:")[0] : "");
    var go = function (el) { if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - 110, behavior: "smooth" }); };
    if (!q) { if (/^s-\\d+$/.test(h)) go(d.getElementById(h)); return; }
    var nc = function (c) {
      c = c.toLowerCase();
      return /[\\u201c\\u201d]/.test(c) ? '"' : /[\\u2018\\u2019]/.test(c) ? "'" : /[\\u2013\\u2014]/.test(c) ? "-" : /\\s/.test(c) ? " " : c;
    };
    var nq = function (s) { return s.split("").map(nc).join("").replace(/[*\\x60]/g, "").replace(/\\s+/g, " ").trim(); };
    var find = function (root, needle) {
      if (!root || !needle) return null;
      var w = d.createTreeWalker(root, NodeFilter.SHOW_TEXT), map = [], full = "", n;
      while ((n = w.nextNode())) {
        var t = n.nodeValue;
        for (var i = 0; i < t.length; i++) {
          var c = nc(t[i]);
          if (c === " " && full.charAt(full.length - 1) === " ") continue;
          full += c; map.push([n, i]);
        }
      }
      var at = full.indexOf(needle);
      return at < 0 ? null : { s: map[at], e: map[at + needle.length - 1] };
    };
    var roots = [d.getElementById("doc-summary"), d.getElementById("doc-body"), d.querySelector("main")];
    var fullQ = nq(q), shortQ = fullQ.split(" ").slice(0, 8).join(" ");
    var hit = null;
    [fullQ, shortQ].some(function (nd) { return roots.some(function (r) { hit = find(r, nd); return !!hit; }); });
    if (!hit) return;
    var range = d.createRange();
    range.setStart(hit.s[0], hit.s[1]);
    range.setEnd(hit.e[0], hit.e[1] + 1);
    var anc = range.commonAncestorContainer;
    var w2 = d.createTreeWalker(anc.nodeType === 3 ? anc.parentNode : anc, NodeFilter.SHOW_TEXT), nodes = [], x;
    while ((x = w2.nextNode())) if (range.intersectsNode(x)) nodes.push(x);
    var first = null;
    nodes.forEach(function (t) {
      var a = t === hit.s[0] ? hit.s[1] : 0, b = t === hit.e[0] ? hit.e[1] + 1 : t.nodeValue.length;
      if (b <= a) return;
      var mid = t.splitText(a); mid.splitText(b - a);
      var mk = d.createElement("mark"); mk.className = "hit";
      mid.parentNode.insertBefore(mk, mid); mk.appendChild(mid);
      first = first || mk;
    });
    go(first);
  }
  // A link to something inside a fold opens the fold (the Clips page's pace).
  function openTo() {
    var h = (location.hash || "").slice(1), el = h && h.indexOf("=") < 0 ? d.getElementById(h) : null;
    var shut = false;
    for (var p = el; p; p = p.parentElement) if (p.tagName === "DETAILS" && !p.open) { p.open = true; shut = true; }
    if (shut) el.scrollIntoView();
  }
  openTo();
  addEventListener("hashchange", openTo);
  if (location.hash || location.search) setTimeout(landOnPassage, 60);
  addEventListener("hashchange", landOnPassage);

  // ---- follow: the consent sentence and the feed address track the boxes --------
  var ff = d.querySelector("[data-follow-form]");
  if (ff) {
    var every = ff.querySelector("[data-everything]");
    var boxes = Array.prototype.slice.call(ff.querySelectorAll("[data-topic]"));
    var consent = ff.querySelector("[data-consent]");
    var feed = d.querySelector("[data-feed-url]");
    var kindBoxes = Array.prototype.slice.call(ff.querySelectorAll("[data-kind]"));
    var phrase = function (p) {
      if (!p.length) return "anything on the site";
      if (p.length === 1) return p[0];
      return p.length + " subjects";
    };
    var kindPhrase = function (k) {
      if (!k.length) return "";
      if (k.length === 1) return k[0];
      if (k.length === 2) return k[0] + " and " + k[1];
      return k.length + " kinds of piece";
    };
    var sync = function () {
      var picked = boxes.filter(function (b) { return b.checked; });
      var kinds = kindBoxes.filter(function (b) { return b.checked; });
      if (every) every.checked = picked.length === 0;
      var tp = phrase(picked.map(function (b) { return b.value; }));
      var kp = kindPhrase(kinds.map(function (b) { return b.getAttribute("data-label"); }));
      var covers = !kp ? tp : picked.length ? kp + " in " + tp : kp;
      if (consent) consent.textContent = "By subscribing you agree to receive Canopticon's weekly email from Chris Telford, covering " + covers + ". You'll confirm by email first, and you can unsubscribe at any time with one click. Contact: canopticon.com";
      var slugs = picked.map(function (b) { return b.getAttribute("data-topic"); });
      var ks = kinds.map(function (b) { return b.value; });
      var q = [];
      if (slugs.length) q.push("t=" + slugs.join(","));
      if (ks.length) q.push("k=" + ks.join(","));
      if (feed) feed.textContent = !ks.length && !slugs.length ? "canopticon.com/feed.xml" : !ks.length && slugs.length === 1 ? "canopticon.com/feeds/" + slugs[0] + ".xml" : "canopticon.com/feed.xml?" + q.join("&");
    };
    var allKinds = ff.querySelector("[data-allkinds]");
    kindBoxes.forEach(function (b) { b.addEventListener("change", function () { if (allKinds) allKinds.checked = !kindBoxes.some(function (x) { return x.checked; }); sync(); }); });
    if (allKinds) allKinds.addEventListener("change", function () { if (allKinds.checked) kindBoxes.forEach(function (x) { x.checked = false; }); else if (!kindBoxes.some(function (x) { return x.checked; })) allKinds.checked = true; sync(); });
    boxes.forEach(function (b) { b.addEventListener("change", sync); });
    if (every) every.addEventListener("change", function () { if (every.checked) boxes.forEach(function (b) { b.checked = false; }); sync(); });
  }

  // ---- admin: a chosen file sends itself; a dropped one goes the same way --
  d.querySelectorAll("[data-autosubmit]").forEach(function (inp) {
    inp.addEventListener("change", function () { if (inp.files && inp.files.length && inp.form) inp.form.submit(); });
  });
  var drop = d.querySelector("[data-drop]");
  var upForm = d.querySelector("[data-upload-form]");
  if (drop && upForm) {
    var fileInput = upForm.querySelector('input[type="file"]');
    ["dragenter", "dragover"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function () { drop.classList.remove("over"); });
    });
    drop.addEventListener("drop", function (e) {
      e.preventDefault();
      if (!e.dataTransfer || !e.dataTransfer.files.length || !fileInput) return;
      fileInput.files = e.dataTransfer.files;
      upForm.submit();
    });
  }

  // ---- Admin's composer: say which kind it will start, before it starts ------
  // The rules come from the server (write/kind.ts), so the page and the
  // route guess alike. A kind picked with "make it" sticks until the box is
  // cleared; without this script the route guesses.
  var cmp = d.querySelector("[data-cmp]");
  if (cmp) {
    var rules = [];
    try {
      rules = JSON.parse(cmp.getAttribute("data-kinds") || "[]").map(function (r) { return [r[0], new RegExp(r[1], r[2])]; });
    } catch (err) { rules = []; }
    var cText = cmp.querySelector("[data-cmp-text]");
    var cGuess = cmp.querySelector("[data-cmp-guess]");
    var cKind = cmp.querySelector("[data-cmp-kind]");
    var cWhat = cmp.querySelector("[data-cmp-what]");
    var cInput = cmp.querySelector("[data-cmp-kind-input]");
    var cFile = cmp.querySelector("[data-cmp-file]");
    var cFiles = cmp.querySelector("[data-cmp-files]");
    var makes = Array.prototype.slice.call(cmp.querySelectorAll("[data-cmp-make]"));
    var picked = "";
    var guess = function () {
      var t = cText.value;
      for (var i = 0; i < rules.length; i++) if (rules[i][1].test(t)) return rules[i][0];
      if (!t.trim() && cFile && cFile.files && cFile.files.length) return "read";
      return "research";
    };
    var show = function () {
      var hasFiles = cFile && cFile.files && cFile.files.length;
      if (!cText.value.trim() && !hasFiles) { picked = ""; cGuess.hidden = true; cInput.value = ""; return; }
      var k = picked || guess();
      cInput.value = k;
      makes.forEach(function (b) {
        var me = b.getAttribute("data-cmp-make") === k;
        b.hidden = me;
        if (me) { cKind.textContent = b.getAttribute("data-name"); cWhat.textContent = "Claude " + b.getAttribute("data-what"); }
      });
      cGuess.hidden = false;
    };
    makes.forEach(function (b) {
      b.addEventListener("click", function () { picked = b.getAttribute("data-cmp-make"); show(); cText.focus(); });
    });
    cText.addEventListener("input", show);
    if (cFile) cFile.addEventListener("change", function () {
      cFiles.innerHTML = "";
      Array.prototype.forEach.call(cFile.files || [], function (f) {
        var el = d.createElement("span"); el.className = "cmp-file"; el.textContent = f.name; cFiles.appendChild(el);
      });
      cFiles.hidden = !(cFile.files && cFile.files.length);
      show();
    });
  }

  // ---- Admin on a phone: your work and the queue are two tabs ---------------
  var dTabs = d.querySelector("[data-desk-tabs]");
  var desk = d.querySelector("[data-desk]");
  if (dTabs && desk) {
    var dView = function (v) {
      desk.setAttribute("data-view", v);
      [].forEach.call(dTabs.querySelectorAll("[data-desk-tab]"), function (b) {
        b.setAttribute("aria-selected", b.getAttribute("data-desk-tab") === v ? "true" : "false");
      });
    };
    dTabs.hidden = false;
    desk.classList.add("tabbed");
    // Back from an action on the queue (a flash, Show decided): open on it.
    dView(/[?&](uploaded|ingested|dedup|done|error|decided)=/.test(location.search) ? "queue" : "side");
    dTabs.addEventListener("click", function (e) {
      var b = e.target.closest("[data-desk-tab]");
      if (b) dView(b.getAttribute("data-desk-tab"));
    });
  }

  // ---- Admin runs the processing queue while it is open ----------------------
  // Publish queues a document (title, reading, figures, passage, section);
  // nothing runs unattended, so this page presses "advance" one step at a
  // time and paints each row in place. It never reloads: a half-typed
  // message in the composer stays where it is.
  var proc = d.querySelector("[data-proc-active]");
  if (proc && Number(proc.getAttribute("data-proc-active")) > 0) {
    var pNote = proc.querySelector("[data-proc-note]");
    var pFails = 0;
    var pStep = function () {
      fetch("/op/process/advance", { method: "POST", headers: { Accept: "application/json" }, credentials: "same-origin" })
        .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); })
        .then(function (r) {
          pFails = 0;
          if (r.piece_id && r.status) {
            var line = proc.querySelector('[data-proc-line="' + r.piece_id + '"]');
            var dot = proc.querySelector('[data-proc-dot="' + r.piece_id + '"]');
            if (line) {
              line.textContent = r.status.text;
              line.classList.toggle("bad", r.status.state === "failed");
              line.classList.toggle("done", r.status.state === "done");
            }
            if (dot) {
              dot.classList.toggle("bad", r.status.state === "failed");
              dot.classList.toggle("done", r.status.state === "done");
            }
          }
          if (pNote) pNote.textContent = r.remaining > 0 ? r.remaining + " to go \u00b7 runs while this page is open" : "All processed";
          if (r.remaining > 0) setTimeout(pStep, r.piece_id ? 300 : 5000);
        })
        .catch(function () {
          pFails++;
          if (pNote) pNote.textContent = "Paused \u2014 trying again";
          if (pFails < 5) setTimeout(pStep, 4000 * pFails);
          else if (pNote) pNote.textContent = "Stopped after five failures. Reload to try again.";
        });
    };
    pStep();
  }

  // ---- ⋯ menus close on Escape or a click elsewhere ---------------------------
  d.addEventListener("click", function (e) {
    d.querySelectorAll("details.more[open]").forEach(function (m) { if (!m.contains(e.target)) m.removeAttribute("open"); });
  });
  d.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    d.querySelectorAll("details.more[open]").forEach(function (m) { m.removeAttribute("open"); var s = m.querySelector("summary"); if (s) s.focus(); });
  });

  // The lit tab of a place in view, on a phone where the row scrolls.
  d.querySelectorAll(".ptabs a[aria-current], .fd-c a[aria-current]").forEach(function (a) {
    var r = a.parentNode;
    if (r.scrollWidth > r.clientWidth) r.scrollLeft = a.offsetLeft - r.offsetLeft - 16;
  });

  // ---- list filters (pages/listing.ts) -----------------------------------------
  // The Library's side filters arrive open (whole without a script); on a
  // narrow screen they fold behind their summary. A filter menu closes when
  // another opens or on a click outside it.
  if (window.matchMedia && window.matchMedia("(max-width: 900px)").matches)
    d.querySelectorAll("details.frail[open]").forEach(function (x) { x.removeAttribute("open"); });
  d.addEventListener("click", function (e) {
    d.querySelectorAll("details.fdd[open]").forEach(function (x) { if (!x.contains(e.target)) x.removeAttribute("open"); });
  });
  d.addEventListener("keydown", function (e) {
    if (e.key === "Escape") d.querySelectorAll("details.fdd[open]").forEach(function (x) { x.removeAttribute("open"); });
  });

  // ---- mark useful (this browser only) ------------------------------------------
  var KEY = "canopticon.useful";
  var useful = [];
  try { useful = JSON.parse(localStorage.getItem(KEY) || "[]") || []; } catch (err) { useful = []; }
  d.querySelectorAll("[data-useful]").forEach(function (b) {
    var id = b.getAttribute("data-useful");
    var paintU = function () {
      var on = useful.indexOf(id) > -1;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.textContent = on ? "\\u2605 Useful" : "\\u2606 Mark useful";
    };
    b.hidden = false;
    paintU();
    b.addEventListener("click", function () {
      useful = useful.indexOf(id) > -1 ? useful.filter(function (x) { return x !== id; }) : useful.concat([id]);
      try { localStorage.setItem(KEY, JSON.stringify(useful)); } catch (err) {}
      paintU();
    });
  });
  // "Marked useful": the server sent every row newest-first; lift the marked
  // ones to the top, keeping their order, and renumber.
  var lib = d.querySelector("[data-useful-sort]");
  if (lib) {
    var rows = [].slice.call(lib.querySelectorAll(".lib-row"));
    var marked = function (r) {
      var b = r.querySelector("[data-useful]");
      return b && useful.indexOf(b.getAttribute("data-useful")) > -1;
    };
    var ordered = rows.filter(marked).concat(rows.filter(function (r) { return !marked(r); }));
    var tail = rows.length ? rows[rows.length - 1].nextSibling : null;
    ordered.forEach(function (r, i) {
      lib.insertBefore(r, tail);
      var n = r.querySelector(".lib-rank");
      if (n) n.textContent = String(i + 1).padStart(2, "0");
    });
  }
  // ---- the workspace (/admin/write/<id>): chat beside the page ----------------
  var ws = d.querySelector("[data-ws]");
  if (ws) {
    var wsForm = ws.querySelector("[data-ws-form]");
    var wsLog = ws.querySelector("[data-ws-log]");
    var wsText = wsForm.querySelector("textarea");
    var wsSend = wsForm.querySelector("button[type=submit]");
    var wsFrame = ws.querySelector("[data-ws-preview]");
    var wsFlag = ws.querySelector("[data-ws-flag]");
    var wsFlagText = ws.querySelector("[data-ws-flag-text]");
    var wsCost = ws.querySelector("[data-ws-cost]");
    var wsCheck = ws.querySelector("[data-ws-check]");
    var flagged = "";
    var line = function (cls, text) {
      var el = d.createElement("div"); el.className = cls; el.textContent = text;
      wsLog.appendChild(el); wsLog.scrollTop = wsLog.scrollHeight; return el;
    };
    // On a phone the chat and the page are two tabs; the page tab says when
    // the page changed while the chat was showing.
    var tabs = ws.querySelector("[data-ws-tabs]");
    var view = function (v) {
      ws.setAttribute("data-view", v);
      if (!tabs) return;
      [].forEach.call(tabs.querySelectorAll("[data-ws-tab]"), function (b) {
        var on = b.getAttribute("data-ws-tab") === v;
        b.setAttribute("aria-selected", on ? "true" : "false");
        if (on) b.classList.remove("fresh");
      });
    };
    if (tabs) {
      tabs.hidden = false;
      ws.classList.add("tabbed");
      view("chat");
      tabs.addEventListener("click", function (e) {
        var b = e.target.closest("[data-ws-tab]");
        if (b) view(b.getAttribute("data-ws-tab"));
      });
    }
    var restate = function () {
      return fetch(location.pathname, { headers: { accept: "text/html" } }).then(function (res) {
        return res.ok ? res.text() : null;
      }).then(function (html) {
        if (!html) return;
        var doc = new DOMParser().parseFromString(html, "text/html");
        [["[data-ws-state]"], ["[data-ws-title]"]].forEach(function (k) {
          var now = ws.querySelector(k[0]), fresh = doc.querySelector(k[0]);
          if (now && fresh) now.innerHTML = fresh.innerHTML;
        });
        wsCheck = ws.querySelector("[data-ws-check]");
        if (doc.title) {
          baseTitle = doc.title;
          if (!running) d.title = (/^✓ /.test(d.title) ? "✓ " : "") + baseTitle;
        }
      }).catch(function () {});
    };
    var refresh = function () {
      if (tabs && ws.getAttribute("data-view") === "chat") {
        var pt = tabs.querySelector('[data-ws-tab="page"]');
        if (pt) pt.classList.add("fresh");
      }
      var y = 0;
      try { y = wsFrame.contentWindow.scrollY; } catch (err) {}
      wsFrame.onload = function () { try { wsFrame.contentWindow.scrollTo(0, y); } catch (err) {} };
      wsFrame.src = wsFrame.src.split("#")[0];
    };
    var setFlag = function (t) {
      flagged = t || "";
      wsFlag.hidden = !flagged;
      wsFlagText.textContent = flagged.length > 160 ? flagged.slice(0, 159) + "…" : flagged;
      if (flagged) { if (tabs) view("chat"); wsText.focus(); }
    };
    addEventListener("message", function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== "canopticon-flag") return;
      setFlag(e.data.text);
    });
    ws.querySelector("[data-ws-flag-clear]").addEventListener("click", function () { setFlag(""); });
    wsLog.scrollTop = wsLog.scrollHeight;
    // "Ask Claude to fix it" in the not-ready bar goes through the chat, live.
    // The bar is redrawn after each turn, so the listener sits on the page.
    ws.addEventListener("submit", function (e) {
      var f = e.target.closest ? e.target.closest("[data-ws-ask]") : null;
      if (!f || wsSend.disabled) return;
      e.preventDefault();
      var t = f.querySelector('input[name="text"]');
      wsText.value = t ? t.value : "";
      wsForm.requestSubmit();
    });
    // Suggestions: two lines above an empty box; a click fills it.
    var tips = ws.querySelector("[data-ws-tips]");
    var syncTips = function () { if (tips) tips.hidden = !!wsText.value.trim() || wsText.disabled; };
    if (tips) {
      tips.addEventListener("click", function (e) {
        var b = e.target.closest("[data-ws-tip]");
        if (!b) return;
        wsText.value = b.textContent.replace(/^\\s*↳\\s*/, "").trim();
        syncTips(); wsText.focus();
      });
      wsText.addEventListener("input", syncTips);
      syncTips();
    }
    wsText.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); wsForm.requestSubmit(); }
    });
    // ---- reports added in the chat: stored and held in Admin, named to Claude
    var wsFiles = ws.querySelector("[data-ws-files]");
    var wsFile = ws.querySelector("[data-ws-file]");
    var attached = [];
    var chip = function (text, bad) {
      var el = d.createElement("span"); el.className = "ws-file" + (bad ? " bad" : ""); el.textContent = text;
      wsFiles.appendChild(el); wsFiles.hidden = false; return el;
    };
    var addFiles = function (list) {
      if (!list || !list.length) return;
      var fd = new FormData();
      Array.prototype.forEach.call(list, function (f) { fd.append("file", f); });
      var wait = chip("Adding " + list.length + (list.length === 1 ? " file…" : " files…"));
      fetch(wsForm.action.slice(0, -"/turn".length) + "/attach", { method: "POST", body: fd })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          wait.remove();
          (j.added || []).forEach(function (a) {
            if (a.error || !a.id) { chip(a.title + ": " + (a.error || "could not be read"), true); return; }
            attached.push(a); chip(a.title + (a.duplicate ? " (already in the record)" : ""));
          });
          if (j.error) chip(j.error, true);
        })
        .catch(function () { wait.textContent = "The files could not be added."; wait.className = "ws-file bad"; });
    };
    wsFile.addEventListener("change", function () { addFiles(wsFile.files); wsFile.value = ""; });
    // A read's cards land one by one; the board reloads at most every two seconds.
    var soonTimer = 0;
    var soon = function () {
      if (soonTimer) return;
      soonTimer = setTimeout(function () { soonTimer = 0; refresh(); }, 2000);
    };
    var chat = ws.querySelector(".ws-chat");
    chat.addEventListener("dragover", function (e) { e.preventDefault(); chat.classList.add("drop"); });
    chat.addEventListener("dragleave", function () { chat.classList.remove("drop"); });
    chat.addEventListener("drop", function (e) { e.preventDefault(); chat.classList.remove("drop"); addFiles(e.dataTransfer.files); });

    // ---- steps: runs of activity lines fold into one line with counts ------
    var stepCounts = function (texts) {
      var c = { s: 0, r: 0, n: 0, w: 0 };
      texts.forEach(function (t) {
        t = t.replace(/^§\\d+ /, "");
        if (/^Searched/.test(t)) c.s++;
        else if (/^Read: /.test(t)) c.r++;
        else if (/^Noted/.test(t)) c.n++;
        else if (/^Wrote|^Revised/.test(t)) c.w++;
      });
      var bits = [];
      if (c.s) bits.push("searched " + c.s);
      if (c.r) bits.push("read " + c.r + (c.r === 1 ? " page" : " pages"));
      if (c.n) bits.push("noted " + c.n);
      if (c.w) bits.push("wrote " + c.w);
      var s = texts.length + " steps" + (bits.length ? " · " + bits.join(" · ") : "");
      return s.charAt(0).toUpperCase() + s.slice(1);
    };
    var act = function (text, before) {
      var last = before ? before.previousElementSibling : wsLog.lastElementChild;
      var g = last && last.classList && last.classList.contains("ws-steps") ? last : null;
      if (!g) {
        g = d.createElement("details"); g.className = "ws-steps";
        var sm = d.createElement("summary"); g.appendChild(sm);
        var box = d.createElement("div"); box.className = "ws-steps-l"; g.appendChild(box);
        wsLog.insertBefore(g, before || null);
      }
      var el = d.createElement("div"); el.className = "ws-act"; el.textContent = text;
      g.lastElementChild.appendChild(el);
      var all = [].map.call(g.lastElementChild.children, function (x) { return x.textContent; });
      g.firstElementChild.innerHTML = "";
      g.firstElementChild.appendChild(d.createTextNode(all.length === 1 ? all[0] : stepCounts(all)));
      var pill = d.createElement("span"); pill.className = "ws-steps-p"; pill.textContent = "Steps ▾";
      if (all.length > 1) g.firstElementChild.appendChild(pill);
      wsLog.scrollTop = wsLog.scrollHeight;
    };

    // ---- while Claude works: stages, true counts, time, Stop ---------------------
    var prog = ws.querySelector("[data-ws-prog]");
    var baseTitle = d.title;
    var running = false;
    var guard = function (e) { if (running) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", guard);
    addEventListener("focus", function () { if (!running && /^✓ /.test(d.title)) d.title = baseTitle; });
    var mmss = function (ms) { var t = Math.floor(ms / 1000); return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); };
    var progStart = function () {
      running = true;
      prog.hidden = false;
      prog.querySelector("[data-ws-stages]").hidden = true;
      prog.querySelector("[data-ws-counts]").textContent = "Starting…";
      var stopB = prog.querySelector("[data-ws-stop]");
      stopB.disabled = false; stopB.lastChild.textContent = " Stop";
      var notify = prog.querySelector("[data-ws-notify]");
      notify.hidden = !("Notification" in window) || Notification.permission !== "default";
      var t0 = Date.now(), clock = prog.querySelector("[data-ws-clock]");
      clock.textContent = "0:00";
      prog.timer = setInterval(function () { clock.textContent = mmss(Date.now() - t0); }, 1000);
      prog.t0 = t0;
      d.title = "(working) " + baseTitle;
    };
    var progShow = function (p) {
      var st = prog.querySelector("[data-ws-stages]"); st.hidden = false;
      var order = ["plan", "research", "write", "review", "summary"], at = order.indexOf(p.stage);
      [].forEach.call(st.children, function (li, i) { li.className = i < at ? "done" : i === at ? "now" : ""; });
      var bits = [];
      if (p.sections) bits.push(p.written + " of " + p.sections + " sections written");
      if (p.researchers.working) bits.push(p.researchers.working + (p.researchers.working === 1 ? " researcher" : " researchers") + " working");
      if (p.reviewers.working) bits.push(p.reviewers.working + (p.reviewers.working === 1 ? " reviewer" : " reviewers") + " reading");
      bits.push(p.notes + (p.notes === 1 ? " note" : " notes"));
      bits.push(p.pages + (p.pages === 1 ? " page read" : " pages read"));
      prog.querySelector("[data-ws-counts]").textContent = bits.join(" · ");
      d.title = "(" + (p.sections ? p.written + "/" + p.sections : order[at]) + ") " + baseTitle;
    };
    var progEnd = function () {
      running = false;
      clearInterval(prog.timer);
      prog.hidden = true;
      return Date.now() - (prog.t0 || Date.now());
    };
    if (prog) {
      prog.querySelector("[data-ws-stop]").addEventListener("click", function () {
        var b = this; b.disabled = true; b.lastChild.textContent = " Stopping…";
        fetch(wsForm.action.slice(0, -"/turn".length) + "/stop", { method: "POST", headers: { accept: "application/json" } })
          .catch(function () { b.disabled = false; b.lastChild.textContent = " Stop"; });
      });
      prog.querySelector("[data-ws-notify]").addEventListener("click", function () {
        var b = this;
        Notification.requestPermission().then(function () { b.hidden = true; });
      });
    }
    // The card at the end: what the turn ended with, and what to do next.
    var lastCheck = null;
    var finishCard = function (sum, ms, usage) {
      if (!sum) return null;
      var head = sum.capped ? "Stopped at the spending cap after " + mmss(ms) : sum.stopped ? "Stopped after " + mmss(ms) : sum.cut ? "Ran out of steps after " + mmss(ms) : "Finished in " + mmss(ms);
      var bits = [sum.words.toLocaleString() + " words"];
      if (sum.sections) bits.push(sum.sections + " sections");
      if (lastCheck && lastCheck.total) bits.push(lastCheck.total + " quotations" + (lastCheck.failed.length ? ", " + lastCheck.failed.length + " not word for word" : ", all found"));
      if (sum.cited) bits.push(sum.cited + " sources" + (sum.independent != null ? ", about " + sum.independent + " independent" : ""));
      if (sum.flags != null && sum.cited) bits.push(sum.flags + (sum.flags === 1 ? " reviewer flag" : " reviewer flags"));
      if (usage) bits.push("$" + (usage.cents / 100).toFixed(2) + " in all");
      var c = d.createElement("div"); c.className = "ws-done" + (sum.stopped || sum.cut ? " partial" : "");
      var h = d.createElement("div"); h.className = "ws-done-h"; h.textContent = (sum.stopped || sum.cut ? "" : "✓ ") + head; c.appendChild(h);
      var n = d.createElement("div"); n.className = "ws-done-n"; n.textContent = bits.join(" · "); c.appendChild(n);
      var a = d.createElement("div"); a.className = "ws-done-a"; c.appendChild(a);
      wsLog.appendChild(c); wsLog.scrollTop = wsLog.scrollHeight;
      return a;
    };
    var fillActions = function (row) {
      if (!row) return;
      // The same buttons as the top bar, with the same gates (drawn by the server).
      [].forEach.call(ws.querySelectorAll(".ws-top .ws-pub form"), function (f) {
        var b = f.querySelector("button");
        if (b && !b.disabled) row.appendChild(f.cloneNode(true));
      });
    };

    wsForm.addEventListener("submit", function (e) {
      if (!window.fetch || !window.TextDecoder) return;
      e.preventDefault();
      var note = wsText.value.trim();
      if (!note && !flagged && !attached.length) return;
      var files = attached.length
        ? "I've added these to the record (waiting in Admin):\\n" + attached.map(function (a) { return "- " + a.title + " (id: " + a.id + ")"; }).join("\\n") + "\\n\\n"
        : "";
      if (attached.length && !note) note = "Read them.";
      attached = []; wsFiles.innerHTML = ""; wsFiles.hidden = true;
      var text = files + (flagged ? flagged.split("\\n").map(function (l) { return "> " + l; }).join("\\n") + "\\n\\n" : "") + note;
      var hello = wsLog.querySelector(".ws-hello");
      if (hello) hello.remove();
      line("ws-msg you", text);
      wsText.value = ""; setFlag(""); wsSend.disabled = true; wsText.disabled = true;
      var reply = null, finished = false, wrote = false;
      var status = line("ws-act live", "Working… keep this tab open until Claude finishes.");
      var ended = null, endUsage = null;
      if (prog) progStart();
      var handle = function (ev) {
        if (ev.type === "text") {
          if (!reply) { reply = line("ws-msg claude", ""); wsLog.insertBefore(status, null); }
          reply.textContent += ev.text;
          wsLog.scrollTop = wsLog.scrollHeight;
        } else if (ev.type === "activity") {
          act(ev.text, status); reply = null;
        } else if (ev.type === "progress") {
          if (prog) progShow(ev.p);
        } else if (ev.type === "draft") {
          var c = ev.check, n = c.failed.length;
          lastCheck = c;
          wsCheck.innerHTML = !c.total ? '<span class="ws-check">No quotations yet</span>'
            : n ? '<span class="ws-check bad">' + c.total + " quotations · " + n + " not word for word</span>"
            : '<span class="ws-check ok">' + c.total + " quotations · all word for word</span>";
          wrote = true; soon();
        } else if (ev.type === "update") {
          line("ws-upd", ev.text); reply = null; wsLog.insertBefore(status, null);
        } else if (ev.type === "card") {
          act(ev.label, status); reply = null;
          soon();
        } else if (ev.type === "proposal" && ev.html) {
          var box = d.createElement("div"); box.innerHTML = ev.html;
          if (box.firstElementChild) wsLog.appendChild(box.firstElementChild);
          reply = null; wsLog.insertBefore(status, null); wsLog.scrollTop = wsLog.scrollHeight;
        } else if (ev.type === "error") {
          line("ws-act bad", ev.message);
        } else if (ev.type === "done") {
          if (ev.usage && wsCost) wsCost.textContent = "$" + (ev.usage.cents / 100).toFixed(2) + " so far";
          ended = ev.summary || null; endUsage = ev.usage || null;
          if (ws.getAttribute("data-ws-kind") === "read") finished = true;
        }
      };
      fetch(wsForm.action, {
        method: "POST",
        headers: { accept: "text/event-stream", "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ text: text }),
      }).then(function (res) {
        if (!res.ok || (res.headers.get("content-type") || "").indexOf("text/event-stream") !== 0) {
          line("ws-act bad", "The server refused the message (" + res.status + "). Nothing was sent to Claude.");
          return;
        }
        var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
        var pump = function () {
          return reader.read().then(function (r) {
            if (r.done) return;
            buf += dec.decode(r.value, { stream: true });
            var parts = buf.split("\\n\\n"); buf = parts.pop();
            parts.forEach(function (p) {
              if (p.indexOf("data: ") !== 0) return;
              try { handle(JSON.parse(p.slice(6))); } catch (err) {}
            });
            return pump();
          });
        };
        return pump();
      }).catch(function () {
        line("ws-act bad", "The connection dropped. What was done is saved; reload to see it.");
      }).then(function () {
        status.remove(); wsSend.disabled = false; wsText.disabled = false; wsText.focus();
        if (tips) syncTips();
        var ms = prog ? progEnd() : 0;
        d.title = (ended && !ended.stopped && !ended.cut ? "✓ " : "") + baseTitle;
        var row = finishCard(ended, ms, endUsage);
        if (ended && ms > 120000 && "Notification" in window && Notification.permission === "granted" && d.hidden) {
          try { new Notification(ended.stopped ? "Stopped" : "Claude has finished", { body: baseTitle }); } catch (err) {}
        }
        // A read's receipt and its Show button live outside the frame: reload all.
        if (finished) location.reload();
        // The bar (title, pages read, what keeps it from Publish or Admin,
        // the buttons) was drawn when the page opened: redraw it from the server.
        else if (wrote) restate().then(function () { fillActions(row); });
      });
    });
    // Read it lands here with the first message waiting: send it once.
    var start = ws.getAttribute("data-ws-autostart");
    if (start && window.fetch && window.TextDecoder) {
      try { history.replaceState(null, "", location.pathname); } catch (err) {}
      wsText.value = start;
      wsForm.requestSubmit();
    }
  }
  // ---- a demo's results follow its form ----------------------------------
  // The form works without this (the server does the arithmetic); here each
  // change asks the server for the same page and swaps in its results.
  var demo = d.querySelector("form[data-live]");
  var demoOut = d.querySelector("[data-demo-out]");
  if (demo && demoOut && window.fetch && window.DOMParser && window.URLSearchParams) {
    var go = demo.querySelector("[data-demo-go]");
    if (go) go.hidden = true;
    var demoTimer = 0;
    var demoSeq = 0;
    var redraw = function () {
      var url = demo.getAttribute("action") + "?" + new URLSearchParams(new FormData(demo)).toString();
      var mine = ++demoSeq;
      fetch(url).then(function (r) {
        // Cloudflare asks whether this is a person: only a page can answer,
        // so go there. The answer holds for the changes that follow.
        if (r.headers.get("cf-mitigated") === "challenge") {
          if (mine === demoSeq) location.assign(url);
          return "";
        }
        return r.text();
      }).then(function (t) {
        if (!t || mine !== demoSeq) return;
        var fresh = new DOMParser().parseFromString(t, "text/html").querySelector("[data-demo-out]");
        if (fresh) demoOut.innerHTML = fresh.innerHTML;
        try { history.replaceState(null, "", url); } catch (err) {}
      }).catch(function () {});
    };
    demo.addEventListener("input", function (e) {
      var el = e.target;
      if (el && el.id) {
        var o = demo.querySelector('output[for="' + el.id + '"]');
        if (o) o.textContent = el.value;
      }
      clearTimeout(demoTimer);
      demoTimer = setTimeout(redraw, 120);
    });
    demo.addEventListener("submit", function (e) { e.preventDefault(); redraw(); });
  }

  // ---- admin: long actions say what is happening (2026-12-09) -------------
  // Cutting a clip, planning a session or making a video holds the request
  // for minutes; the page shows what is being done, a moving bar and the
  // time so far, until the next page arrives.
  // Quick actions that still wait for their answer. Cutting, checking,
  // planning and making videos run in the background (the jobs tray below).
  var WAIT = [
    ["/clips/post", "Posting to X", "usually under a minute"],
    ["/clips/shorts-now", "Sending to TikTok, YouTube and Instagram", "usually under a minute"],
    ["/clips/shorts", "Adding to Buffer", "usually under a minute"],
    ["/commentary/rewrite", "Claude is writing the notes", "usually under a minute"],
    ["/commentary/new", "Claude is writing the notes", "usually under a minute"],
    ["/essay/from-idea", "Claude is writing the script from everything the idea draws on", "usually about a minute"]
  ];
  d.addEventListener("submit", function (e) {
    var f = e.target;
    if (!f || !f.getAttribute || e.defaultPrevented) return;
    var by = e.submitter || null;
    var act = (by && by.getAttribute("formaction")) || f.getAttribute("action") || "";
    var w = null;
    for (var i = 0; i < WAIT.length; i++) if (act.indexOf(WAIT[i][0]) >= 0) { w = WAIT[i]; break; }
    if (!w) return;
    var t0 = Date.now();
    var box = d.createElement("div");
    box.className = "busy-top";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    box.innerHTML = '<div class="busy-bar"><span></span></div><div class="busy-note"><strong></strong><span class="busy-t">0:00</span><small></small></div>';
    box.querySelector("strong").textContent = w[1];
    box.querySelector("small").textContent = w[2] + ".";
    d.body.appendChild(box);
    var tEl = box.querySelector(".busy-t");
    setInterval(function () {
      var s = Math.floor((Date.now() - t0) / 1000);
      tEl.textContent = Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
    }, 1000);
    if (by) { by.classList.add("is-busy"); by.setAttribute("aria-busy", "true"); }
    setTimeout(function () {
      f.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
    }, 0);
  });

  // Background jobs (2026-12-09): every Admin page shows what is being cut,
  // checked or made, with a bar, and keeps it current while anything runs.
  // When a job on this page ends, the page reloads itself, unless something
  // is being typed.
  var tray = d.querySelector("[data-jobs]");
  if (tray) {
    var dirty = false;
    d.addEventListener("input", function () { dirty = true; });
    var seen = {};
    var jobs = [];
    var lastAt = Date.now();
    var clock = function (s) {
      s = Math.max(0, Math.round(s));
      return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
    };
    var shareOf = function (j, extra) {
      if (j.status === "done" || j.status === "failed") return 100;
      if (j.status === "queued") return 2;
      var t = ((j.elapsed + extra) / Math.max(1, j.expect)) * 100;
      return Math.round(Math.min(95, Math.max(j.pct, t, 4)));
    };
    var said = function (j, extra) {
      if (j.status === "queued") return "Waiting to start, within a minute";
      if (j.status === "running") return (j.stage || "Working") + ". " + clock(j.elapsed + extra) + " of about " + clock(j.expect);
      return j.line || (j.status === "done" ? "Done." : "It did not work.");
    };
    // When it ended, by his clock, and how long it took.
    var ended = function (j) {
      if (!j.at) return "";
      var mins = Math.floor((Date.now() - j.at) / 60000);
      var took = j.elapsed < 60 ? j.elapsed + " seconds" : Math.round(j.elapsed / 60) + (Math.round(j.elapsed / 60) === 1 ? " minute" : " minutes");
      return new Date(j.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + (mins < 1 ? ", just now" : ", " + mins + " min ago") + ". Took " + took + ".";
    };
    var small = matchMedia("(max-width: 860px)");
    tray.addEventListener("click", function (e) {
      if (!small.matches || e.target.closest("a")) return;
      tray.classList.toggle("open");
      paint();
    });
    var paint = function () {
      var extra = (Date.now() - lastAt) / 1000;
      var open = jobs.filter(function (j) { return j.status === "queued" || j.status === "running"; });
      // Bars beside the thing itself (a clip's row or page).
      d.querySelectorAll("[data-job-for]").forEach(function (el) {
        var j = jobs.filter(function (x) { return x.target === el.getAttribute("data-job-for"); })[0];
        if (!j) return;
        var f = el.querySelector(".jbar span");
        if (f) f.style.width = shareOf(j, j.status === "running" ? extra : 0) + "%";
        var w = el.querySelector(".job-n");
        if (w) w.textContent = said(j, j.status === "running" ? extra : 0);
      });
      // A batch waiting is a number, not twenty boxes.
      var shown = open.slice(0, 3).concat(jobs.filter(function (j) { return j.status !== "queued" && j.status !== "running"; }).slice(0, 3));
      tray.hidden = !shown.length;
      var key = JSON.stringify(shown.map(function (j) { return [j.id, j.status, Math.floor((Date.now() - (j.at || Date.now())) / 60000), j.status === "running" ? Math.round(j.elapsed + extra) : 0]; }).concat([tray.className]));
      if (key === tray.getAttribute("data-key")) return;
      tray.setAttribute("data-key", key);
      tray.innerHTML = "";
      if (shown.length) {
        var h = d.createElement("div");
        h.className = "jobs-h";
        // On a phone the box is one line until it is pressed (styles.ts), so the
        // line says what is being done.
        var one = small.matches && !tray.classList.contains("open") && shown.length === 1;
        h.textContent = one ? (open.length ? "" : shown[0].status === "failed" ? "Did not work: " : "Finished: ") + (shown[0].name || shown[0].label) : open.length ? (open.length === 1 ? "Working on 1 thing" : "Working on " + open.length + " things") : small.matches && shown.length > 1 ? "Finished: " + shown.length + " things" : "Finished";
        tray.appendChild(h);
      }
      shown.forEach(function (j) {
        var over = j.status === "done" || j.status === "failed";
        var open = j.page && j.page !== location.pathname;
        var li = d.createElement(open ? "a" : "div");
        li.className = "job " + j.status;
        if (open) li.href = j.page;
        var body = d.createElement("div");
        body.className = "job-b";
        if (j.pic) {
          var pic = d.createElement("img");
          pic.src = j.pic;
          pic.alt = "";
          pic.onerror = function () { pic.remove(); };
          li.appendChild(pic);
        }
        li.appendChild(body);
        var t = d.createElement("div");
        t.className = "job-t";
        t.textContent = j.name || j.label;
        t.title = t.textContent;
        var bar = d.createElement("div");
        bar.className = "jbar";
        var fill = d.createElement("span");
        fill.style.width = shareOf(j, j.status === "running" ? extra : 0) + "%";
        bar.appendChild(fill);
        var n = d.createElement("div");
        n.className = "job-n";
        n.textContent = (j.status === "failed" && j.name ? j.label + ": " : "") + said(j, j.status === "running" ? extra : 0);
        body.appendChild(t);
        if (!over) body.appendChild(bar);
        body.appendChild(n);
        if (over) {
          var w = d.createElement("div");
          w.className = "job-w";
          w.textContent = ended(j);
          body.appendChild(w);
        }
        tray.appendChild(li);
      });
    };
    var timer = null;
    var poll = function () {
      fetch("/op/admin/jobs", { credentials: "same-origin", cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : { jobs: [] }; })
        .then(function (o) {
          jobs = o.jobs || [];
          lastAt = Date.now();
          var reload = false;
          jobs.forEach(function (j) {
            var was = seen[j.id];
            var ended = j.status === "done" || j.status === "failed";
            if (was && was !== "done" && was !== "failed" && ended) {
              var here = location.pathname;
              if (j.page === here || here === "/admin/clips" || (j.target && here.indexOf(j.target) >= 0)) reload = true;
            }
            seen[j.id] = j.status;
          });
          paint();
          var active = jobs.some(function (j) { return j.status === "queued" || j.status === "running"; });
          var playing = Array.prototype.some.call(d.querySelectorAll("video"), function (v) { return !v.paused; });
          if (reload && !dirty && !playing) {
            setTimeout(function () { location.reload(); }, 1500);
            return;
          }
          clearTimeout(timer);
          timer = setTimeout(poll, active ? 3000 : 30000);
        })
        .catch(function () { clearTimeout(timer); timer = setTimeout(poll, 10000); });
    };
    setInterval(function () {
      if (jobs.some(function (j) { return j.status === "running"; })) paint();
    }, 1000);
    poll();
  }

})();
`;
