"""Exercise the map through its public events, with no injected game globals."""
import sys,math
from pathlib import Path
from playwright.sync_api import sync_playwright
site=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8787').rstrip('/')
dest=Path(__file__).resolve().parents[1]/'work'/'survey'
dest.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',args=['--disable-renderer-backgrounding'])
 errors=[]
 def open_map(w,h,touch=False,stop='north'):
  t=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch)
  t.on('pageerror',lambda e: errors.append(str(e)[:206]))
  t.set_default_timeout(14000)
  t.goto(site+'/#gis='+stop,wait_until='domcontentloaded')
  t.wait_for_selector('#surveyWalk:enabled',timeout=30000)
  t.wait_for_selector('#surveyLabels button:visible')
  t.wait_for_timeout(270)
  return t
 def selected(t,h):
  assert t.inner_text('#placeName')==h,(h,t.inner_text('#placeName'))
  print('Picked',h,t.url.split('#')[-1],flush=True)
 def settle(t):
  t.wait_for_timeout(210)
 def uv(x,q,y,cx=0,cz=0,s=3.08):
  a,e=math.radians(27.5),math.radians(31.5)
  x-=cx;q-=cz
  return 792+(.9*s)*(math.cos(a)*x-math.sin(a)*q),468+(.9*s)*((math.sin(a)*x+math.cos(a)*q)*math.sin(e)-(y-1)*math.cos(e))
 def labels(t):
  checks=t.evaluate("""()=>{
  const nodes=Array.from(document.querySelectorAll('#surveyLabels button,#surveyTools,#surveyViews,#surveyInfo,#schoolAtlas header,#mapCredit')).filter(n=>n.offsetWidth>0);
  const o=[];
  const box=nodes.map(n=>n.getBoundingClientRect());
  for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
   const a=box[i],b=box[j];
   if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)o.push([nodes[i].textContent.slice(0,9),nodes[j].textContent.slice(0,9)]);
  }
  return [nodes.length-5,o]}""")
  assert checks[0]>0 and not checks[1],(t.viewport_size,checks)
  return checks[0]
 try:
  t=open_map(1584,936)
  print('North labels',labels(t))
  # Direct links should launch on the first click, even before a visit
  # to the standard place panel has enabled its own visit button.
  t.click('#surveyWalk')
  t.wait_for_function('!!document.pointerLockElement')
  t.keyboard.press('m')
  t.wait_for_selector('#visitNow:enabled')
  selected(t,'致远广场')
  t.close()
  t=open_map(1584,936)
  t.locator('#surveyLabels [data-house="1"]').click()
  selected(t,'北一教学楼')
  t.click('#gisTab');t.click('#surveyNames');settle(t)
  assert t.locator('#surveyLabels button:visible').count()==0
  t.mouse.click(*uv(89,9,22.42))
  selected(t,'北一教学楼')
  t.click('#gisTab')
  t.locator('#surveyViews button').nth(2).click()
  settle(t)
  t.mouse.click(*uv(57.8,-251.5,18.85,23,-237,5.69))
  selected(t,'图书馆')
  assert t.locator('#floorPicks button').all_text_contents()==['1F','2F','3F','4F','5F','天台']
  t.locator('#floorPicks button').nth(4).click()
  assert t.url.endswith('#inside=library&floor=5')
  t.click('#gisTab');t.click('#surveyNames');settle(t)
  mark=t.locator('#surveyLabels [data-house="1"]')
  a=mark.bounding_box()
  t.mouse.move(641,485);t.mouse.down();t.mouse.move(693,514,steps=6);t.mouse.up()
  settle(t)
  q=mark.bounding_box()
  assert q and abs(q['x']-a['x']-52)<2 and abs(q['y']-a['y']-29)<2,(q,a)
  t.mouse.move(713,601);t.mouse.wheel(0,-112);settle(t)
  r=mark.bounding_box()
  assert r and abs(r['x']-q['x'])>3
  t.click('#surveyRight');settle(t);t.click('#surveyReset');settle(t)
  assert mark.bounding_box()==a
  print('Mouse slop, drag, wheel, turn, reset passed.',flush=True)
  for w,h in [(1360,796),(844,390),(360,641),(390,844),(1584,936)]:
   t.set_viewport_size(dict(width=w,height=h))
   count=[]
   for i in range(7):
    t.locator('#surveyViews button').nth(i).click()
    settle(t)
    count.append(labels(t))
   print('Layout',w,h,count,flush=True)
  t.locator('#surveyViews button').nth(1).click()
  t.click('#surveyWalk')
  t.wait_for_function('!!document.pointerLockElement')
  t.keyboard.press('m')
  t.wait_for_selector('#visitNow:enabled')
  selected(t,'致远广场')
  t.close()
  t=open_map(390,844,True)
  t.locator('#surveyLabels [data-house="0"]').tap()
  selected(t,'图书馆')
  t.tap('#gisTab');settle(t)
  d=t.context.new_cdp_session(t)
  mark=t.locator('#surveyLabels [data-house="1"]')
  a=mark.bounding_box()
  def touch(kind,*xy):
   d.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(xy)]))
  touch('Start',(115,475),(252,475))
  for n in range(1,7):
   touch('Move',(115-6*n,475),(252+6*n,475))
  touch('End');settle(t)
  q=mark.bounding_box()
  assert q and abs(q['y']-a['y'])>5,(q,a)
  t.tap('#surveyReset');settle(t)
  assert mark.bounding_box()==a
  t.locator('#surveyViews button').first.tap()
  settle(t)
  t.screenshot(path=dest/'campus-phone.jpg',quality=95)
  print('Touch pick and pinch, phone view passed.')
  assert not errors,errors
 except:
  print('Page errors',errors,flush=True)
  if not t.is_closed():t.screenshot(path=dest/'survey-error.jpg',quality=94)
  raise
 finally:b.close()
