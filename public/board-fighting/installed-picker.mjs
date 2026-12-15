const stageNames = {
  "alubarna": "阿爾巴那",
  "amazon-lily": "亞馬遜百合",
  "arabasta-tijeritas": "阿拉巴斯坦",
  "arlongpark": "惡龍樂園",
  "banaroisland": "巴納羅島",
  "baratie": "海上餐廳巴拉蒂",
  "corridacolosseum": "鬥牛鬥技場",
  "deathmatch-colosseum-chainsaw": "死亡鬥技場・電鋸",
  "deathmatch-colosseum-fightfish": "死亡鬥技場・鬥魚",
  "deathmatch-colosseum-spikesceiling": "死亡鬥技場・天花尖刺",
  "deathmatch-colosseum-spikesjail": "死亡鬥技場・尖刺牢籠",
  "deathmatch-colosseum-spikeswall": "死亡鬥技場・尖刺牆",
  "desolationbridge": "荒涼之橋",
  "dressrosa": "多雷斯羅薩",
  "drumisland": "磁鼓島",
  "enieslobby-buster-call": "司法島・屠魔令",
  "franky-house": "佛朗基之家",
  "going-merry-grand-line": "前進梅利號",
  "iceburgmansion": "艾斯巴古宅邸",
  "impel-down-4th-level": "推進城・第四層",
  "impeldown-entrance": "推進城・入口",
  "jabura-room": "賈布拉的房間",
  "jayaisland": "加雅島",
  "kalifabathroom": "卡莉法的浴室",
  "kfm": "功夫人道場",
  "littlegarden": "小花園",
  "loguetown": "羅格鎮",
  "marine-gallows": "海軍處刑台",
  "marine-ship": "海軍軍艦",
  "marineford-icefield": "馬林福特・冰原",
  "marineford-orisplace": "馬林福特・廣場",
  "maxim-arc": "方舟箴言",
  "maxim-arc-02": "方舟箴言・第二場景",
  "merveilletown": "梅爾維尤鎮",
  "mobydick": "莫比迪克號",
  "nefertari-tomb": "奈菲特王家之墓",
  "okamabar": "人妖酒吧",
  "orangetown": "橘子鎮",
  "perona-room": "培羅娜的房間",
  "rainbase": "雨地",
  "sabaody-city": "夏波帝街區",
  "shelltown": "謝爾茲鎮",
  "skypiea": "空島",
  "stage0-720": "標準場地 0・720",
  "stage0": "標準場地 0",
  "stage1": "標準場地 1",
  "syrup-village": "西羅布村",
  "thousband-sunny": "千陽號",
  "thriller-bark-bridge": "恐怖三桅帆船・橋",
  "thriller-bark-bridge-oars": "恐怖三桅帆船・歐斯之橋",
  "thriller-bark-cementery": "恐怖三桅帆船・墓地",
  "thriller-bark-ruins": "恐怖三桅帆船・廢墟",
  "trainingforonepiece2": "修練場 2",
  "trainingforonepiece4": "修練場 4",
  "umiressha": "海上列車",
  "water-7": "水之七島",
  "whikey-peaks": "威士忌山峰"
};
import selection from './opfa-select/roster.json';
import {dojoModes,lessonsFor,movesFor,gestureLabel,shortcut} from './dojo-controls.mjs';

export function sourceSelection(catalog, fighters) {
  const labels = new Map(fighters.map(f => [f.id, f]));
  const profiles = catalog.fighters.filter(f => !f.variantOf);
  if (labels.size !== 61 || fighters.length !== 61 || profiles.length !== 61 || new Set(profiles.map(f => f.id)).size !== 61)
    throw new Error('OPFA 選角名單不完整。');
  return profiles.map(f => {
    if (!labels.has(f.id) || selection[f.id]?.definition !== f.definition)
      throw new Error('OPFA 選角與出戰角色定義不一致。');
    return labels.get(f.id);
  });
}
const inputs = { D:'↓', U:'↑', F:'前', B:'後', DF:'↘', DB:'↙', UF:'↗', UB:'↖', AIR:'空中', AIR_OK:'可空中使用', HD:'按住', GC:'', '+':'＋' };

