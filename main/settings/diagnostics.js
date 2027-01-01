/* 生成紀錄只讀本機資料。以生成為單位，分組只影響畫面。 */
(function () {
  'use strict';
  const d = window.MaydayDiagnostics;
  const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const el = id => document.getElementById('diag-' + id);
  const date = n => new Date(n - new Date(n).getTimezoneOffset()*60000).toISOString().slice(0,10);
  const time = n => new Date(n).toTimeString().slice(0,8);
  const dur = n => (Math.max(0,n)/1000).toFixed(1) + ' 秒';
  const elapsed = r => dur((r.state==='running'?Date.now():r.updated)-r.start);
  const num = v => typeof v==='number' ? v.toLocaleString('en-US') : v;
  const abnormal = r => r.marked || ['warn','error','stalled'].includes(d.status(r));
  const labels = {story:'主線',chat:'聊天室',voice:'語音生成',other:'其他 AI'};
  const icons = {story:'book',chat:'chatBubbles',voice:'mic',phone:'smartphone',memory:'layers',other:'wand'};
  const filterKind = r => {
    if (r.kind === 'phone') return 'chat';
    if (r.kind === 'memory') return r.source?.type === 'story' ? 'story' : 'chat';
    return labels[r.kind] ? r.kind : 'other';
  };
  const button = (a,t) => '<button type="button" class="btn'+(a==='export'?' btn-primary':'')+'" data-diag="'+a+'">'+esc(t)+'</button>';
  const block = (title,html) => '<details><summary>'+esc(title)+'</summary>'+html+'</details>';
  const dot = r => '<i class="dg-dot dg-'+d.status(r)+'" aria-hidden="true"></i>';
  const status = r => dot(r)+' '+esc(d.states[d.status(r)]);
  const selected = new Set(), types = new Set(), folds = new Map(), groupItems = new Map();
  let ctx, rows=[], active='', relation='', comparing=false, selecting=false, issues=false, generation=0;
  const sourceKey = s => s?.id && ['story','chat'].includes(s.type) ? s.type+':'+s.id : 'unknown';
  const sources=new Map(), current=new Set();
  let scope='current', sourceStamp='';
  function sourceName(r) {
    return sources.get(sourceKey(r.source))?.label || '未分類';
  }
  function inScope(r) {
    const key=sourceKey(r.source);
    return scope==='all' || (scope==='current' ? current.has(key) : scope===key);
  }
  function buildSources(list) {
    const chat=window.MaydayChatSaves?.getCachedState();
    const story=d.storySource(ctx), world=d.chatSource();
    const saves=ctx.state.saves || [];
    current.clear(); sources.clear();
    function add(source,live=false) {
      if(!source?.id) return;
      const key=sourceKey(source);
      if(live) current.add(key);
      if(!sources.has(key)) {
        const label=source.type==='story' && source.script && !source.name.includes(source.script) ?
          source.script+' · '+source.name : source.name;
        sources.set(key,{source,label});
      }
    }
    add(story,true);add(world,true);
    const slots=new Map(), numbers=new Map();
    const manuals=saves.filter(rec=>rec?.snapshot && !rec.isAuto)
      .sort((a,b)=>ctx.saveSlotOrder(a)-ctx.saveSlotOrder(b));
    for(const rec of manuals) {
      const source=d.storySource(ctx,rec);
      const number=(numbers.get(rec.scriptId)||0)+1;
      numbers.set(rec.scriptId,number);
      slots.set(sourceKey(source),number);
      add(source);
    }
    for(const rec of saves) if(rec?.snapshot && rec.isAuto) add(d.storySource(ctx,rec));
    if(chat?.ready) for(const slot of chat.saves) add(d.chatSlot(slot));
    for(const row of list) add(row.source);
    // 同名時用穩定的編號區分，避免切換後「目前」被重新排成第一個。
    const buckets=new Map();
    for(const [key,item] of sources) {
      const name=item.source.type+':'+item.label;
      if(!buckets.has(name)) buckets.set(name,[]);
      buckets.get(name).push(key);
    }
    for(const keys of buckets.values()) if(keys.length>1) {
      keys.sort().forEach((key,i)=>{
        const suffix=slots.has(key)?'存檔位 '+slots.get(key):String(i+1);
        sources.get(key).label+='（'+suffix+'）';
      });
    }
    if(!['all','current','unknown'].includes(scope) && !sources.has(scope)) scope='current';
    const counts=new Map();
    for(const r of list) {
      const key=sourceKey(r.source);
      counts.set(key,(counts.get(key)||0)+1);
    }
    const option=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
    const group=(type,label)=>{
      const items=[...sources].filter(([,s])=>s.source.type===type);
      return !items.length?'':'<optgroup label="'+label+'">'+items.map(([key,s])=>
        option(key,(current.has(key)?'目前 · ':'')+s.label+' · '+(counts.get(key)||0)+' 筆')).join('')+'</optgroup>';
    };
    const html=option('current','目前主線與聊天世界線')+option('all','全部存檔與世界線')+
      group('story','主線故事')+group('chat','聊天世界線')+option('unknown','未分類 · '+(counts.get('unknown')||0)+' 筆');
    const changed=sourceStamp!==html;
    if(changed) {el('source').innerHTML=html;sourceStamp=html;}
    el('source').value=scope;
    return changed;
  }
  function filtered() {
    const ref=rows.find(r=>r.id===relation);
    return rows.filter(r=>inScope(r) && (!ref || (sourceKey(ref.source)===sourceKey(r.source) &&
      (r.id===ref.id || (ref.group && r.group===ref.group) || (r.parent || r.id)===(ref.parent || ref.id)))) &&
      (!types.size || types.has(filterKind(r))) && (!issues || abnormal(r)));
  }
  function title(r) {
    if (r.kind==='story' && r.info.操作) return r.info.操作==='接續'?'主線劇情':'主線'+r.info.操作;
    if (r.kind==='chat' && !r.title.includes(' · ')) return r.title==='群聊'?'群聊訊息':r.title;
    return r.title;
  }
  function chatTarget(r) {
    if (r.info?.聊天室) return String(r.info.聊天室).trim();
    const t = String(r.title || '').trim();
    if (t.includes(' · ')) return t.split(' · ')[0].trim() || sourceName(r);
    if (t === '群聊') return '群聊';
    return sourceName(r);
  }
  function isPhoneRecord(r) {
    return r.kind === 'phone' || (r.kind === 'voice' && String(r.title || '').includes('通話語音'));
  }
  function groups(hits) {
    const map=new Map();
    const showWorld = scope === 'all';
    for(const r of hits) {
      const origin=sourceKey(r.source);
      const isStory = r.source?.type === 'story' || r.kind === 'story' || r.info?.回合 != null;
      let key, name, isCall=false, who='';
      if (isStory) {
        const round=r.kind==='story' && r.info.回合!=null;
        const part=round?'第 '+r.info.回合+' 回':date(r.start);
        key=JSON.stringify([origin,'story',part,origin==='unknown' && round?r.group:'']);
        name=sourceName(r)+(origin==='unknown' && r.info.劇本?' · '+r.info.劇本:'')+' · '+part;
      } else if (isPhoneRecord(r)) {
        isCall=true;
        who=chatTarget(r);
        const callId=r.parent || r.id;
        key=JSON.stringify([origin,'call',callId]);
        name=(showWorld && origin!=='unknown' ? sourceName(r)+' · ' : '')+who+' · 通話';
      } else if (r.kind==='voice' && String(r.title || '').includes('語音試聽')) {
        const day=date(r.start);
        key=JSON.stringify([origin,'voice-preview',day]);
        name='語音試聽 · '+day;
      } else if (r.source?.type === 'chat' || ['chat','voice','memory'].includes(r.kind)) {
        who=chatTarget(r);
        const day=date(r.start);
        key=JSON.stringify([origin,'chat',who,day]);
        name=(showWorld && origin!=='unknown' ? sourceName(r)+' · ' : '')+who+' · '+day;
      } else {
        const day=date(r.start);
        key=JSON.stringify([origin,'other',day]);
        name=sourceName(r)+' · '+day;
      }
      if(!map.has(key)) map.set(key,{key,name,isCall,items:[]});
      map.get(key).items.push(r);
    }
    const list=[...map.values()];
    for(const g of list) {
      if (g.isCall && g.items.length) {
        const started=Math.min(...g.items.map(x=>x.start));
        g.name+=' · '+date(started)+' '+time(started).slice(0,5);
      }
    }
    return list;
  }
  function notice(r) {
    if(d.status(r)==='stalled') return '疑似中斷 · '+r.steps.at(-1).label;
    if(r.state==='running') return r.steps.at(-1).label;
    if(r.state==='ok') return '';
    const code=Number(r.info.HTTP || r.summary?.match(/^HTTP (\d+)/)?.[1]);
    if (r.state==='error') {
      const text=r.private['伺服器錯誤原文'] || '';
      if(code===402 || /insufficient_quota|insufficient balance|餘額不足|余额不足|額度用完|额度用完/i.test(text)) return '服務額度不足，請檢查帳戶餘額。';
      if(code===429) return '請求過於頻繁或已達額度限制，請稍後再試。';
      if(code===401 || code===403) return '服務拒絕連線，請檢查金鑰與存取權限。';
      if(code===404) return '找不到服務，請檢查網址與模型名稱。';
      if(code===408 || code===504) return '服務回應逾時，請稍後再試。';
      if(code>=500) return '服務暫時無法回應，請稍後再試。';
      if(code>=400) return '服務未接受這次請求，請展開查看原因。';
    }
    return r.summary || d.states[d.status(r)];
  }
  function usage(info) {
    const a=info.輸入Token, b=info.輸出Token, c=info.快取Token;
    const real=[a!=null?'輸入 '+num(a):'',c!=null?'快取 '+num(c)+(a>0?' ('+Math.round(100*c/a)+'%)':''):'',
      b!=null?'輸出 '+num(b):''].filter(Boolean).join(' · ');
    if (real) return real;
    const ea=info.估算輸入Token, eb=info.估算輸出Token;
    const est=[ea!=null?'輸入 ~'+num(ea):'',eb!=null?'輸出 ~'+num(eb):''].filter(Boolean).join(' · ');
    if (est) return '估算 '+est+'（服務未回傳）';
    if (info.輸入字數!=null || info.回覆字數!=null) return '服務未回傳 Token';
    return '';
  }
  function metric(key,value) {
    if (typeof value==='boolean') return value?'是':'否';
    if (key==='思考耗時' || key==='思考串流間隔') return dur(value);
    return num(value);
  }
  function detail(r) {
    const info={來源:sourceName(r),...r.info}, raw=r.private;
    const keys=Object.keys(info).filter(k=>k!=='注入詞條' && k!=='世界書詞條數' && k!=='觸發世界書數');
    const data=keys.map(k=>'<dt>'+esc(k)+'</dt><dd>'+esc(metric(k,info[k]))+'</dd>').join('');
    const steps=r.steps.map((s,i)=>'<div><time>'+time(s.at)+'</time><span>'+esc(s.label)+'</span><small>'+
      (i+1<r.steps.length?dur(r.steps[i+1].at-s.at):r.state==='running'?'等待 '+dur(Date.now()-s.at):'')+'</small></div>').join('');
    const order=['玩家輸入','本次輸入','告訴 AI','語音文字','服務回傳的思考欄位','AI 正式回覆原文','伺服器錯誤原文'];
    const names={'服務回傳的思考欄位':'服務回傳的思考內容','AI 正式回覆原文':'完整輸出','玩家輸入':'玩家輸入原文'};
    const texts=[...new Set([...order,...Object.keys(raw)])].filter(k=>raw[k]).map(k=>
      block((names[k]||k)+' · '+num(raw[k].length)+' 字','<pre>'+esc(raw[k])+'</pre>')).join('');
    const wbTitle=info.觸發世界書數!=null?'世界書 · 共 '+info.世界書詞條數+' 條（觸發 '+info.觸發世界書數+' 條）':'世界書 · '+info.世界書詞條數+' 條';
    const world=info.注入詞條?block(wbTitle,'<ul>'+info.注入詞條.split('\n').map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>'):
      (info.世界書詞條數===0?'<div class="hint">世界書 · 0 條</div>':'');
    const summary=info.正文區塊!=null?'<p>正文 '+info.正文區塊+' 區塊 · 視角 '+info.視角+' · 選項 '+info.選項+' 個</p>':'';
    const linked=r.group || rows.some(x=>x.id!==r.id && sourceKey(x.source)===sourceKey(r.source) && (x.parent||x.id)===(r.parent||r.id));
    return '<div class="dg-detail"><div class="dg-meta">'+status(r)+' · '+date(r.start)+' '+time(r.start)+' · '+esc(r.version)+'</div>'+
      (d.status(r)==='stalled'?'<p>超過兩分鐘未收到新進度，最後一步不一定是失敗原因。</p>':'')+
      summary+(info.思考耗時!=null?'<p>思考耗時 '+dur(info.思考耗時)+'</p>':info.思考串流間隔!=null?'<p>收到思考到開始正文 '+dur(info.思考串流間隔)+'</p>':'')+
      world+texts+block('生成資料','<dl>'+data+'</dl>')+block('程式處理過程','<div class="dg-timeline">'+steps+'</div>')+
      (comparing?'':(linked?'<div class="dg-actions">'+button('related',r.kind==='story'?'查看同回合':'查看關聯紀錄')+'</div>':'')+
        '<details'+(r.marked?' open':'')+'><summary>'+(r.marked?'編輯問題備註':'標記問題')+'</summary>'+
        '<textarea class="textarea" maxlength="500" rows="2" id="diag-note" aria-label="問題備註" placeholder="例如對話顯示在錯的一側">'+esc(r.note)+'</textarea>'+
        '<div class="dg-actions">'+button('mark',r.marked?'儲存備註':'標記問題')+(r.marked?button('unmark','取消標記'):'')+'</div></details>')+'</div>';
  }
  function item(r) {
    const open=r.id===active && !selecting;
    const msg=notice(r), stats=usage(r.info);
    const glyph=selecting?'<input type="checkbox" data-pick="'+esc(r.id)+'" aria-label="選取 '+esc(r.title)+'" '+(selected.has(r.id)?'checked':'')+'>':
      '<span class="dg-icon">'+ctx.icon(icons[r.kind])+'</span>';
    return '<div class="dg-item"><div class="dg-row">'+glyph+
      '<button type="button" data-open="'+esc(r.id)+'" aria-label="'+esc([r.title,d.states[d.status(r)],time(r.start)].join(' '))+'" '+
      (selecting?'aria-pressed="'+selected.has(r.id)+'"':'aria-expanded="'+open+'"')+'>'+
      '<span class="dg-name">'+dot(r)+'<b>'+esc(title(r))+'</b></span><time>'+date(r.start).slice(5).replace('-','/')+' '+time(r.start)+'</time>'+
      '<span class="dg-model">'+esc(r.info.模型 || (r.kind==='story'?r.info.角色:'') || d.kinds[r.kind])+'</span><small>'+elapsed(r)+'</small>'+
      (selecting?'':ctx.icon('chevronDown','dg-chevron'))+
      (stats?'<small class="dg-tokens">'+esc(stats)+'</small>':'')+
      (msg?'<span class="dg-msg dg-'+d.status(r)+'">'+esc(msg)+'</span>':'')+
      (r.marked?'<span class="dg-msg">⚑ '+esc(r.note || '已標記')+'</span>':'')+
      '</button></div>'+(open?detail(r):'')+'</div>';
  }
  function groupCard(g,i) {
    const count=g.items.filter(abnormal).length;
    const open=folds.has(g.key)?folds.get(g.key):i===0;
    const heading=esc(g.name).replace(/（存檔位 \d+）|第 \d+ 回|\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?/g,part=>'<span class="dg-keep">'+part+'</span>');
    const pick=selecting?'<label class="dg-group-pick"><input type="checkbox" data-pick-group="'+esc(g.key)+'" aria-label="選取整組 '+esc(g.name)+'"></label>':'';
    return '<section class="card dg-group"><div class="dg-group-head">'+pick+'<button type="button" data-group="'+esc(g.key)+'" aria-expanded="'+open+'">'+
      '<b>'+heading+'</b><small>'+g.items.length+' 次'+(count?' · <span>'+count+' 次異常</span>':'')+'</small>'+ctx.icon('chevronDown','dg-chevron')+
      '</button></div><div class="dg-entries"'+(open?'':' hidden')+'>'+g.items.map(item).join('')+'</div></section>';
  }
  function comparison() {
    const pair=rows.filter(r=>selected.has(r.id));
    const keys=[...new Set(pair.flatMap(r=>Object.keys(r.info)))].filter(k=>k!=='注入詞條'&&pair[0].info[k]!==pair[1].info[k]);
    const rowsHtml=['來源','狀態','耗時',...keys].map(k=>'<tr><th>'+esc(k)+'</th>'+pair.map(r=>'<td>'+
      (k==='來源'?esc(sourceName(r)):k==='狀態'?status(r):k==='耗時'?elapsed(r):r.info[k]==null?'—':esc(metric(k,r.info[k])))+'</td>').join('')+'</tr>').join('');
    return '<section class="card"><div class="card-title">兩次生成的差異</div><table><thead><tr><th>項目</th>'+
      pair.map(r=>'<th>'+time(r.start)+'</th>').join('')+'</tr></thead><tbody>'+rowsHtml+'</tbody></table></section>'+
      pair.map(r=>'<section class="card"><b>'+esc(r.title)+'</b>'+detail(r)+'</section>').join('');
  }
  function counts() {
    const n=selected.size;
    const hidden=n-filtered().filter(r=>selected.has(r.id)).length;
    el('count').textContent='已選 '+n+' 筆'+(hidden?'（含其他篩選的 '+hidden+' 筆）':'');
    for(const name of ['compare','delete','export','none']) el('selection').querySelector('[data-diag="'+name+'"]').disabled=name==='compare'?n!==2:!n;
    el('list').querySelectorAll('[data-pick]').forEach(x=>{
      x.checked=selected.has(x.dataset.pick);
      x.nextElementSibling.setAttribute('aria-pressed',String(x.checked));
    });
    el('list').querySelectorAll('[data-pick-group]').forEach(x=>{
      const ids=groupItems.get(x.dataset.pickGroup)||[];
      const picked=ids.filter(id=>selected.has(id)).length;
      x.checked=ids.length>0 && picked===ids.length;
      x.indeterminate=picked>0 && picked<ids.length;
    });
  }
  function show() {
    if(!el('list')) return;
    const hits=filtered();
    if (!hits.some(r=>r.id===active)) active='';
    el('mode').textContent=comparing?'返回':selecting?'完成':'選取';
    el('selection').hidden=!selecting || comparing;
    el('filters').hidden=comparing;
    el('scope').hidden=comparing;
    el('hint').hidden=comparing || selecting;
    el('prefs').hidden=comparing || selecting;
    el('notice').textContent=d.error();
    el('related').hidden=!relation || comparing;
    el('issues').textContent='異常 '+rows.filter(r=>inScope(r) && (!types.size || types.has(filterKind(r))) && abnormal(r)).length;
    el('filters').querySelectorAll('button').forEach(b=>{
      const on=b.dataset.kind?types.has(b.dataset.kind):b.id==='diag-issues'?issues:!issues&&!types.size&&!relation;
      b.classList.toggle('on',on);
      b.setAttribute('aria-pressed',String(on));
    });
    const grouped=comparing?[]:groups(hits);
    groupItems.clear();
    for(const g of grouped) groupItems.set(g.key,g.items.map(r=>r.id));
    el('list').innerHTML=comparing?comparison():grouped.map(groupCard).join('') ||
      '<div class="card dg-empty">'+(rows.length?(scope==='current'?'目前進度沒有符合的紀錄。可切換到「全部存檔與世界線」或「未分類」。':'沒有符合條件的生成紀錄。'):'尚無紀錄。下次生成時會自動記下處理步驟。')+'</div>';
    if(selecting && !comparing) counts();
  }
  async function refresh(auto=false) {
    const seq=++generation;
    const result=await d.list();
    if(!el('list') || seq!==generation || (auto && (comparing || selecting))) return;
    if(auto && active && (el('note')===document.activeElement || el('note')?.value!==el('note')?.defaultValue)) return;
    const next=result || [];
    const sourceChanged=buildSources(next);
    if(auto && !sourceChanged && next.length===rows.length && !d.error() && rows.every((r,i)=>r.id===next[i].id && r.updated===next[i].updated &&
      r.state!=='running' && r.marked===next[i].marked && r.note===next[i].note)) return;
    const opened=active?Array.from(el('list').querySelectorAll('.dg-detail details[open]')).map(node=>node.querySelector('summary').textContent):[];
    rows=next;
    for(const id of selected) if(!rows.some(r=>r.id===id)) selected.delete(id);
    if(!rows.some(r=>r.id===relation)) relation='';
    if(selected.size!==2) comparing=false;
    show();
    if(active && opened.length) el('list').querySelectorAll('.dg-detail details').forEach(node=>{if(opened.includes(node.querySelector('summary').textContent)) node.open=true;});
  }
  function reset() { types.clear(); issues=false; relation=''; active=''; folds.clear(); }
  function download() {
    const records=rows.filter(r=>selected.has(r.id)).map(({private:raw,allowDetail,session,resume,prefixCount,group,...r})=>({
      ...r, source:sources.get(sourceKey(r.source))?.source || null, sourceLabel:sourceName(r), state:d.status(r), private:raw
    }));
    if (!records.length) return;
    const hidden=records.length-filtered().filter(r=>selected.has(r.id)).length;
    const prompt=(hidden?'已選項目中有 '+hidden+' 筆在目前篩選以外。':'')+'匯出選取的 '+records.length+' 筆紀錄？檔案包含存檔或世界線名稱，以及這些紀錄已保存的玩家輸入、AI 回覆、語音文字及備註，可能涉及隱私。請確認後再分享。';
    if (!confirm(prompt)) return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify({exportedAt:new Date().toISOString(),records},null,2)],{type:'application/json'}));
    link.download='Mayday-generation-'+Date.now()+'.json';
    link.click(); setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  function toggle(id) {
    if(selected.has(id)) selected.delete(id); else selected.add(id);
    counts();
  }
  function toggleGroup(key) {
    const ids=groupItems.get(key)||[];
    if(!ids.length) return;
    const allPicked=ids.every(id=>selected.has(id));
    ids.forEach(id=>{if(allPicked) selected.delete(id); else selected.add(id);});
    counts();
  }
  async function click(e) {
    const b=e.target.closest('button');
    if(!b) return;
    const a=b.dataset.diag, id=b.dataset.open, k=b.dataset.kind, key=b.dataset.group;
    if (key) {
      const open=b.getAttribute('aria-expanded')!=='true';
      folds.set(key,open);
      b.setAttribute('aria-expanded',String(open));
      const entries=b.closest('.dg-group')?.querySelector('.dg-entries');
      if(entries) entries.hidden=!open;
      return;
    }
    if(k) {
      if(types.has(k)) types.delete(k); else types.add(k);
      active=''; folds.clear(); relation='';
    } else if(a==='issues') {issues=!issues; active=''; folds.clear(); relation='';}
    else if(a==='reset') reset();
    else if(id) {
      if(selecting) return toggle(id);
      const previous=el('list').querySelector('.dg-detail');
      if(previous) {
        previous.closest('.dg-item').querySelector('[data-open]').setAttribute('aria-expanded','false');
        previous.remove();
      }
      active=active===id?'':id;
      if(active) {
        folds.set(b.closest('.dg-group').querySelector('[data-group]').dataset.group,true);
        b.setAttribute('aria-expanded','true');
        b.closest('.dg-item').insertAdjacentHTML('beforeend',detail(rows.find(r=>r.id===active)));
        const main=b.closest('main');
        if(b.getBoundingClientRect().top<main.getBoundingClientRect().top) b.scrollIntoView({block:'start'});
      }
      return;
    } else if(a==='all') { filtered().forEach(r=>selected.add(r.id)); return counts(); }
    else if(a==='none') { selected.clear(); return counts(); }
    else if(a==='compare' && selected.size===2) { comparing=true; el('root').closest('main').scrollTop=0; }
    else if(a==='related') { const ref=active;reset();relation=ref;el('root').closest('main').scrollTop=0; }
    else if(a==='mark'||a==='unmark') {
      await d.mark(active,a==='mark',el('note').value);
      active=''; return refresh();
    } else if(a==='export') return download();
    else if(a==='delete') {
      if(!confirm('確定刪除選取的 '+selected.size+' 筆生成紀錄？刪除後無法復原。'))return;
      await d.clear([...selected]); selected.clear(); selecting=false; return refresh();
    } else return;
    show();
  }
  function mount() {
    const root=el('root');
    if(!root || root.dataset.ready) return;
    root.dataset.ready='1';
    root.innerHTML='<div id="diag-notice" role="status"></div>'+
      '<div id="diag-filters" aria-label="篩選生成紀錄"><button type="button" data-diag="reset" class="opt-pill">全部</button>'+
      '<button type="button" id="diag-issues" class="opt-pill" data-diag="issues">異常</button>'+
      Object.entries(labels).map(([k,v])=>'<button type="button" class="opt-pill" data-kind="'+k+'">'+v+'</button>').join('')+'</div>'+
      '<div id="diag-scope"><label for="diag-source">紀錄範圍</label><select id="diag-source" class="select" aria-label="存檔與聊天世界線"></select></div>'+
      '<div id="diag-related" hidden>只看關聯紀錄 '+button('reset','顯示全部')+'</div>'+
      '<p id="diag-hint" class="hint">紀錄只保存在這台裝置。無法確認來源的舊紀錄收在「未分類」。</p>'+
      '<section id="diag-selection" class="card" hidden><div class="row between"><span id="diag-count" aria-live="polite"></span>'+
      '<div class="dg-actions">'+button('all','全選結果')+button('none','取消選取')+'</div></div>'+
      '<div class="dg-actions">'+button('compare','比較兩筆')+button('delete','刪除所選')+button('export','匯出 JSON')+'</div></section>'+
      '<div id="diag-list">讀取中…</div>';
    el('source').onchange=e=>{scope=e.target.value;active='';relation='';folds.clear();show();};
    root.addEventListener('click',click);
    root.addEventListener('change',e=>{
      if(e.target.dataset.pick) toggle(e.target.dataset.pick);
      else if(e.target.dataset.pickGroup) toggleGroup(e.target.dataset.pickGroup);
    });
    el('mode').onclick=()=>{
      if(comparing){comparing=false;show();return;}
      selecting=!selecting; active=''; selected.clear(); show();
      if(!selecting) refresh();
    };
    el('clear').onclick=async()=>{
      if(!confirm('清除本機全部生成紀錄？已標記的項目也會移除，遊戲存檔不受影響。'))return;
      await d.clear();selected.clear();reset();refresh();
    };
    refresh();
    const timer=setInterval(()=>{
      if(!root.isConnected) {clearInterval(timer);return;}
      if(!document.hidden && !comparing && !selecting && (!active || rows.some(r=>r.id===active && r.state==='running'))) refresh(true);
    },5000);
  }
  window.renderDiagnostics = app => {
    ctx=app; generation++; scope='current';sourceStamp='';rows=[];reset(); selected.clear();selecting=false;comparing=false;
    setTimeout(mount,0);
    return '<div class="page-head">'+ctx.backButton('設定','settings-page',' data-page="menu"')+
      ctx.renderBookletTitle('生成紀錄','Generation Log',false)+'<button type="button" class="btn" id="diag-mode">選取</button></div>'+
      '<div class="dg-panel"><div id="diag-root"></div>'+
      '<details id="diag-prefs" class="card dg-prefs"><summary>紀錄保存與清除</summary>'+
      '<p class="hint">匯出包含所選原文與備註，請確認後再分享。異常包含生成失敗、內容異常、疑似中斷和手動標記。</p>'+
      '<p class="hint">各類依生成次數保留，已標記的紀錄另存。'+Object.entries(d.limits).map(([k,n])=>d.kinds[k]+' '+n+' 筆').join('、')+'。</p>'+
      '<button id="diag-clear" class="btn" type="button">清空生成紀錄</button></details></div>';
  };
})();
