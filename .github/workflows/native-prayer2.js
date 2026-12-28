
(function(){
 function cap(){return window.Capacitor||null}
 function plugin(name){var c=cap();return c&&c.Plugins?c.Plugins[name]:null}
 function isNative(){
   var c=cap(); if(!c) return false;
   try{ if(typeof c.isNativePlatform==='function' && c.isNativePlatform()) return true; }catch(e){}
   try{ if(typeof c.getPlatform==='function' && c.getPlatform()!=='web') return true; }catch(e){}
   return !!plugin('LocalNotifications');
 }
 async function requestPermission(){
   var LN=plugin('LocalNotifications');
   if(!LN) throw new Error('تنبيهات الأندرويد غير جاهزة داخل التطبيق.');
   var r=await LN.requestPermissions();
   if(r && r.display && r.display!=='granted') throw new Error('لازم تضغطي سماح للإشعارات.');
   try{
    await LN.createChannel({id:'prayer_adhan2',name:'تنبيهات الصلاة - أذان',importance:5,visibility:1,vibration:true,sound:'adhan'});
    await LN.createChannel({id:'prayer_tone',name:'تنبيهات الصلاة - تنبيه',importance:5,visibility:1,vibration:true});
    await LN.createChannel({id:'prayer_silent',name:'تنبيهات الصلاة - بدون صوت',importance:3,visibility:1,vibration:false});
   }catch(e){}
   return r;
 }
 var NAMES={Fajr:'الفجر',Sunrise:'الشروق',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
 async function scheduleDays(days,prefs){
   prefs=prefs||{};
   var LN=plugin('LocalNotifications');
   if(!LN) return {scheduled:0};
   try{
     var pending=await LN.getPending();
     var old=(pending.notifications||[]).filter(function(n){return n.id>=1000&&n.id<2000});
     if(old.length) await LN.cancel({notifications:old.map(function(n){return{id:n.id}})});
   }catch(e){}
   if(!days||!days.length||!prefs.enabled) return {scheduled:0};
   await requestPermission();
   var list=[],id=1000,now=new Date();
   days.forEach(function(day){
     Object.keys(NAMES).forEach(function(key){
       if(prefs[key]===false) return;
       var t=day.timings&&day.timings[key]; if(!t) return;
       var m=String(t).match(/(\d{1,2}):(\d{2})/); if(!m) return;
       var parts=String(day.date).split('-').map(Number);
       var when=new Date(parts[0],parts[1]-1,parts[2],Number(m[1]),Number(m[2]),0);
       if(when<=now) return;
       list.push({id:id++,title:'حان وقت صلاة '+NAMES[key],body:'حان الآن وقت صلاة '+NAMES[key],channelId:(function(v){v=String(v||'adhan');if(/بدون|none|silent/i.test(v))return'prayer_silent';if(/تنبيه|tone|1|2|3/i.test(v))return'prayer_tone';return'prayer_adhan2'})(prefs.sound||prefs.tone||prefs.audio),schedule:{at:when,allowWhileIdle:true},sound:'adhan.wav',extra:{prayer:key}});
     });
   });
   if(list.length) await LN.schedule({notifications:list});
   return {scheduled:list.length};
 }
 async function scheduleTest(sound){
   await requestPermission();
   var LN=plugin('LocalNotifications');
   await LN.schedule({notifications:[{id:999,title:'تنبيه تجريبي',body:'هيك رح يوصلك تنبيه الصلاة',channelId:'prayer_adhan2',sound:'adhan.wav',schedule:{at:new Date(Date.now()+3000),allowWhileIdle:true}}]});
 }
 async function getCurrentPosition(){
   var G=plugin('Geolocation');
   if(G){
     try{await G.requestPermissions();}catch(e){}
     var p=await G.getCurrentPosition({enableHighAccuracy:true,timeout:15000});
     return p;
   }
   return new Promise(function(res,rej){navigator.geolocation.getCurrentPosition(res,rej,{enableHighAccuracy:true,timeout:15000})});
 }
 window.NativePrayerNotifications={isNative:isNative,requestPermission:requestPermission,scheduleDays:scheduleDays,scheduleTest:scheduleTest,getCurrentPosition:getCurrentPosition};
})();
