(function () {
  'use strict';

  var root = document.documentElement;
  var themeButton = document.querySelector('[data-theme-toggle]');
  var themeQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function resolvedTheme() {
    var explicit = root.getAttribute('data-theme');
    if (explicit === 'light' || explicit === 'dark') return explicit;
    return themeQuery && themeQuery.matches ? 'dark' : 'light';
  }
  function updateThemeButton() {
    if (!themeButton) return;
    var next = resolvedTheme() === 'dark' ? 'light' : 'dark';
    themeButton.textContent = next === 'dark' ? 'Dark' : 'Light';
    themeButton.setAttribute('aria-label', 'Switch to ' + next + ' theme');
  }
  if (themeButton) {
    themeButton.addEventListener('click', function () {
      var next = resolvedTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try {
        window.localStorage.setItem('site-theme', next);
      } catch (error) {
        // The current page still changes theme when storage is unavailable.
      }
      updateThemeButton();
    });
    updateThemeButton();
    if (window.MutationObserver) {
      var themeObserver = new MutationObserver(updateThemeButton);
      themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (themeQuery) {
      if (typeof themeQuery.addEventListener === 'function') themeQuery.addEventListener('change', updateThemeButton);
      else if (typeof themeQuery.addListener === 'function') themeQuery.addListener(updateThemeButton);
    }
  }

  var menuButton = document.querySelector('[data-menu-toggle]');
  var navigation = document.getElementById('primary-nav');
  if (menuButton && navigation) {
    function closeMenu(returnFocus) {
      menuButton.setAttribute('aria-expanded', 'false');
      navigation.classList.remove('is-open');
      if (returnFocus) menuButton.focus();
    }
    menuButton.addEventListener('click', function () {
      var opening = menuButton.getAttribute('aria-expanded') !== 'true';
      menuButton.setAttribute('aria-expanded', String(opening));
      navigation.classList.toggle('is-open', opening);
    });
    navigation.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeMenu(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') closeMenu(true);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) closeMenu(false);
    });
  }

  var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var euroFormat = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });
  var readoutFormat = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  var readout = document.getElementById('readout') || document.querySelector('[data-case-readout]');
  var fallbackReadout = '€492,595 across 2025';
  var salesModel = null;

  // The About field uses the same monthly category values as the opening model.
  var patternField = document.querySelector('[data-sales-pattern]');
  var patternCaption = document.querySelector('[data-pattern-caption]');
  var patternResetTimer = null;
  function defaultPatternCaption() {
    return 'My sales model seen from above. Each tile is one month, and ' + (resolvedTheme() === 'dark' ? 'lighter' : 'darker') + ' means more revenue.';
  }
  function resetPatternCaption() {
    if (patternCaption) patternCaption.textContent = defaultPatternCaption();
  }
  function showPatternTile(tile) {
    if (!tile || !patternCaption) return;
    var monthIndex = Number(tile.getAttribute('data-month-index'));
    var categoryName = tile.getAttribute('data-category-name');
    var value = Number(tile.getAttribute('data-value'));
    patternCaption.textContent = categoryName + ', ' + (monthNames[monthIndex] || '') + ': ' + readoutFormat.format(value);
  }
  if (patternField && window.RETAIL && window.RETAIL.category) {
    var patternValues = [];
    window.RETAIL.category.forEach(function (category) {
      category.values.forEach(function (value) { patternValues.push(value); });
    });
    var patternMin = Math.min.apply(Math, patternValues);
    var patternMax = Math.max.apply(Math, patternValues);
    window.RETAIL.category.forEach(function (category, rowIndex) {
      category.values.forEach(function (value, monthIndex) {
        var tile = document.createElement('span');
        var level = (value - patternMin) / (patternMax - patternMin || 1);
        tile.className = 'sales-tile';
        tile.setAttribute('aria-hidden', 'true');
        tile.setAttribute('data-month-index', String(monthIndex));
        tile.setAttribute('data-category-name', category.name);
        tile.setAttribute('data-value', String(value));
        tile.style.setProperty('--tone-percent', (8 + level * 70).toFixed(1) + '%');
        tile.style.setProperty('--tone-color', rowIndex === 0 ? 'var(--accent)' : 'var(--ink)');
        patternField.appendChild(tile);
      });
    });
    resetPatternCaption();
    patternField.addEventListener('pointermove', function (event) {
      var tile = event.target.closest('.sales-tile');
      if (tile) showPatternTile(tile);
    });
    patternField.addEventListener('pointerleave', function (event) {
      if (event.pointerType === 'touch') return;
      window.clearTimeout(patternResetTimer);
      resetPatternCaption();
    });
    patternField.addEventListener('pointerdown', function (event) {
      if (event.pointerType !== 'touch') return;
      var tile = event.target.closest('.sales-tile');
      if (!tile) return;
      showPatternTile(tile);
      window.clearTimeout(patternResetTimer);
      patternResetTimer = window.setTimeout(resetPatternCaption, 3200);
    });
    if (themeButton) themeButton.addEventListener('click', resetPatternCaption);
    if (window.MutationObserver) {
      var patternThemeObserver = new MutationObserver(resetPatternCaption);
      patternThemeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (themeQuery) {
      if (typeof themeQuery.addEventListener === 'function') themeQuery.addEventListener('change', resetPatternCaption);
      else if (typeof themeQuery.addListener === 'function') themeQuery.addListener(resetPatternCaption);
    }
  }

  function reducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // Any chart on the home page opens larger; Previous and Next stay within its project.
  var chartData = Array.isArray(window.CHART_GALLERY) ? window.CHART_GALLERY : [];
  var chartButtons = Array.prototype.slice.call(document.querySelectorAll('[data-chart]'));
  var chartDialog = document.getElementById('chart-dialog');
  var dialogTitle = document.querySelector('[data-dialog-title]');
  var dialogProject = document.querySelector('[data-dialog-project]');
  var dialogImage = document.querySelector('[data-dialog-image]');
  var dialogNote = document.querySelector('[data-dialog-note]');
  var dialogLink = document.querySelector('[data-dialog-link]');
  var dialogPrevious = document.querySelector('[data-dialog-previous]');
  var dialogNext = document.querySelector('[data-dialog-next]');
  var dialogClose = document.querySelector('[data-dialog-close]');
  var currentCharts = [];
  var activeChartIndex = 0;
  var lastShownTrigger = null;
  var previousBodyOverflow = '';

  function setDialogChart(index) {
    activeChartIndex = (index + currentCharts.length) % currentCharts.length;
    var chart = currentCharts[activeChartIndex];
    // Some charts appear only in the larger view, so keep the last button that has one.
    chartButtons.forEach(function (button) {
      if (button.getAttribute('data-chart') === chart.src) lastShownTrigger = button;
    });
    dialogTitle.textContent = chart.title;
    dialogProject.textContent = chart.project + ', chart ' + (activeChartIndex + 1) + ' of ' + currentCharts.length;
    dialogImage.src = 'assets/projects/' + chart.src;
    dialogImage.alt = chart.alt;
    dialogImage.width = chart.width;
    dialogImage.height = chart.height;
    dialogNote.textContent = chart.note;
    dialogLink.href = chart.href;
  }
  // The larger view expands from the chart that was clicked.
  function growFrom(button) {
    if (reducedMotion() || !chartDialog.animate) return;
    var from = button.getBoundingClientRect();
    var to = chartDialog.getBoundingClientRect();
    if (!to.width || !to.height) return;
    var start = 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + from.width / to.width + ',' + from.height / to.height + ')';
    chartDialog.style.transformOrigin = '0 0';
    var growth = chartDialog.animate([{ transform: start, opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    // Never leave it small if the browser has paused animation frames.
    window.setTimeout(function () { growth.cancel(); }, 500);
  }
  if (chartDialog && chartData.length) {
    chartButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var source = button.getAttribute('data-chart');
        var chosen = chartData.filter(function (chart) { return chart.src === source; })[0];
        if (!chosen) return;
        currentCharts = chartData.filter(function (chart) { return chart.project === chosen.project; });
        setDialogChart(currentCharts.indexOf(chosen));
        previousBodyOverflow = document.body.style.overflow;
        chartDialog.showModal();
        growFrom(button);
        document.body.style.overflow = 'hidden';
      });
    });
    dialogPrevious.addEventListener('click', function () { setDialogChart(activeChartIndex - 1); });
    dialogNext.addEventListener('click', function () { setDialogChart(activeChartIndex + 1); });
    dialogClose.addEventListener('click', function () { chartDialog.close(); });
    chartDialog.addEventListener('click', function (event) {
      if (event.target === chartDialog) chartDialog.close();
    });
    chartDialog.addEventListener('close', function () {
      document.body.style.overflow = previousBodyOverflow;
      if (lastShownTrigger) lastShownTrigger.focus();
    });
    document.addEventListener('keydown', function (event) {
      if (!chartDialog.open) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setDialogChart(activeChartIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setDialogChart(activeChartIndex + 1);
      }
    });
  }

  var tableBody = document.querySelector('#category-data-table tbody');
  if (tableBody && window.RETAIL && window.RETAIL.category) {
    var tableHead = document.querySelector('#category-data-table thead tr');
    window.RETAIL.months.forEach(function (month) {
      var heading = document.createElement('th');
      heading.scope = 'col';
      heading.textContent = month;
      tableHead.appendChild(heading);
    });
    window.RETAIL.category.forEach(function (category) {
      var row = document.createElement('tr');
      var name = document.createElement('th');
      name.scope = 'row';
      name.textContent = category.name;
      row.appendChild(name);
      var total = document.createElement('td');
      total.textContent = euroFormat.format(category.total);
      row.appendChild(total);
      category.values.forEach(function (value) {
        var cell = document.createElement('td');
        cell.textContent = euroFormat.format(value);
        row.appendChild(cell);
      });
      tableBody.appendChild(row);
    });
  }

  var salesStage = document.querySelector('[data-sales-model]');
  if (salesStage && window.SalesModel && typeof window.SalesModel.mount === 'function') {
    try {
      salesModel = window.SalesModel.mount(salesStage, {
        data: window.RETAIL,
        onSelect: function (selection) {
          if (!readout) return;
          if (!selection) {
            readout.textContent = fallbackReadout;
            return;
          }
          var monthIndex = Number(selection.month);
          var month = monthNames[monthIndex] || selection.monthName;
          readout.textContent = selection.name + ', ' + month + ': ' + readoutFormat.format(selection.value);
        }
      });
    } catch (error) {
      salesModel = null;
    }
  }

  if (salesStage && !salesModel) {
    document.querySelectorAll('[data-model-hint]').forEach(function (hint) { hint.hidden = true; });
    document.querySelectorAll('[data-camera-control]').forEach(function (button) { button.disabled = true; });
  }

  var viewInputs = Array.prototype.slice.call(document.querySelectorAll('input[data-view]'));
  function setView(name) {
    viewInputs.forEach(function (input) { input.checked = input.value === name; });
    if (salesModel) salesModel.setView(name);
  }
  viewInputs.forEach(function (input) {
    input.addEventListener('change', function () {
      if (!input.checked) return;
      if (salesModel) salesModel.setView(input.value);
    });
  });
  document.querySelectorAll('[data-camera-control]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (salesModel) salesModel.setCamera(button.getAttribute('data-camera-control'));
    });
  });
  document.querySelectorAll('[data-reset-view]').forEach(function (button) {
    button.addEventListener('click', function () {
      setView('category');
      if (salesModel) {
        salesModel.clear();
        salesModel.setCamera('overview');
      } else if (readout) {
        readout.textContent = fallbackReadout;
      }
    });
  });

  var copyButton = document.querySelector('[data-copy-email]');
  var emailLink = document.querySelector('[data-email-address]');
  var copyStatus = document.querySelector('[data-copy-status]');
  if (copyButton && emailLink) {
    copyButton.addEventListener('click', function () {
      var email = emailLink.textContent.trim();
      function announce(success) {
        if (copyStatus) copyStatus.textContent = success ? 'Email address copied.' : 'Select and copy the email address above.';
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(email).then(function () { announce(true); }).catch(function () {
          selectEmail(); announce(document.execCommand('copy'));
        });
      } else {
        selectEmail(); announce(document.execCommand('copy'));
      }
      function selectEmail() {
        var range = document.createRange();
        range.selectNodeContents(emailLink);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    });
  }

  // Main project charts are drawn once most of the chart is on screen, and again
  // if the visitor scrolls right past one and comes back.
  var canObserve = 'IntersectionObserver' in window && !reducedMotion();
  if (canObserve) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var visual = entry.target;
        visual.isOnScreen = entry.isIntersecting && entry.intersectionRatio >= 0.7;
        if (!entry.isIntersecting) {
          visual.classList.remove('is-drawing');
          visual.classList.add('is-waiting');
        } else if (visual.isOnScreen) {
          drawChart(visual);
        }
      });
    }, { threshold: [0, 0.7] });
    var drawChart = function (visual) {
      var image = visual.querySelector('img');
      // Wait for the picture, so the drawing never plays over an empty frame.
      if (!image.complete || !visual.isOnScreen || !visual.classList.contains('is-waiting')) return;
      visual.classList.remove('is-waiting');
      visual.classList.add('is-drawing');
    };
    document.querySelectorAll('button.project-visual').forEach(function (visual) {
      visual.classList.add('is-waiting');
      ['load', 'error'].forEach(function (type) {
        visual.querySelector('img').addEventListener(type, function () { drawChart(visual); });
      });
      revealObserver.observe(visual);
    });
  }

  // KickVector: the ball follows the passing move, slowing as each player receives it.
  var pitch = document.querySelector('[data-pitch]');
  var pass = pitch && pitch.querySelector('[data-pass]');
  var ball = pitch && pitch.querySelector('[data-ball]');
  if (canObserve && pass && ball) {
    var stops = [[190, 446], [318, 330], [432, 408], [640, 150]];
    var legs = stops.slice(1).map(function (stop, index) {
      return Math.hypot(stop[0] - stops[index][0], stop[1] - stops[index][1]);
    });
    var passLength = legs.reduce(function (sum, leg) { return sum + leg; }, 0);
    var legTime = 700;
    var playing = false;
    var passTimer = null;
    var drawPass = function (elapsed) {
      var leg = Math.min(Math.floor(elapsed / legTime), legs.length - 1);
      var part = Math.min((elapsed - leg * legTime) / legTime, 1);
      var eased = 1 - Math.pow(1 - part, 3);
      var before = legs.slice(0, leg).reduce(function (sum, item) { return sum + item; }, 0);
      ball.setAttribute('cx', stops[leg][0] + (stops[leg + 1][0] - stops[leg][0]) * eased);
      ball.setAttribute('cy', stops[leg][1] + (stops[leg + 1][1] - stops[leg][1]) * eased);
      pass.style.strokeDasharray = '1 1';
      pass.style.strokeDashoffset = String(1 - (before + legs[leg] * eased) / passLength);
    };
    var finishPass = function () {
      drawPass(legTime * legs.length);
      pass.style.strokeDasharray = '';
      pass.style.strokeDashoffset = '';
      window.clearTimeout(passTimer);
      playing = false;
    };
    var playPass = function () {
      if (playing) return;
      playing = true;
      var started = performance.now();
      drawPass(0);
      window.requestAnimationFrame(function step(now) {
        if (!playing) return;
        var elapsed = Math.max(0, now - started);
        if (elapsed >= legTime * legs.length) { finishPass(); return; }
        drawPass(elapsed);
        window.requestAnimationFrame(step);
      });
      // Show the finished move even if the browser has paused animation frames.
      passTimer = window.setTimeout(function () { if (playing) finishPass(); }, legTime * legs.length + 400);
    };
    var passObserver = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      passObserver.disconnect();
      playPass();
    }, { threshold: 0.6 });
    passObserver.observe(pitch);
    pitch.addEventListener('pointerenter', playPass);
  }

  // End the headline animation even if the browser has paused animation frames.
  var headline = document.querySelector('.headline');
  if (headline) window.setTimeout(function () { headline.classList.add('settled'); }, 1700);
}());
