/* Prayer-time reminders for the Android app (runs only inside Capacitor). */
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var LN = C.Plugins && C.Plugins.LocalNotifications;
  if (!LN) return;
  var NAMES = [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];

  function loc() { try { return JSON.parse(localStorage.getItem('birPrayerLocation') || '{}'); } catch (e) { return {}; } }

  function url(y, m, s) {
    var b = 'https://api.aladhan.com/v1/';
    if (s.lat != null && s.lon != null) return b + 'calendar/' + y + '/' + m + '?latitude=' + s.lat + '&longitude=' + s.lon;
    var city = s.city || 'Amman', country = s.country || 'Jordan';
    var jo = country.toLowerCase() === 'jordan' || country === 'الأردن';
    return b + 'calendarByCity/' + y + '/' + m + '?city=' + encodeURIComponent(city) + '&country=' + encodeURIComponent(country) + (jo ? '&method=23' : '');
  }

  async function month(y, m, s) {
    var r = await fetch(url(y, m, s));
    var j = await r.json();
    if (j.code !== 200) throw new Error('aladhan');
    return j.data;
  }

  async function run(force) {
    try {
      var s = loc(), sig = JSON.stringify(s) + new Date().toDateString();
      if (!force && localStorage.getItem('birNotifSig') === sig) return;

      var perm = await LN.checkPermissions();
      if (perm.display !== 'granted') perm = await LN.requestPermissions();
      if (perm.display !== 'granted') return;

      var now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
      var days = (await month(y, m, s)).concat(await month(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, s));
      var limit = now.getTime() + 7 * 864e5, list = [];

      days.forEach(function (d) {
        var p = d.date.gregorian.date.split('-'); /* DD-MM-YYYY */
        NAMES.forEach(function (n) {
          var hm = String(d.timings[n[0]] || '').match(/(\d{1,2}):(\d{2})/);
          if (!hm) return;
          var t = new Date(+p[2], +p[1] - 1, +p[0], +hm[1], +hm[2]);
          if (t > now && t.getTime() < limit) list.push({ t: t, name: n[1] });
        });
      });
      list.sort(function (a, b) { return a.t - b.t; });

      try { await LN.createChannel({ id: 'prayer', name: 'مواقيت الصلاة', importance: 4, visibility: 1 }); } catch (e) {}
      var pend = await LN.getPending();
      if (pend.notifications && pend.notifications.length) await LN.cancel({ notifications: pend.notifications });

      await LN.schedule({
        notifications: list.map(function (x, i) {
          return {
            id: i + 1,
            title: 'حان الآن موعد صلاة ' + x.name,
            body: 'تقبّل الله طاعتكم 🤍',
            channelId: 'prayer',
            schedule: { at: x.t, allowWhileIdle: true }
          };
        })
      });
      localStorage.setItem('birNotifSig', sig);
    } catch (e) { /* offline or API error: try again next time the app opens */ }
  }

  window.addEventListener('load', function () { setTimeout(run, 3000); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) run(false); });
})();
