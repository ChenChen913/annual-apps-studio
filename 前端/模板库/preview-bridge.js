/* 模板库预览桥
 * 只给模板工作台的 iframe 使用：把 URL 参数转成各页面自己的状态。
 * 不改变页面原有交互；不带参数打开时完全等同于原页面。
 */
(function () {
  var params = new URLSearchParams(window.location.search);
  var page = window.__TEMPLATE_PAGE__ || "";
  var style = params.get("style") || "";
  var variant = (params.get("variant") || "").toUpperCase();
  var rawRatio = params.get("ratio") || "";
  var rawCount = params.get("count") || "";
  var count = parseInt(rawCount, 10);
  var hasQuery = Boolean(style || variant || rawRatio || rawCount);

  if (!page || !hasQuery) return;

  // 工作台预览态：隐藏原页面自己的顶部/底部工具栏，只留下海报舞台。
  // 独立打开（不带 embed=1）时，原页面保持完整。
  if (params.get("embed") === "1") {
    var embedStyle = document.createElement("style");
    embedStyle.id = "template-embed-style";
    embedStyle.textContent = [
      "body > header, body > nav, body > footer { display: none !important; }",
      "body > section { display: none !important; }",
      ".sidebar-panel { display: none !important; }",
      "#main-container > div.absolute.bottom-4 { display: none !important; }",
      ".stage-container > div.mt-3 { display: none !important; }",
      "html, body { height: 100% !important; }",
      "body { overflow: hidden !important; }",
      "body > main { flex: 1 1 auto !important; min-height: 0 !important; }"
    ].join("\n");
    document.head.appendChild(embedStyle);
  }

  var applied = false;

  function ratioForPage() {
    if (!rawRatio) return "";
    return page === "music" || page === "list"
      ? rawRatio.replace("-", ":")
      : rawRatio.replace(":", "-");
  }

  function applyRanking() {
    if (style && typeof window.switchStyle === "function") window.switchStyle(style);
    if (rawRatio && typeof window.setAspect === "function") window.setAspect(ratioForPage());
    if (count && typeof window.setDataSize === "function") window.setDataSize(count);
    if (!variant) return;
    var current = null;
    try { current = APP_STATE.layoutVariant; } catch (error) { /* 页面尚未初始化 */ }
    if (current !== variant && typeof window.toggleLayoutVariant === "function") {
      window.toggleLayoutVariant();
    }
  }

  function applyFilms() {
    var index = -1;
    try {
      index = STYLES_CONFIG.findIndex(function (item) { return item.id === style; });
    } catch (error) { /* 页面尚未初始化 */ }
    if (index >= 0 && typeof window.selectStyle === "function") window.selectStyle(index);
    if (count && typeof window.setCount === "function") window.setCount(count);
    if (rawRatio && typeof window.setAspect === "function") window.setAspect(ratioForPage());
    if (!variant) return;
    var current = null;
    try { current = currentVariant; } catch (error) { /* 页面尚未初始化 */ }
    if (current !== variant && typeof window.toggleVariant === "function") {
      window.toggleVariant();
    }
  }

  function applyBooks() {
    try {
      if (style && STYLE_RENDERERS[style]) {
        state.style = style;
        var select = document.getElementById("style-select");
        if (select) select.value = style;
      }
      if (count) state.count = count;
      if (rawRatio) state.ratio = ratioForPage();
      if (variant) state.variant = variant === "B" ? 1 : 0;
      if (typeof window.renderPoster === "function") window.renderPoster();
    } catch (error) { /* 页面尚未初始化 */ }
  }

  function applyList() {
    try {
      var ratioButton = rawRatio
        ? document.querySelector('.ratio-btn[data-ratio="' + ratioForPage() + '"]')
        : null;
      if (ratioButton) ratioButton.click();

      var densityButton = count
        ? document.querySelector('.density-btn[data-density="' + count + '"]')
        : null;
      if (densityButton) densityButton.click();

      if (style) {
        var index = STYLES.findIndex(function (item) { return item.id === style; });
        if (index >= 0) {
          currentStyleIndex = index;
          if (typeof window.renderAll === "function") window.renderAll();
        }
      }

      if (variant) {
        currentVariant = variant;
        if (typeof window.renderPosterContent === "function") window.renderPosterContent();
      }
    } catch (error) { /* 页面尚未初始化 */ }
  }

  function applyMusic() {
    try {
      if (style) {
        var index = STYLES.findIndex(function (item) { return item.id === style; });
        if (index >= 0) {
          state.style = style;
          var chip = document.getElementById("styleBar").children[index];
          if (chip) chip.click();
        }
      }

      if (rawRatio) {
        var ratioButton = document.querySelector('#ratioGroup [data-ratio="' + ratioForPage() + '"]');
        if (ratioButton) ratioButton.click();
        else state.ratio = ratioForPage();
      }

      if (count) {
        var countButton = document.querySelector('#scaleGroup [data-count="' + count + '"]');
        if (countButton) countButton.click();
        else state.count = count;
      }

      if (typeof window.renderPoster === "function") window.renderPoster();
    } catch (error) { /* 页面尚未初始化 */ }
  }

  function apply() {
    if (applied) return;
    applied = true;

    if (page === "ranking") applyRanking();
    else if (page === "films") applyFilms();
    else if (page === "books") applyBooks();
    else if (page === "list") applyList();
    else if (page === "music") applyMusic();

    document.documentElement.setAttribute("data-template-booted", "1");
    document.documentElement.setAttribute("data-template-style", style);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: "template-preview-ready",
        page: page,
        style: style,
        variant: variant,
        count: count || null,
        ratio: rawRatio
      }, "*");
    }
  }

  function schedule() {
    window.setTimeout(apply, 120);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", schedule, { once: true });
  } else {
    schedule();
  }
  window.addEventListener("load", schedule, { once: true });
})();