export function originalMoveLines(text) {
  return text.split(/\r?\n/).map(line => line.replace(/<[^>]*>/g,'')
    .replace(/_(AIR_OK|AIR|HD|GC|DF|DB|UF|UB|D|U|F|B|\+)/g,(_,token)=>inputs[token])
    .replace(/\^([ABCXYZ])/g,'$1').replaceAll('_',' ').replace(/\s+/g,' ').trim()).filter(Boolean);
}

function pager(element, index, total) {
  element.querySelector('output').textContent = `${index+1} / ${total}`;
  element.querySelector('[data-delta="-1"]').disabled = index === 0;
  element.querySelector('[data-delta="1"]').disabled = index === total-1;
}

// Practice opens with unassigned fighter slots. Tournament seats arrive already locked.
export function selectPracticePair({fighters, stages, featureBase, signal, readMoveList}) {
  signal.throwIfAborted();
  const panel = document.getElementById('practice-picker');
  const grid = panel.querySelector('.practice-roster');
  const pages = panel.querySelector('.practice-pages');
  const confirm = panel.querySelector('.picker-confirm');
  const book = panel.querySelector('.picker-book');
  const back=document.createElement('button');
  back.type='button';book.before(back);
  const setup=document.getElementById('dojo-settings').content.firstElementChild.cloneNode(true);
  panel.prepend(setup);
  const modes=document.getElementById('dojo-modes');
  const modeField=setup.querySelector('[name="mode"]');
  const courseField=setup.querySelector('[name="course"]');
  const dummyField=setup.querySelector('[name="dummy"]');
  const guardField=setup.querySelector('[name="guard"]');
  modeField.replaceChildren(...Object.entries(dojoModes).map(([id,label])=>new Option(label,id)));
  modeField.value='training';
  const stageField = document.createElement('select');
  stageField.className='practice-stage';
  stageField.setAttribute('aria-label','練習場地');
  stageField.add(new Option('場地・角色主場',''));
  for (const stage of stages) stageField.add(new Option(stageNames[stage.id] || stage.id,stage.id));
  setup.querySelector('.stage-setting').append(stageField);
  const guide = document.getElementById('practice-guide');
  const guidePages = guide.querySelector('.guide-pages');
  const guideText = guide.querySelector('.guide-scroll');
  const selected = [0,Math.min(1,fighters.length-1)];
  let side=0, guidePage=0, lines=[], generation=0;
  const events = new AbortController();
  const opts = {signal:events.signal};
  const image = (id, suffix) => new URL('./opfa-select/'+id+'-'+suffix+'.png',featureBase).href;
  return new Promise((resolve,reject) => {
    function finish(pair) {
      generation++;
      events.abort();
      signal.removeEventListener('abort',abort);
      panel.hidden=true; modes.hidden=true; guide.hidden=true; setup.remove();back.remove();
      if (pair) resolve(pair); else reject(signal.reason || new Error('已離開選角'));
    }
    function abort() { finish(null); }
    signal.addEventListener('abort',abort,{once:true});
    let previousCourseKey;
    function settings() {
      const mode=modeField.value, id=fighters[selected[0]].id;
      const isCourse=mode==='tutorials'||mode==='trials';
      const key=mode+id;
      const lessons=isCourse?lessonsFor(id,mode):[];
      if(key!==previousCourseKey){
        previousCourseKey=key;
        courseField.replaceChildren(...lessons.map((s,i)=>new Option(s.title,String(i))));
        if(isCourse && !lessons.length)courseField.add(new Option('此版本未附原作課程',''));
      }
      courseField.parentElement.hidden=!isCourse;
      dummyField.parentElement.hidden=mode!=='training';
      guardField.parentElement.hidden=mode!=='training';
      confirm.disabled=isCourse && !lessons.length;
      return {mode,lesson:isCourse?lessons[Number(courseField.value)]:undefined,
        dummymode:dummyField.value,guardmode:guardField.value};
    }
    function draw() {
      const index=selected[side], current=fighters[index], other=fighters[selected[1-side]];
      const page=Math.floor(index/8);
      panel.dataset.step=String(side);
      panel.querySelector('h2').textContent=side ? '選擇陪練角色' : '選擇出戰角色';
      panel.querySelector('.picker-name').textContent=current.name;
      panel.querySelector('.picker-title').textContent=current.title;
      panel.querySelector('.picker-hero img').src=image(current.id,'art');
      panel.querySelector('.picker-rival img').src=image(other.id,'art');
      panel.querySelector('.picker-rival strong').textContent=other.name;
      panel.querySelector('.picker-rival small').textContent=side ? '出戰・已選定' : '陪練・待選';
      confirm.textContent=side ? '開始'+dojoModes[modeField.value] : '選定出戰角色';
      back.textContent=side ? '重選出戰' : '返回模式';
      settings();
      grid.replaceChildren();
      for (let i=page*8;i<Math.min(page*8+8,fighters.length);i++) {
        const f=fighters[i], button=document.createElement('button');
        button.type='button'; button.dataset.fighterId=f.id;button.dataset.index=String(i);
        button.setAttribute('aria-pressed', String(i===index));
        const icon=document.createElement('img');icon.alt='';icon.src=image(f.id,'face');
        const title=document.createElement('span');title.textContent=f.name;
        button.append(icon,title);grid.append(button);
      }
      pager(pages,page,Math.ceil(fighters.length/8));
    }
    function drawGuide() {
      guideText.replaceChildren();
      for(const row of lines.slice(guidePage*4,guidePage*4+4)){
        const entry=document.createElement('div');entry.textContent=row;guideText.append(entry);
      }
      pager(guidePages,guidePage,Math.max(1,Math.ceil(lines.length/4)));
    }
    async function openGuide(){
      const id=++generation, fighter=fighters[selected[side]];
      guide.querySelector('h2').textContent=fighter.name+'・原作招式表';
      guide.querySelector('#guide-input-keys').textContent='技能拖至普攻、重擊、招式或投技，放開出招，滑出取消。搭配搖桿可變招。鍵盤用方向與 P＋U／I／O，單按 P 對應拖至投技。';
      guide.hidden=false;guidePage=0;lines=['正在讀取角色招式表…'];drawGuide();
      try {
        const result=await readMoveList(fighter.id);
        if(id!==generation)return;
        const moves=movesFor(fighter.id);
        const quick=['KeyU','KeyI','KeyO','extra'].map((key,i)=>{
          const action=shortcut(moves,key,[],[],1);
          return action?'技能 → '+['普攻','重擊','招式','投技'][i]+'　'+action.name:null;
        }).filter(Boolean);
        lines=[...quick,...moves.map(([slot,name])=>name+'　'+gestureLabel(slot)),
          '原作指令','A 普攻　B 重擊　C 招式','X 搭檔　Y 受身　Z 投技',
          '搭檔需有可用隊友，受身需看時機。',...originalMoveLines(result)];
        if(!lines.length)lines=['原角色未附文字招式表。'];
      } catch { if(id!==generation)return;lines=['未能讀取招式表，請返回後再試。']; }
      drawGuide();
    }
    guide.querySelector('header button').addEventListener('click',()=>{generation++;guide.hidden=true;book.focus();},opts);
    guidePages.addEventListener('click',e=>{const b=e.target.closest('[data-delta]');if(!b)return;guidePage+=Number(b.dataset.delta);drawGuide();},opts);
    book.addEventListener('click',openGuide,opts);
    grid.addEventListener('click',e=>{const b=e.target.closest('[data-index]');if(b){selected[side]=Number(b.dataset.index);draw();}},opts);
    pages.addEventListener('click',e=>{const b=e.target.closest('[data-delta]');if(b){selected[side]=(Math.floor(selected[side]/8)+Number(b.dataset.delta))*8;draw();}},opts);
    modeField.addEventListener('change',draw,opts);
    back.addEventListener('click',()=>{if(side){side=0;draw();}else{panel.hidden=true;modes.hidden=false;modes.querySelector('button').focus();}},opts);
    confirm.addEventListener('click',()=>{if(!side){side=1;draw();}else finish([...selected.map(i=>fighters[i].id),stageField.value,settings()]);},opts);
    panel.addEventListener('keydown',e=>{
      if(!guide.hidden)return;
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[e.key];
      if(delta){e.preventDefault();selected[side]=Math.min(fighters.length-1,Math.max(0,selected[side]+delta));draw();grid.querySelector('[aria-pressed="true"]').focus();}
    },opts);
    modes.addEventListener('click',e=>{
      const pick=e.target.closest('[data-mode]');
      if(!pick)return;
      modeField.value=pick.dataset.mode;
      modes.hidden=true;panel.hidden=false;draw();confirm.focus();
    },opts);
    panel.dataset.portraitPair='';panel.hidden=true;modes.hidden=false;
    modes.querySelector('button').focus();
  });
}
