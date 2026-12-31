// 只在玩家裝置讀取已知行程和玩家親自傳出的訊息。
window.MaydayNYChat = (() => {
  const {start,end,ids,plan,clean} = window.MaydayNewYear;
  const key = 'mayday_sim_chat_newyear_2027';
  const movieTitle = /5525|五月天.{0,8}[電电]影|(?:^|你[們们]|看|的|場|场|在|完|去|了)大[電电]影|[電电]影.{0,8}五月天/;
  const cancelled = /取消|不去了|不去看|不看|去不了|去不成|[沒没]去|[沒没]有去|[沒没]買到|[沒没]买到|不能去|改天|改到|明天才|臨時加班|临时加班/;
  function movie(room, group, events, id, visible, now) {
    const schedule = events.filter(e => e.date === '2026-12-31' && visible(e,'dm',id) && movieTitle.test(e.title) && !cancelled.test(e.title));
    let countdown = schedule.some(e => /跨年|倒[數数]/.test(e.title));
    let context = 0, status = '', switched = false;
    const messages = [group,room].flatMap(r => (r?.messages || []).filter(m =>
      m.from === 'me' && !m.recalled && !m.demo && m.ts >= start-86400000 && m.ts <= Math.min(start,now)
    )).sort((a,b) => a.ts-b.ts);
    for (const m of messages) {
      // 分句讀，避免「剛看完，你還沒睡嗎？」後半句推翻前半句。
      const parts = String(m.text || '').match(/[^，,。！!；;？?\n]+[？?]?/g) || [];
      for (const part of parts) {
        const t = part.replace(/\s+/g,'');
        const named = movieTitle.test(t);
        const recent = context && m.ts-context <= 2*3600000;
        if (!named && !recent && !schedule.length && !status) continue;
        if (/[嗎吗?？]|明晚|昨天|[後后]天|如果|假如|要是|可能|希望|好想(?:去|看)|朋友在看|同事在看/.test(t)) continue;
        const other = /(?:其他|[別别]的)(?:[電电]影|片)|(?:[別别]部|另一部|[別别]一部)(?:[電电]影|片)|(?:改|[換换])(?:去)?看/.test(t);
        if ((other && !named) || (cancelled.test(t) &&
            (named || /電影|电影|影票|退票|[場场]次|跨年/.test(t) ||
             /^(?:我|今晚|今天|結果|结果|後來|后来)*(?:取消了?|不去了?|去不了|去不成|不能去|[臨临][時时]加班(?:取消了?)?)[啦啊了]*$/.test(t)))) {
          status=''; context=0; countdown=false; switched=true; continue;
        }
        if (/明天|預告|预告|直播|[電电][視视]|球[賽赛]|[電电]影票.*[圖图]/.test(t)) { context=0; continue; }
        if (named) { context=m.ts; switched=false; }
        if (switched || (!named && !recent && !(schedule.length && /[電电]影|影[廳厅]|散[場场]/.test(t)))) continue;
        if (/跨年|倒[數数]/.test(t)) countdown=true;
        if (/(?:還沒|还没|[沒没]有|尚未|等我?|等到|要|快要?|準備|准备|打算|想去|再去).{0,8}(?:看完|散[場场]|[進进][場场]|[進进]影[廳厅]|到[電电]影院)|看完.{0,4}(?:再|的[話话])/.test(t)) continue;
        if (/看完了|[剛刚]看完|看完(?:了)?(?:五月天|5525|大?[電电]影).{0,5}了|散[場场]了|[剛刚]散[場场]/.test(t)) status='done';
        else if (m.ts >= start-4*3600000 && /正在看|我在看|已[經经]在看|[進进][場场](?:看.{1,18})?了|[進进]影[廳厅]了|[電电]影[開开]始了|我在[電电]影院|到[電电]影院了/.test(t) && !/想去|準備|准备|等一下|要去|[買买]票/.test(t)) status='watching';
      }
    }
    return {movie:status, countdown:!!status && countdown};
  }
  function greeted(room, now) {
    return room.messages.some(m => m.from==='them' && !m.recalled && !m.demo && !m.ny2027 &&
      m.ts>=start-60000 && m.ts<=Math.min(now,start+11*60000) && /新年快[樂乐]|happy new year/i.test(m.text));
  }
  function create(d) {
    let timer;
    function profiles(now) {
      const group=d.rooms.find(r=>r.id==='group_mayday');
      return clean(Object.fromEntries(ids.map(id=>{
        const room=d.rooms.find(r=>r.id===id);
        const relation=d.profile()?.relations?.[id];
        return [id,{relation:relation?.relation,nickname:relation?.nickname,
          ...movie(room,group,d.events(),id,d.visible,now),greeted:!!room && greeted(room,now)}];
      })));
    }
    function syncData() {
      const now=Date.now();
      if (now<start-86400000 || now>=start+11*60000 || !d.ready()) return;
      const state=d.state();
      const meta=state.saves.find(m=>m.id===state.activeId);
      if (!meta || meta.createdAt>=start) return;
      return profiles(now);
    }
    function wake(ms=0) {
      clearTimeout(timer);
      if (Date.now()<end) timer=setTimeout(tick,Math.max(0,ms));
    }
    function tick() {
      const now=Date.now();
      try {
        if (now>=end) { localStorage.removeItem(key); return; }
        if (!d.ready()) { wake(5000); return; }
        const {activeId,saves}=d.state();
        const meta=saves.find(s=>s.id===activeId);
        if (!meta || !d.canWrite()) return;
        if (now<start) {
          localStorage.setItem(key,JSON.stringify({id:activeId}));
          wake(Math.min(start-now, 86400000));
          return;
        }
        if (meta.createdAt>=start) return;
        const lock=JSON.parse(localStorage.getItem(key)||'null') || {id:activeId};
        if (lock.id!==activeId || lock.complete) return;
        if (!lock.profiles) {
          lock.profiles=profiles(now);
          localStorage.setItem(key,JSON.stringify(lock));
        }
        const changed=[];
        let next=end;
        for (const batch of plan(activeId,lock.profiles)) {
          const room=d.rooms.find(r=>r.id===batch.roomId);
          if (!room || room.newYear2027==='done') continue;
          const cursor=Number(room.newYear2027)||0;
          if (!cursor && (greeted(room,now) || room.receivedIds?.some(k=>typeof k==='string' && k.startsWith('pending:'+batch.id+':')))) {
            room.newYear2027='done';
            changed.push({room});
            continue;
          }
          let count=cursor;
          for (const b of batch.bubbles.slice(cursor)) {
            if (b.ts>now) {next=Math.min(next,b.ts); break;}
            const time=d.time(new Date(b.ts));
            const m={from:'them',text:b.text,ts:b.ts,time,ny2027:true};
            const idx=room.messages.findIndex(old=>old.ts>b.ts);
            if (idx<0) {
              room.messages.push(m);
              room.preview=m.text; room.time=time;
              room.lastActivityAt=Math.max(room.lastActivityAt||0,m.ts);
            } else room.messages.splice(idx,0,m);
            room.unread=d.viewing(room.id)?0:(Number(room.unread)||0)+1;
            count++;
          }
          if (count!==cursor) {
            room.newYear2027=count===batch.bubbles.length?'done':count;
            changed.push({room,preview:!cursor && now-batch.ts<30000 ? batch.bubbles[0].text : ''});
          }
        }
        if (changed.length && !d.save()) { wake(5000); return; }
        if (next===end && ids.every(id=>d.rooms.find(r=>r.id===id)?.newYear2027==='done')) {
          localStorage.setItem(key,JSON.stringify({id:activeId,complete:true}));
        }
        if (changed.length) d.refresh(changed);
        wake(next-now);
      } catch (e) { console.warn('跨年私訊暫緩',e.name); wake(30000); }
    }
    return {wake,tick,syncData};
  }
  return {create,key,movie};
})();
