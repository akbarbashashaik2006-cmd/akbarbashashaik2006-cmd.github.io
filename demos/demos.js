/* Demo videos: opens the player from a project card, or from a link such as /?demo=medical */
(function () {
  'use strict';
  var GH = 'https://github.com/akbarbashashaik2006-cmd/';
  var DEMOS = {
    medical: {
      title: 'An AI that reads a chest X-ray, and shows its reasons',
      text: 'It looks for signs of pneumonia, marks where they are, and drafts a report with guideline sources. A second agent checks the report, and a doctor makes the final decision.',
      facts: [['92.2%', 'of pneumonia cases caught (71.3% specificity)'], ['4,003', 'test patients kept out of training'], ['0.908', 'AUC for pneumonia screening']],
      note: 'Team project, Himshikhar 2026. Not a medical device.', repo: 'medical-imaging-diagnosis-'
    },
    anomaly: {
      title: 'One photo in. The defect, the cause and the next step out.',
      text: 'Six AI agents work in order: find the defect, name it, look up similar past cases, rank the likely causes, suggest an action and write the report.',
      facts: [['89%', 'of defects found, tested on 582 unseen photos'], ['94%', 'of good parts passed'], ['36', 'product types'], ['6', 'AI agents']],
      note: 'Runs on a laptop.', repo: 'anomaly-vision-rca'
    },
    food: {
      title: 'Know what is really inside your food',
      text: 'Enter a barcode and get a clear score out of 100, with the reason for every lost point. It checks each product against your allergies and compares two products line by line.',
      facts: [['0–100', 'health score, fully explained'], ['~100', 'additives explained in plain English'], ['Allergy', 'warnings for each profile']],
      note: 'Product data: Open Food Facts. Not medical advice.', repo: 'food-label-detective-agent'
    },
    copilot: {
      title: 'A code reviewer that finds security problems before release',
      text: 'Paste a pull request link. Fixed rules, a package check and an AI model on your own computer study every changed file, explain each problem and suggest a fix.',
      facts: [['5 of 5', 'planted bugs found in this demo'], ['Local', 'AI model, no cloud AI needed'], ['Ask', 'a question about any finding']],
      note: 'Example pull request made for this demo.', repo: 'code-review-copilot'
    }
  };
  var dlg = document.getElementById('demo-dialog');
  if (!dlg || !dlg.showModal) return;
  var video = dlg.querySelector('video');
  function el(q) { return dlg.querySelector(q); }
  function open(key, play) {
    var d = DEMOS[key];
    if (!d || dlg.open) return;
    el('.demo-dialog__title').textContent = d.title;
    el('.demo-dialog__text').textContent = d.text;
    var ul = el('.demo-dialog__facts'); ul.textContent = '';
    d.facts.forEach(function (f) {
      var li = document.createElement('li'), b = document.createElement('b');
      b.textContent = f[0]; li.append(b, ' ' + f[1]); ul.appendChild(li);
    });
    el('.demo-dialog__note').textContent = d.note + ' AI voice: ElevenLabs.';
    el('.demo-dialog__repo').href = GH + d.repo;
    video.poster = 'demos/' + key + '.jpg';
    video.src = 'demos/' + key + '.mp4';
    dlg.showModal();
    dlg.scrollTop = 0;
    if (play) { var p = video.play(); if (p) p.catch(function () {}); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-demo]');
    if (t) { e.preventDefault(); open(t.getAttribute('data-demo'), true); }
  });
  el('.demo-dialog__close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', function () { video.pause(); video.removeAttribute('src'); video.load(); });
  /* keep the page's smooth scrolling from moving behind the player */
  dlg.addEventListener('wheel', function (e) { e.stopPropagation(); }, { passive: true });
  var want = new URLSearchParams(location.search).get('demo');
  if (want && Object.prototype.hasOwnProperty.call(DEMOS, want)) open(want, false);
})();
