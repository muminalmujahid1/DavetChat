/*
 * APVILO ইনস্টল কাউন্টার (প্রতিটি অ্যাপের ভেতরে বসবে)
 *
 * ব্যবহার: অ্যাপের index.html-এর </body>-এর আগে:
 *   <script src="apvilo-tracker.js" data-app="mumin-ai"></script>
 *
 * data-app হলো অ্যাপের আইডি, স্টোরের app.js-এর `id`-এর সাথে হুবহু মিলতে হবে।
 * প্রথমবার অ্যাপ খুললে একবারই গোনা হয়। কোনো ব্যক্তিগত তথ্য নেওয়া হয় না,
 * শুধু একটা র‍্যান্ডম ID।
 */
(function () {
  var script = document.currentScript;
  var APP_ID = (script && script.getAttribute('data-app')) || window.APVILO_APP_ID;
  if (!APP_ID) return;

  var FIREBASE_CONFIG = {
    apiKey: "AIzaSyBordBjv2FqihN2fGmF7oaDUDvHO0r3Gz4",
    authDomain: "apvilo.firebaseapp.com",
    projectId: "apvilo",
    storageBucket: "apvilo.firebasestorage.app",
    messagingSenderId: "866481299292",
    appId: "1:866481299292:web:888128d32ea3c50d476b99"
  };
  var SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function makeId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var s = '';
    for (var i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
    return s;
  }

  function detectSource() {
    try {
      if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) return 'apk';
      if (window.matchMedia && matchMedia('(display-mode: standalone)').matches) return 'pwa';
    } catch (e) {}
    return 'web';
  }

  async function track() {
    var doneKey = 'apvilo_counted_' + APP_ID;
    if (get(doneKey)) return;

    var uid = get('apvilo_uid');
    if (!uid) { uid = makeId(); set('apvilo_uid', uid); }
    var installId = APP_ID + '__' + uid;

    try {
      var appMod = await import(SDK + 'firebase-app.js');
      var fsMod = await import(SDK + 'firebase-firestore.js');
      var app = appMod.initializeApp(FIREBASE_CONFIG, 'apvilo-tracker-' + APP_ID);
      var db = fsMod.getFirestore(app);

      var batch = fsMod.writeBatch(db);
      batch.set(fsMod.doc(db, 'installs', installId), {
        appId: APP_ID,
        source: detectSource(),
        createdAt: fsMod.serverTimestamp()
      });
      batch.set(fsMod.doc(db, 'apps', APP_ID), {
        installs: fsMod.increment(1),
        lastInstallId: installId
      }, { merge: true });
      await batch.commit();
      set(doneKey, '1');
    } catch (e) {
      // আগেই গোনা হয়ে গেছে (রেকর্ড আছে) → আর চেষ্টা নয়
      if (e && e.code === 'permission-denied') set(doneKey, '1');
      // ইন্টারনেট না থাকলে পরের বার খুললে আবার চেষ্টা হবে
    }
  }

  if (document.readyState === 'complete') track();
  else window.addEventListener('load', track);
})();
