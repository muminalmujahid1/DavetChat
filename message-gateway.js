/*!
 * Message Gateway connector — put this ONE file in any app's repo.
 *
 * 1) Set GATEWAY_URL below once (your Cloudflare Worker address).
 * 2) Add one line to the app's index.html:
 *      <script src="message-gateway.js" data-name="DavetChat"></script>
 *    (data-name = the name shown in the SMS. Optional data-app="davetchat" sets the folder name;
 *     otherwise the repo name is used, e.g. muminalmujahid1.github.io/mumin-messenger -> "mumin-messenger")
 * 3) Open the verification popup wherever you need it:
 *      MessageGateway.verify().then(function (r) { if (r) console.log('Verified', r.phone); });
 *    or just give any button the attribute  data-mg-verify  and it opens the popup on click.
 *
 * As soon as the page loads, the app connects to the gateway and gets its own folder there.
 */
(function () {
  'use strict';

  var GATEWAY_URL = 'https://message-gateway.muminalmujaahid.workers.dev'; // <- change once

  var script = document.currentScript || document.querySelector('script[src*="message-gateway"]');
  var ds = (script && script.dataset) || {};
  if (ds.gateway) GATEWAY_URL = ds.gateway;
  GATEWAY_URL = GATEWAY_URL.replace(/\/+$/, '');

  function detectApp() {
    if (ds.app) return ds.app;
    var host = location.hostname || '', parts = (location.pathname || '').split('/').filter(Boolean);
    if (/\.github\.io$/i.test(host) && parts.length && parts[0].indexOf('.') === -1) return parts[0]; // project page -> repo name
    if (/\.github\.io$/i.test(host)) return host.split('.')[0];
    return host.replace(/^www\./, '').split('.')[0] || 'app';
  }
  var APP = String(detectApp()).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'app';
  var NAME = ds.name || document.title || APP;
  var STORE = 'mg_verified_' + APP;

  function post(path, data) {
    return fetch(GATEWAY_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data || {}),
    }).then(function (r) {
      return r.json().catch(function () {
        return {
          ok: false,
          error: r.ok ? 'bad_json' : 'http_' + r.status,
          message: r.ok
            ? 'সার্ভার থেকে সঠিক তথ্য পাওয়া যায়নি, আবার চেষ্টা করুন'
            : 'সার্ভারে সাময়িক সমস্যা হয়েছে (' + r.status + ')। আবার চেষ্টা করুন',
        };
      }).then(function (payload) {
        if (!r.ok && payload && payload.ok === undefined) {
          payload.ok = false;
        }
        if (!r.ok && payload && !payload.message) {
          payload.message = 'সার্ভারে সাময়িক সমস্যা হয়েছে (' + r.status + ')। আবার চেষ্টা করুন';
        }
        return payload;
      });
    }, function () {
      var offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      return {
        ok: false,
        error: offline ? 'offline' : 'network',
        message: offline
          ? 'ডিভাইসে ইন্টারনেট সংযোগ নেই। ওয়াই-ফাই বা মোবাইল ডেটা চালু করে আবার চেষ্টা করুন'
          : 'সার্ভারের সাথে সংযোগ করা যাচ্ছে না। ইন্টারনেট সংযোগ বা নেটওয়ার্ক চেক করে আবার চেষ্টা করুন',
      };
    });
  }

  function requestOtp(phone) {
    return post('/api/otp/request', { app: APP, name: NAME, phone: phone });
  }

  function verifyOtp(phone, code) {
    return post('/api/otp/verify', { app: APP, phone: phone, code: code }).then(function (r) {
      if (r && r.ok && r.verified) {
        try { localStorage.setItem(STORE, JSON.stringify({ phone: r.phone, token: r.token, at: Date.now() })); } catch (e) {}
        try { window.dispatchEvent(new CustomEvent('mg:verified', { detail: r })); } catch (e) {}
      }
      return r;
    });
  }

  function getVerified() {
    try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { return null; }
  }
  function clearVerified() { try { localStorage.removeItem(STORE); } catch (e) {} }
  function checkToken(token) { return post('/api/token/check', { token: token }); }

  /* ---------- ready-made popup ---------- */

  var CSS = '' +
    ':host{all:initial}' +
    '.ov{position:fixed;inset:0;z-index:2147483000;background:rgba(8,12,16,.55);display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.45 system-ui,-apple-system,"Noto Sans Bengali",sans-serif;animation:f .15s ease-out}' +
    '@keyframes f{from{opacity:0}}' +
    '.box{width:100%;max-width:360px;background:#fff;color:#16202a;border-radius:18px;padding:22px 20px 18px;box-shadow:0 20px 60px rgba(0,0,0,.3);position:relative}' +
    'h2{margin:0 0 4px;font-size:19px}p{margin:0 0 16px;color:#5c6975;font-size:14px}' +
    'label{display:block;font-size:13px;color:#5c6975;margin-bottom:6px}' +
    'input{box-sizing:border-box;width:100%;font:inherit;font-size:17px;padding:12px 13px;border:1.5px solid #d5dce2;border-radius:12px;outline:none;color:#16202a;background:#fff}' +
    'input:focus{border-color:#1f9d6e}input.code{text-align:center;letter-spacing:10px;font-size:24px;font-weight:600}' +
    'button{box-sizing:border-box;width:100%;font:inherit;font-weight:600;border:0;border-radius:12px;padding:12px;margin-top:12px;background:#1f9d6e;color:#fff;cursor:pointer}' +
    'button:disabled{opacity:.5;cursor:default}button.link{background:none;color:#1f9d6e;padding:6px;margin-top:6px;font-weight:500}' +
    '.x{position:absolute;top:10px;right:10px;width:32px;height:32px;margin:0;padding:0;border-radius:50%;background:#f0f3f5;color:#5c6975;font-size:18px;line-height:32px}' +
    '.err{color:#c93c3c;font-size:13.5px;min-height:19px;margin-top:8px}.ok{text-align:center;padding:10px 0}.ok b{display:block;font-size:42px;color:#1f9d6e}';

  function verify(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var host = document.createElement('div');
      var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
      (document.body || document.documentElement).appendChild(host);
      var phone = '', tick = null;

      function close(result) {
        clearInterval(tick);
        if (host.parentNode) host.parentNode.removeChild(host);
        if (result && opts.onVerified) opts.onVerified(result);
        if (!result && opts.onCancel) opts.onCancel();
        resolve(result || null);
      }
      function render(html) {
        root.innerHTML = '<style>' + CSS + '</style><div class="ov"><div class="box"><button class="x" aria-label="বন্ধ">×</button>' + html + '</div></div>';
        root.querySelector('.x').onclick = function () { close(null); };
      }
      function $(s) { return root.querySelector(s); }

      function stepPhone(msg) {
        render('<h2>নাম্বার ভেরিফাই করুন</h2><p>আপনার মোবাইল নাম্বারে একটা ৬ সংখ্যার কোড SMS করে পাঠানো হবে।</p>' +
          '<label>মোবাইল নাম্বার</label><input id="ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX">' +
          '<div class="err">' + (msg || '') + '</div><button id="send">কোড পাঠান</button>');
        var input = $('#ph'), btn = $('#send');
        input.value = phone || opts.phone || '';
        setTimeout(function () { if (input && input.focus) input.focus(); }, 50);
        function go() {
          if (btn.disabled) return;
          var v = input.value.trim();
          if (v.replace(/\D/g, '').length < 8) { $('.err').textContent = 'সঠিক মোবাইল নাম্বার দিন'; return; }
          btn.disabled = true; btn.textContent = 'পাঠানো হচ্ছে…'; $('.err').textContent = '';
          requestOtp(v).then(function (r) {
            if (r && r.ok) { phone = r.phone || v; stepCode(r.resend_after || 60); }
            else if (r && r.error === 'too_soon' && r.retry_after) { phone = v; stepCode(r.retry_after, r.message); }
            else { btn.disabled = false; btn.textContent = 'কোড পাঠান'; $('.err').textContent = (r && r.message) || 'কোড পাঠানো যায়নি'; }
          });
        }
        btn.onclick = go;
        input.onkeydown = function (e) { if (e.key === 'Enter') go(); };
      }

      function stepCode(wait, msg) {
        render('<h2>কোডটি লিখুন</h2><p><b>' + String(phone || '').replace(/[<>&]/g, '') + '</b> নাম্বারে SMS এ যাওয়া ৬ সংখ্যার কোডটি দিন। SMS আসতে এক-দুই মিনিট লাগতে পারে।</p>' +
          '<input id="cd" class="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••">' +
          '<div class="err">' + (msg || '') + '</div><button id="ok">যাচাই করুন</button>' +
          '<button class="link" id="again" disabled></button><button class="link" id="change">নাম্বার বদলান</button>');
        var input = $('#cd'), btn = $('#ok'), again = $('#again'), left = Number(wait) || 60, busy = false;
        setTimeout(function () { if (input && input.focus) input.focus(); }, 50);
        function count() {
          if (left > 0) { again.disabled = true; again.textContent = left + ' সেকেন্ড পরে আবার কোড চাইতে পারবেন'; left--; }
          else { again.disabled = false; again.textContent = 'আবার কোড পাঠান'; clearInterval(tick); }
        }
        clearInterval(tick); count(); tick = setInterval(count, 1000);
        function go() {
          var c = input.value.replace(/\D/g, '');
          if (busy) return;
          if (c.length !== 6) { $('.err').textContent = '৬ সংখ্যার কোডটি দিন'; return; }
          busy = true; btn.disabled = true; btn.textContent = 'যাচাই হচ্ছে…'; $('.err').textContent = '';
          verifyOtp(phone, c).then(function (r) {
            if (r && r.ok && r.verified) {
              clearInterval(tick);
              render('<div class="ok"><b>✓</b><h2>ভেরিফাই হয়েছে</h2><p>' + String(r.phone || phone) + '</p></div>');
              setTimeout(function () { close({ phone: r.phone || phone, token: r.token }); }, 900);
            } else {
              busy = false; btn.disabled = false; btn.textContent = 'যাচাই করুন'; $('.err').textContent = (r && r.message) || 'কোড মেলেনি';
              if (r && (r.error === 'expired' || r.error === 'locked')) { left = 0; count(); }
            }
          });
        }
        btn.onclick = go;
        input.oninput = function () { input.value = input.value.replace(/\D/g, '').slice(0, 6); if (input.value.length === 6) go(); };
        again.onclick = function () {
          again.disabled = true; again.textContent = 'পাঠানো হচ্ছে…';
          requestOtp(phone).then(function (r) {
            left = (r && r.ok) ? (r.resend_after || 60) : ((r && r.retry_after) || 60);
            $('.err').textContent = (r && r.ok) ? '' : ((r && r.message) || '');
            clearInterval(tick); count(); tick = setInterval(count, 1000);
          });
        };
        $('#change').onclick = function () { clearInterval(tick); stepPhone(); };
      }

      stepPhone();
    });
  }

  // Buttons with data-mg-verify open the popup automatically.
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('[data-mg-verify]');
    if (el) { e.preventDefault(); verify(); }
  });

  // Connect this app to the gateway (creates its folder on first load).
  post('/api/connect', { app: APP, name: NAME });

  window.MessageGateway = {
    app: APP, name: NAME, url: GATEWAY_URL,
    verify: verify, requestOtp: requestOtp, verifyOtp: verifyOtp,
    getVerified: getVerified, clearVerified: clearVerified, checkToken: checkToken,
  };
})();
