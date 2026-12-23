/* ============================================================================
 * feature_search.js — 特徴量一覧の検索・共有・コピー（日本語版 radiomics_features.html と英語版 en/features.html で共用）
 *   先に site.js を読み込むこと（i18n・copyText・showToast を使う）。直したら tests/search_checks.js を実行する
 * © Magome Laboratory, Komazawa University. CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
 * ========================================================================== */
(function(){
  var $=function(id){return document.getElementById(id);}, q=$('fq'), rows=[].slice.call(document.querySelectorAll('.ft tbody tr')), total=172;
  /* 全角・半角と、ハイフンやマイナスの字形の違いをそろえる */
  function norm(t){return t.normalize('NFKC').replace(/\\_/g,'_').replace(/[\u2018\u2019]/g,"'").replace(/[\u2010-\u2015\u2212]/g,'-').replace(/([0-9a-z])ー(?=[0-9a-z])/gi,'$1-');}
  /* 米国のつづりでも引けるように、IBSIのつづり（grey, normalised, centre, neighbour）にそろえてから比べる */
  function spell(t){return t.toLowerCase().replace(/gray/g,'grey').replace(/normaliz/g,'normalis').replace(/center/g,'centre').replace(/neighbor/g,'neighbour');}
  var byPy={}, code={}, find=[], words=[], codes=Object.create(null), groups=/^(glcm|glrlm|glszm|gldzm|ngtdm|ngldm|gldm|ivh|ih|firstorder)$/i;
  rows.forEach(function(r){var s=r.closest('.flist'); (r.getAttribute('data-py')||'').split(' ').filter(Boolean).forEach(function(k){(byPy[k]=byPy[k]||[]).push(r); var c=r.querySelector('code'); if(c&&c.textContent.toLowerCase()===k) code[k]=c.textContent;});
    if(r.getAttribute('data-code')) codes[r.getAttribute('data-code')]=1;
    find.push(norm(r.getAttribute('data-find')+' '+s.id+' '+s.querySelector('h2').firstChild.textContent).toLowerCase()); find[find.length-1]=spell(find[find.length-1]); words.push(find[find.length-1].split(' '));});   /* グループ名（GLDZM・形状など）でも引けるように */
  /* original_glszm_X や wavelet-LLH_glszm_X から glszm_X を取り出す */
  /* グループの正式名（Grey level co-occurrence matrix など。表の data-names）。「features」や、かっこの略称が付いていてもよい */
  var ABBR='(?:glcm|glrlm|glszm|gldzm|ngtdm|ngldm|gldm|ivh|ih)', group=Object.create(null);
  function plain(t){return flat(t).replace(/(?:features?|特徴量)$/,'');}
  document.querySelectorAll('.flist').forEach(function(s){(s.getAttribute('data-names')||'').split('|').filter(Boolean).forEach(function(n,i,a){group[plain(n)]={id:s.id,name:a[0],rows:rows.filter(function(r){return r.closest('.flist')===s;})};});});
  function groupOf(t){var k=plain(t); return group[k]||group[plain(k.replace(new RegExp(ABBR+'$'),''))]||group[k.replace(new RegExp('^'+ABBR),'')];}
  function py(t){var m=t.toLowerCase().match(/(?:^|[^a-z0-9])((?:firstorder|shape2d|shape|glcm|glrlm|glszm|gldm|ngtdm)_[a-z0-9]+)[.-]*$/); return m&&m[1];}
  function match(ws){return rows.filter(function(r,i){return ws.every(function(w){return find[i].indexOf(spell(w))>=0;});});}   /* 部分一致。語が複数なら全部を含む行 */
  function exact(t){var w=spell(t); return rows.filter(function(r,i){return words[i].some(function(x){return x===w||(/^[vi]\d+-/.test(x)&&x.split('-').indexOf(w)>=0);});});}   /* 語の全体で一致 */
  function bag(){var seen=Object.create(null), a=[]; return {a:a, add:function(t){if(!seen[t]){seen[t]=1; a.push(t);}}};}   /* 重複を除いて順に並べる */
  function cut(t){return t.length>70?t.slice(0,70)+'…':t;}
  function show(a){return a.slice(0,10).map(cut).join(i18n('、',', '))+(a.length>10?i18n(' ほか'+(a.length-10)+'件',' and '+(a.length-10)+' more'):'');}

  /* 検索。読点・カンマ・タブ・改行は「または」、空白は「かつ」。行の先頭の「・」「①」「1.」は箇条書きの印として除く。
     PyRadiomicsの列名が含まれるときは、CSV・論文の表・Python や R の出力の貼り付けとみなす。
       1. 列名だけを先に全部抜き出す（前後の記号には左右されない）
       2. 残りから IBSIのID（9S40）、V10・I10-I90、日本語、グループ名（GLCM）を探す。一覧にあるものは必ず行に加え、件数の横に書く
       3. 英単語は Age や Volume などのほかの列とみなし、探さずに知らせる。数値は無視する（数字だけのIBSIのID「1128」は探す）
          ただし、列名のほかが全部一覧の名前のとき（original_glszm_X, entropy, GLCM）は、手で並べた一覧とみなして探す
     used は行が見つかった名前だけ。共有URLにはこれだけを入れ、症例ID・年齢・測定値など、ほかの入力は入れない */
  var NAME='(?:firstorder|shape2d|shape|glcm|glrlm|glszm|gldm|ngtdm)_[a-z0-9]+', joined=new RegExp('('+NAME+')(?=[.-]|_[\\w.-]*?'+NAME+')','gi');   /* 「-」などでつながった列名 */
  function isKey(t){return codes[t.toLowerCase()]||/^[vi]\d+(-[vi]\d+)?$/i.test(t);}
  function isWord(t){return groups.test(t)||(/[^\x00-\x7f]/.test(t)&&t.length>1);}
  function search(text,loose){
    var names=bag(), diag=bag(), unknown=bag(), skipped=bag(), also=bag(), apart=bag(), parts=bag(), keys=bag(), used=bag(), hit=null, num=false;
    function add(m,name){ if(!m||!m.length){ unknown.add(name); return false; } m.forEach(function(r){if(hit.indexOf(r)<0) hit.push(r);}); used.add(name); return true; }
    /* 空白で並べた語。全部を含む行がなければ、1語ずつ探すかどうかを利用者に選んでもらう */
    function phrase(ws,m){
      var g=groupOf(ws.join(' ')), s; if(g) return add(g.rows,g.name)?[g.name]:[];
      m=m||match(ws); if(!m.length){ s=ws.filter(function(t){return !/^(features?|特徴量)$/i.test(t);}); if(s.length&&s.length<ws.length&&match(s).length){ ws=s; m=match(s); } }   /* GLCM features */
      if(m.length||ws.length<2||!ws.some(function(t){return match([t]).length;})) return add(m,ws.join(' '))?[ws.join(' ')]:[];
      if(loose) return ws.filter(function(t){return add(match([t]),t);});
      apart.add(ws.join(' ')); return [];
    }
    var rest=norm(text.replace(/(^|\n)([ \t\u3000]*)[\u2460-\u2473]/g,'$1$2・').replace(/[\u2014\u2015\u2026]/g,' $& '))
      .replace(/(^|[^\w.])([vi]\d+)[ \t]*-[ \t]*([vi]\d+)(?![\w.])/gi,'$1$2-$3')   /* V10 − V90 は V10−V90 と同じ */
      .replace(/(^|\n)[ \t]*(?:[-+](?=\D)|[*・•●○■□◆◇▪◦※→]|\d{1,2}[.)](?=\s|[^\x00-\x7f])|\(?\d{1,2}[.)]?(?=\t))[ \t]*/g,'$1').replace(joined,'$1,')
      .replace(/[\w.-]+/g,function(t){ if(/(^|[^a-z0-9])diagnostics_/i.test(t)) diag.add(t); else if(py(t)) names.add(t); else return t; return ','; });
    var csv=names.a.length+diag.a.length>0;
    if(csv) rest=rest.replace(/["`“”]|'(?!s\b)/g,',').replace(/([ \t])[^\p{L}\p{N}\s]+(?=[ \t])/gu,'$1,');   /* 引用符（Moran's は除く）と、単独の記号も区切り */
    rest.split(/[,、;\n\t]+/).forEach(function(p){
      var ws=p.split(csv?/\s+/:/\s+|(?=\()/).map(function(t){t=t.replace(csv?/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu:/^["'\[(「『]+|["'\])」』]+$/g,''); return csv&&/\([^)]*$/.test(t)?t+')':t;}).filter(function(t){return /[\p{L}\p{N}]/u.test(t);});
      if(ws.length) parts.add(ws.join(' '));
    });
    parts=parts.a.map(function(p){return p.split(' ');});
    if(csv||parts.length) hit=[];
    if(!csv) parts.forEach(function(ws){phrase(ws);});
    else {
      if(names.a.length===1&&!diag.a.length&&!parts.length&&!byPy[py(names.a[0])]){ var typed=match([py(names.a[0])]); if(typed.length) add(typed,py(names.a[0])); else unknown.add(names.a[0]); }   /* 列名の入力途中は部分一致 */
      else names.a.forEach(function(t){var k=py(t); if(byPy[k]) add(byPy[k],code[k]||k); else unknown.add(t);});
      var cls=names.a.map(function(t){return py(t).split('_')[0];});
      /* 表の見出し。列名と同じグループの名前（GLCM）は、分類の列とみなす */
      var list=!diag.a.length&&!/\t/.test(text)&&parts.every(function(ws){var t=ws.join(' '); return full[flat(t)]||groupOf(t)||ws.every(function(w){return isKey(w)||(isWord(w)&&match([w]).length);});});
      function isLabel(t){return /^(特徴量|係数)$/.test(t)||cls.indexOf(t.toLowerCase().split('(')[0])>=0;}
      parts.forEach(function(ws){
        var k=[], w=[], m, both, name=ws.join(' '), g=groupOf(name);
        if(g&&cls.some(function(c){return c==='firstorder'?/^(intensity|ih)$/.test(g.id):({shape2d:'shape',gldm:'ngldm'}[c]||c)===g.id;})) return skipped.add(name);   /* 列名と同じグループの正式名は、分類の列 */
        if(g||(list&&full[flat(name)]&&!ws.some(function(t){return isKey(t)||isWord(t);}))) return phrase(ws).forEach(also.add);
        ws=[].concat.apply([],ws.map(function(t){var s=t.split(/[()]+/).filter(Boolean); return s.length>1&&isWord(t)&&!isLabel(t)&&!match([t]).length&&match(s).length?s:t;}));   /* コントラスト（GLCM） */
        ws.forEach(function(t){ if(isKey(t)) k.push(t); else if(/\p{L}/u.test(t.replace(/(\d)e(?=[-+]?\d)/gi,'$1'))) w.push(t); else num=true; });   /* 文字のない語（12.3±4.5 など）は数値 */
        if(!w.some(isWord)||w.every(isLabel)) w.forEach(skipped.add);
        else {
          m=match(w); if(!m.length){ w=w.filter(function(t){if(isWord(t)&&!isLabel(t)) return true; skipped.add(t);}); m=match(w); }
          both=k.length?m.filter(function(r){return k.every(function(t){return exact(t).indexOf(r)>=0;});}):[];
          if(both.length){ m=both; w=w.concat(k); k=[]; }   /* 「IVH V10」のように、両方に当てはまる行があれば「かつ」 */
          phrase(w,m).forEach(also.add);
        }
        k.forEach(keys.add);
      });
      keys.a.forEach(function(t){ if(add(exact(t),t)) also.add(t); });
    }
    return {hit:hit,csv:csv,num:num,unknown:unknown.a,skipped:skipped.a,also:also.a,apart:apart.a,diag:diag.a,used:used.a};
  }
  var loose=false, last;
  function run(){
    last=search(q.value,loose);
    var hit=last.hit, msg=[];
    rows.forEach(function(r){r.hidden=!!hit&&hit.indexOf(r)<0;});
    document.querySelectorAll('.flist').forEach(function(s){s.hidden=!!hit&&!s.querySelector('tbody tr:not([hidden])');});
    $('fCount').textContent=hit?i18n(hit.length+'件見つかりました',hit.length+(hit.length===1?' row found':' rows found'))+(last.also.length?i18n('（列名のほかに「'+show(last.also)+'」で見つかった行を含みます）',' (including rows found by: '+show(last.also)+')'):''):total+i18n('特徴量',' features'); $('fClear').hidden=!q.value; document.querySelector('.jump').hidden=!!hit;
    if(last.apart.length) msg.push(i18n('「'+last.apart.slice(0,3).map(cut).join('」「')+'」'+(last.apart.length>3?'など':'')+'の語をすべて含む行はありません（空白は「かつ」の意味です）。','No row contains all the words in “'+last.apart.slice(0,3).map(cut).join('”, “')+'”'+(last.apart.length>3?' and others':'')+'. A space means “and”; use commas for “or”.'));
    if(last.unknown.length&&(last.csv||hit.length)) msg.push(i18n('一覧にない名前：'+show(last.unknown)+'。','Not in the list: '+show(last.unknown)+'.'));
    if(last.skipped.length) msg.push(i18n('検索しなかった語：'+show(last.skipped)+'（列名と一緒に入れた英単語などは、CSVのほかの列とみなします。調べるときは単独で入れてください）。','Words we did not search for: '+show(last.skipped)+' (next to column names, ordinary words are treated as other columns of your CSV; to look one up, enter it on its own).'));
    if(last.diag.length) msg.push(i18n('diagnostics_ で始まる'+last.diag.length+'列は特徴量ではないため、除きました。','Left out '+last.diag.length+(last.diag.length===1?' column that starts':' columns that start')+' with diagnostics_, because '+(last.diag.length===1?'it is not a feature.':'they are not features.')));
    if(hit&&!hit.length&&!msg.length) msg.push(i18n('見つかりませんでした。別の言い方や、名前の一部で試してください。','Nothing found. Try another word, or part of the name.'));
    $('fUnknown').hidden=!msg.length; $('fUnknown').textContent=msg.join(i18n('　',' ')); $('fLoose').hidden=!last.apart.length;
  }
  /* 共有URLに入れてよい名前か。英数字は一覧の語と全体で一致するものだけ、日本語は2文字以上だけ。
     「M」「P1」「Ian」は「Mean」などの一部として行が見つかるが、性別・症例番号・氏名かもしれないので入れない */
  var vocab=words.map(function(a){var o=Object.create(null); a.forEach(function(x){o[x]=1; x.split(/[^\p{L}\p{N}]+/u).forEach(function(y){if(y.length>1&&/\D/.test(y)) o[y]=1;});}); return o;});
  /* 空白や記号を除くと一覧の名前と同じになるもの（Gray Level Variance、主軸長（中）など）は入れてよい */
  function flat(t){return spell(t).replace(/[^\p{L}\p{N}]+/gu,'');}
  var full=Object.create(null);
  rows.forEach(function(r,i){var c=r.querySelector('code'), a=r.querySelector('th a'), e=r.querySelector('.en'), h=norm(r.closest('.flist').querySelector('h2').firstChild.textContent);
    [a,e].forEach(function(n){if(n) full[flat(norm(n.textContent))]=1;});   /* 表に出ている名前は、短くても（Mean, Mode）入れる */
    words[i].concat(c?c.textContent.split('_')[1]:[],a?norm(a.textContent):[],h,h.split(/[()]/)).forEach(function(x){x=flat(x||''); if(x.length>4||/[^\x00-\x7f]{2}/.test(x)) full[x]=1;});});
  Object.keys(group).forEach(function(k){full[flat(group[k].name)]=1;});
  function isName(x){var ws=spell(x).split(' '); if(/^[\x00-\x7f]?.$/.test(x)&&!groups.test(x)) return false;   /* 2文字までの英数字はイニシャルかもしれない */
    return x.length>1&&(full[flat(x)]||rows.some(function(r,i){return ws.every(function(w){return vocab[i][w]||(/[^\x00-\x7f]/.test(w)&&w.length>1&&find[i].indexOf(w)>=0);});}));}
  /* 「このページを共有」のURL。入力そのものではなく、一覧で見つかった名前だけを付ける。
     同じ行を再現できないとき（「90」のような数字だけの検索など）や、長すぎるときは付けずに知らせる */
  window.pageShare=function(){
    var u=new URL(location.href), ok=last.used.filter(isName), t=ok.join(','), r=search(t).hit||[], h=last.hit||[], note='';
    u.searchParams.delete('q');
    if(h.length!==r.length||h.some(function(x){return r.indexOf(x)<0;})||(last.hit&&!h.length)) note=i18n('検索語を付けないURLにしました','The link does not include your search');
    else if(encodeURIComponent(t).length>1500) note=i18n('検索語が長いため、検索語を付けないURLにしました','Your search is too long, so the link does not include it');
    else if(t){ u.searchParams.set('q',t); if(last.num||ok.length<last.used.length||last.unknown.length+last.skipped.length+last.diag.length+last.apart.length) note=i18n('URLには、一覧で見つかった名前だけを入れました','The link includes only the names found in the list'); }
    return {url:u.href,note:note};
  };
  /* 検索語を変えたら、URLに残った前の検索語を消す（再読み込みで元の語に戻らないように） */
  q.addEventListener('input',dropQ); $('fClear').addEventListener('click',dropQ);
  function dropQ(){var u=new URL(location.href); if(u.searchParams.has('q')){u.searchParams.delete('q'); try{history.replaceState(null,'',u.href);}catch(e){}}}
  q.addEventListener('input',function(){loose=false;run();});
  $('fLoose').addEventListener('click',function(){loose=true;run();});
  $('fClear').addEventListener('click',function(){q.value='';loose=false;run();q.focus();});
  $('fCopy').addEventListener('click',function(){
    var out=[i18n('グループ\t日本語名\t英語名\tPyRadiomics\t大きいとき\t小さいとき\t備考','Group\tFeature\tPyRadiomics\tHigh when\tLow when\tNote')], only=0;
    rows.forEach(function(r){ if(r.hidden) return;
      var a=r.querySelector('th a'), td=r.querySelectorAll('td');
      if(a) out.push([r.closest('.flist').querySelector('h2').firstChild.textContent.trim(),a.textContent].concat(SITE_EN?[]:r.querySelector('.en').textContent,[td[0].textContent,td[1].textContent,td[2].textContent,'']).join('\t'));
      else { only++; out.push(i18n(['PyRadiomicsだけにある特徴量','',''],['PyRadiomics only','']).concat(r.querySelector('code').textContent,'','',td[0].textContent).join('\t')); } });
    var n=out.length-1, what=i18n(only&&n>only?n+'行（IBSIの特徴量'+(n-only)+'＋PyRadiomicsだけの特徴量'+only+'）':n+'行',n+(n===1?' row':' rows')+(only&&n>only?' ('+(n-only)+' IBSI features + '+only+' in PyRadiomics only)':''));
    copyText(out.join('\n')).then(function(ok){showToast(ok?i18n(what+'をコピーしました','Copied '+what):i18n('コピーできませんでした','Could not copy'));});
  });
  /* 最初の検索語。共有URLの ?q= か、トップページの検索欄（URLに残さないよう sessionStorage で受け取る） */
  var p=new URLSearchParams(location.search).get('q'); try{p=p||sessionStorage.getItem('radiomicsSearch'); sessionStorage.removeItem('radiomicsSearch');}catch(e){}
  if(p) q.value=p; run();
  if(p) try{history.replaceState(null,'',window.pageShare().url);}catch(e){}   /* アドレス欄にも、一覧で見つかった名前だけを残す */
})();
