/* Musiri Solar Quotation & Design Estimator
   Static browser app. All commercial rates are editable business assumptions.
*/
const MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS=[31,28,31,30,31,30,31,31,30,31,30,31];
const INR=n=>Number.isFinite(n)?"₹"+Math.round(n).toLocaleString("en-IN"):"—";
const NUM=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):"—";
const INT=n=>Number.isFinite(n)?Math.round(n).toLocaleString("en-IN"):"—";
let state={footprintAreaM2:null,polygons:[],climatology:null,results:null};
const resultsPanel=document.getElementById('results-panel');
let map,footprintLayer,monthlyChart,climateChart;
const streetLayer=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:21,attribution:'© OpenStreetMap contributors'});
const satelliteLayer=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,attribution:'© Esri, Maxar, Earthstar Geographics'});
function initMap(){map=L.map('map',{zoomControl:true}).setView([10.95,78.55],10);streetLayer.addTo(map);}
initMap();
document.getElementById('streetBtn').addEventListener('click',()=>{if(map.hasLayer(satelliteLayer))map.removeLayer(satelliteLayer);if(!map.hasLayer(streetLayer))streetLayer.addTo(map);document.getElementById('streetBtn').classList.add('active');document.getElementById('satelliteBtn').classList.remove('active');});
document.getElementById('satelliteBtn').addEventListener('click',()=>{if(map.hasLayer(streetLayer))map.removeLayer(streetLayer);if(!map.hasLayer(satelliteLayer))satelliteLayer.addTo(map);document.getElementById('satelliteBtn').classList.add('active');document.getElementById('streetBtn').classList.remove('active');});
function polygonAreaM2(pts){const lat0=pts.reduce((s,p)=>s+p[1],0)/pts.length,R=6371000;const xy=pts.map(([lon,lat])=>[(lon-pts[0][0])*Math.PI/180*R*Math.cos(lat0*Math.PI/180),(lat-lat0)*Math.PI/180*R]);let a=0;for(let i=0;i<xy.length;i++){const [x1,y1]=xy[i],[x2,y2]=xy[(i+1)%xy.length];a+=x1*y2-x2*y1}return Math.abs(a/2)}
function centroid(polys){let la=0,lo=0,a=0;polys.forEach(p=>{const ar=polygonAreaM2(p)||1;la+=p.reduce((s,x)=>s+x[1],0)/p.length*ar;lo+=p.reduce((s,x)=>s+x[0],0)/p.length*ar;a+=ar});return{lat:la/a,lon:lo/a}}
function parseKML(text){const xml=new DOMParser().parseFromString(text,'text/xml');if(xml.getElementsByTagName('parsererror').length)throw Error('Invalid KML/XML');const out=[];for(const el of xml.getElementsByTagName('coordinates')){const pts=el.textContent.trim().split(/\s+/).map(t=>{const [lon,lat]=t.split(',').map(Number);return[lon,lat]}).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));if(pts.length>=3)out.push(pts)}return out}
async function readKML(file){if(!file.name.toLowerCase().endsWith('.kmz'))return file.text();if(!window.JSZip)throw Error('KMZ library unavailable');const z=await JSZip.loadAsync(await file.arrayBuffer());const n=Object.keys(z.files).find(x=>x.toLowerCase().endsWith('.kml'));if(!n)throw Error('No KML found inside KMZ');return z.files[n].async('string')}
document.getElementById('kmlFile').addEventListener('change',async e=>{const f=e.target.files[0],h=document.getElementById('kmlHint');if(!f)return;h.textContent='Reading '+f.name+'…';try{const p=parseKML(await readKML(f));if(!p.length)throw Error('No polygon found. Draw the roof using Google Earth Polygon tool.');cancelManualDrawing();if(manualPolygonLayer){map.removeLayer(manualPolygonLayer);manualPolygonLayer=null}state.polygons=p;state.footprintAreaM2=p.reduce((s,x)=>s+polygonAreaM2(x),0);const c=centroid(p);lat.value=c.lat.toFixed(6);lon.value=c.lon.toFixed(6);areaReadout.textContent=`Roof footprint — ${NUM(state.footprintAreaM2,1)} m² (${INT(state.footprintAreaM2*10.764)} sq ft) · ${p.length} polygon(s)`;h.textContent=`✓ ${f.name} loaded · ${c.lat.toFixed(6)}, ${c.lon.toFixed(6)}`;if(footprintLayer)map.removeLayer(footprintLayer);footprintLayer=L.featureGroup(p.map(x=>L.polygon(x.map(([lo,la])=>[la,lo]),{color:'#E8A33D',weight:2,fillOpacity:.25}))).addTo(map);map.fitBounds(footprintLayer.getBounds(),{padding:[20,20]});checkReady()}catch(err){h.textContent='Error: '+err.message;h.style.color='#E8654B'}});

// Manual roof polygon drawing (no extra plugin required)
let drawingRoof=false, drawPoints=[], drawMarkers=[], drawLine=null, manualPolygonLayer=null;
const drawRoofBtn=document.getElementById('drawRoofBtn');
const finishRoofBtn=document.getElementById('finishRoofBtn');
const cancelRoofBtn=document.getElementById('cancelRoofBtn');
const clearRoofBtn=document.getElementById('clearRoofBtn');

function setDrawingUI(active){
  drawingRoof=active;
  drawRoofBtn.disabled=active;
  finishRoofBtn.disabled=!active || drawPoints.length<3;
  cancelRoofBtn.disabled=!active;
  map.getContainer().style.cursor=active?'crosshair':'';
}
function clearDrawingVisuals(){
  drawMarkers.forEach(m=>map.removeLayer(m)); drawMarkers=[];
  if(drawLine){map.removeLayer(drawLine);drawLine=null}
}
function startManualDrawing(){
  clearDrawingVisuals();
  if(manualPolygonLayer){map.removeLayer(manualPolygonLayer);manualPolygonLayer=null}
  drawPoints=[]; setDrawingUI(true);
}
function cancelManualDrawing(){
  clearDrawingVisuals(); drawPoints=[]; setDrawingUI(false);
}
function clearRoof(){
  cancelManualDrawing();
  if(footprintLayer){map.removeLayer(footprintLayer);footprintLayer=null}
  if(manualPolygonLayer){map.removeLayer(manualPolygonLayer);manualPolygonLayer=null}
  state.polygons=[]; state.footprintAreaM2=null;
  areaReadout.textContent='Footprint area — awaiting KML or manual drawing';
  kmlHint.textContent='Trace the roof polygon in Google Earth or draw it directly on the map.';
  checkReady();
}
function updateManualPreview(){
  const latlngs=drawPoints.map(([lon,lat])=>[lat,lon]);
  if(drawLine)map.removeLayer(drawLine);
  drawLine=L.polyline(latlngs,{color:'#2563eb',weight:3,dashArray:'6 5'}).addTo(map);
  finishRoofBtn.disabled=drawPoints.length<3;
}
function finishManualDrawing(){
  if(drawPoints.length<3)return;
  if(drawLine){map.removeLayer(drawLine);drawLine=null}
  const latlngs=drawPoints.map(([lon,lat])=>[lat,lon]);
  manualPolygonLayer=L.polygon(latlngs,{color:'#2563eb',weight:3,fillOpacity:.22}).addTo(map);
  const area=polygonAreaM2(drawPoints);
  const c=centroid([drawPoints]);
  state.polygons=[drawPoints];
  state.footprintAreaM2=area;
  lat.value=c.lat.toFixed(6); lon.value=c.lon.toFixed(6);
  areaReadout.textContent=`Manual roof footprint — ${NUM(area,1)} m² (${INT(area*10.764)} sq ft) · 1 polygon`;
  kmlHint.textContent='✓ Roof drawn manually on the map';
  map.fitBounds(manualPolygonLayer.getBounds(),{padding:[20,20]});
  clearDrawingVisuals(); setDrawingUI(false); checkReady();
}
drawRoofBtn.addEventListener('click',startManualDrawing);
finishRoofBtn.addEventListener('click',finishManualDrawing);
cancelRoofBtn.addEventListener('click',cancelManualDrawing);
clearRoofBtn.addEventListener('click',clearRoof);
map.on('click',e=>{
  if(!drawingRoof)return;
  drawPoints.push([e.latlng.lng,e.latlng.lat]);
  const m=L.circleMarker(e.latlng,{radius:5,weight:2,fillOpacity:1}).addTo(map);
  drawMarkers.push(m);
  updateManualPreview();
});
// Double-click finishes when at least 3 points have been placed.
map.on('dblclick',e=>{
  if(drawingRoof && drawPoints.length>=3){L.DomEvent.stop(e); finishManualDrawing();}
});
document.getElementById('locateSiteBtn').addEventListener('click',()=>{const la=+lat.value,lo=+lon.value;if(Number.isFinite(la)&&Number.isFinite(lo)){map.setView([la,lo],19);}});
['lat','lon'].forEach(id=>document.getElementById(id).addEventListener('input',checkReady));function checkReady(){runBtn.disabled=!(state.footprintAreaM2&&Number.isFinite(parseFloat(lat.value))&&Number.isFinite(parseFloat(lon.value)))}
[['packing','packingVal'],['prBase','prVal'],['batteryDod','batteryDodVal'],['batteryEff','batteryEffVal']].forEach(([a,b])=>document.getElementById(a).addEventListener('input',e=>document.getElementById(b).textContent=Math.round(e.target.value*100)+'%'));
async function nasa(lat,lon){const u=`https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN,T2M&community=RE&longitude=${lon}&latitude=${lat}&format=JSON`;const r=await fetch(u);if(!r.ok)throw Error('NASA POWER HTTP '+r.status);const j=await r.json(),g=j?.properties?.parameter?.ALLSKY_SFC_SW_DWN,t=j?.properties?.parameter?.T2M;if(!g||!t)throw Error('NASA POWER response invalid');const m=MONTHS.map((x,i)=>({month:x,ghi:g[String(i+1).padStart(2,'0')],temp:t[String(i+1).padStart(2,'0')]}));if(m.some(x=>!Number.isFinite(x.ghi)||x.ghi<=0))throw Error('NASA data incomplete');return{monthly:m,source:'NASA POWER multi-year climatology'}}
async function meteo(lat,lon){const u=`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=2016-01-01&end_date=2025-12-31&daily=shortwave_radiation_sum,temperature_2m_mean&timezone=auto`;const r=await fetch(u);if(!r.ok)throw Error('Open-Meteo HTTP '+r.status);const j=await r.json(),d=j.daily;if(!d?.time)throw Error('Open-Meteo response invalid');const s=Array.from({length:12},()=>({e:0,t:0,n:0}));d.time.forEach((dt,i)=>{const k=+dt.slice(5,7)-1,rad=d.shortwave_radiation_sum[i],t=d.temperature_2m_mean[i];if(Number.isFinite(rad)&&Number.isFinite(t)){s[k].e+=rad/3.6;s[k].t+=t;s[k].n++}});const m=MONTHS.map((x,i)=>({month:x,ghi:s[i].n?s[i].e/s[i].n:NaN,temp:s[i].n?s[i].t/s[i].n:NaN}));if(m.some(x=>!Number.isFinite(x.ghi)))throw Error('Open-Meteo data incomplete');return{monthly:m,source:'Open-Meteo 2016–2025 archive average'}}
async function pvgis(lat,lon){const u=`https://re.jrc.ec.europa.eu/api/v5_2/MRcalc?lat=${lat}&lon=${lon}&horirrad=1&outputformat=json`;const r=await fetch(u);if(!r.ok)throw Error('PVGIS HTTP '+r.status);const j=await r.json(),rows=j?.outputs?.monthly;if(!rows?.length)throw Error('PVGIS response invalid');const s=Array.from({length:12},()=>({x:0,n:0}));rows.forEach(x=>{const k=(x.month|0)-1,v=x['H(h)_m'];if(k>=0&&Number.isFinite(v)){s[k].x+=v/3.6;s[k].n++}});const m=MONTHS.map((x,i)=>({month:x,ghi:s[i].n?s[i].x/s[i].n:NaN,temp:25}));if(m.some(x=>!Number.isFinite(x.ghi)))throw Error('PVGIS data incomplete');return{monthly:m,source:'PVGIS JRC solar atlas (temperature fallback 25°C)'}}
async function climate(lat,lon){const tries=[nasa,meteo,pvgis],errs=[];for(const f of tries)try{return await f(lat,lon)}catch(e){errs.push(e.message)}throw Error('Solar resource APIs unavailable: '+errs.join(' | '))}
function inputs(){return{panelW:+panelW.value,panelArea:+panelArea.value,packing:+packing.value,prBase:+prBase.value,monthlyUnits:+monthlyUnits.value,tariff:+tariff.value,ongridRate:+ongridRate.value,hybridRate:+hybridRate.value,offgridRate:+offgridRate.value,batteryRate:+batteryRate.value,installationCost:+installationCost.value,amcOnGrid:+amcOnGrid.value,subsidy:+subsidy.value,validityDays:+validityDays.value,amcHybrid:+amcHybrid.value,gst:+gst.value,backupLoad:+backupLoad.value,backupHours:+backupHours.value,dod:+batteryDod.value,eff:+batteryEff.value}}
function baseEnergy(area,monthly,par){const usable=area*par.packing,maxPanels=Math.floor(usable/par.panelArea),roofKW=maxPanels*par.panelW/1000;const rows=monthly.map((m,i)=>{const cell=m.temp+20,pr=Math.max(.45,par.prBase*(1-.0035*(cell-25)));return{month:m.month,ghi:m.ghi,temp:m.temp,pr,dailyKWh:roofKW*m.ghi*pr,monthlyKWh:roofKW*m.ghi*pr*DAYS[i]}});const annual=rows.reduce((s,x)=>s+x.monthlyKWh,0);return{usable,maxPanels,roofKW,rows,annual,yieldPerKW:roofKW?annual/roofKW:0}}
function option(name,kw,rate,batteryKWh,amc,par,annualYield){const cap=kw*rate,bat=batteryKWh*par.batteryRate,sub=cap+bat+par.installationCost,preGST=sub,grand=preGST*(1+par.gst/100),subsidy=name==='ON-GRID'?Math.min(par.subsidy,grand):0,netInvestment=Math.max(0,grand-subsidy),annualGen=kw*annualYield,annualSavings=annualGen*par.tariff,payback=annualSavings>0?netInvestment/annualSavings:null;return{name,kw,batteryKWh,baseCost:cap,batteryCost:bat,installation:par.installationCost,preGST,grand,subsidy,netInvestment,annualGen,annualSavings,payback,amc}}
function calculate(area,monthly,par){const b=baseEnergy(area,monthly,par);const demandAnnual=par.monthlyUnits*12;const demandKW=demandAnnual/(b.yieldPerKW||1);const recommendedKW=Math.min(b.roofKW,Math.max(0,demandKW));const panels=Math.floor(recommendedKW*1000/par.panelW);const actualKW=panels*par.panelW/1000;const batteryRequired=par.backupLoad*par.backupHours/(par.dod*par.eff||1);const yieldKW=b.yieldPerKW;const opts=[option('ON-GRID',actualKW,par.ongridRate,0,par.amcOnGrid,par,yieldKW),option('HYBRID',actualKW,par.hybridRate,batteryRequired,par.amcHybrid,par,yieldKW),option('OFF-GRID',Math.max(actualKW,par.monthlyUnits/30/4.5),par.offgridRate,batteryRequired,par.amcHybrid,par,yieldKW)];return{...b,demandAnnual,demandKW,recommendedKW:actualKW,panels,options:opts,batteryRequired,monthlyUnits:par.monthlyUnits,tariff:par.tariff,params:par,source:state.climatology.source}}
function esc(s){return String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}
function render(r){resultsPanel.hidden=false;hRecommended.textContent=NUM(r.recommendedKW,2)+' kWp';hRecommendedSub.textContent=`${r.panels} × ${r.params.panelW} W · roof maximum ${NUM(r.roofKW,2)} kWp · consumption ${INT(r.monthlyUnits)} units/month`;mRoof.textContent=NUM(state.footprintAreaM2,0)+' m²';mPanels.textContent=INT(r.panels);mRoofMax.textContent=NUM(r.roofKW,2)+' kWp';mAnnual.textContent=INT(r.options[0].annualGen)+' kWh';mSavings.textContent=INR(r.options[0].annualSavings);mYield.textContent=INT(r.yieldPerKW)+' kWh/kWp/yr';quoteGrid.innerHTML=r.options.map((o,i)=>`<div class="quote-card ${i===0?'recommended':''}"><div class="quote-name">${o.name}${i===0?'<span class="badge">RECOMMENDED</span>':''}</div><div class="quote-main">${NUM(o.kw,2)} kWp</div><div class="quote-row"><span>Panels</span><b>${INT(Math.round(o.kw*1000/r.params.panelW))}</b></div><div class="quote-row"><span>Battery</span><b>${o.batteryKWh?NUM(o.batteryKWh,1)+' kWh':'Not required'}</b></div><div class="quote-row"><span>Solar system</span><b>${INR(o.baseCost)}</b></div><div class="quote-row"><span>Battery</span><b>${INR(o.batteryCost)}</b></div><div class="quote-row"><span>Installation/civil</span><b>${INR(o.installation)}</b></div><div class="quote-total"><span>Total incl. GST</span><b>${INR(o.grand)}</b></div><div class="quote-row"><span>Subsidy (editable)</span><b>${o.subsidy?INR(o.subsidy):'—'}</b></div><div class="quote-total"><span>Net investment</span><b>${INR(o.netInvestment)}</b></div><div class="quote-row"><span>Annual generation</span><b>${INT(o.annualGen)} kWh</b></div><div class="quote-row"><span>Simple payback*</span><b>${o.payback?NUM(o.payback,1)+' yrs':'—'}</b></div><div class="quote-row"><span>AMC / year</span><b>${INR(o.amc)}</b></div></div>`).join('');
const ctx=document.getElementById('monthlyChart');if(monthlyChart)monthlyChart.destroy();monthlyChart=new Chart(ctx,{type:'bar',data:{labels:r.rows.map(x=>x.month),datasets:[{label:'Generation (kWh)',data:r.rows.map(x=>Math.round(x.monthlyKWh)),backgroundColor:'#E8A33D',borderRadius:4}]},options:{plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}});
const c2=document.getElementById('climateChart');if(climateChart)climateChart.destroy();climateChart=new Chart(c2,{data:{labels:r.rows.map(x=>x.month),datasets:[{type:'bar',label:'Irradiance kWh/m²/day',data:r.rows.map(x=>x.ghi),backgroundColor:'#3FB8AF',yAxisID:'y'},{type:'line',label:'Temperature °C',data:r.rows.map(x=>x.temp),borderColor:'#E8654B',yAxisID:'y1',tension:.3}]},options:{scales:{y:{position:'left'},y1:{position:'right',grid:{display:false}}}}});
monthlyTable.innerHTML='<tr><th>Month</th><th>Solar resource</th><th>Temp</th><th>PR</th><th>Generation</th></tr>'+r.rows.map(x=>`<tr><td>${x.month}</td><td>${NUM(x.ghi,2)}</td><td>${NUM(x.temp,1)}°C</td><td>${NUM(x.pr*100,0)}%</td><td>${INT(x.monthlyKWh)} kWh</td></tr>`).join('');disclaimer.textContent=`Preliminary estimate using ${r.source}. Roof maximum uses ${(r.params.packing*100).toFixed(0)}% usable area and ${r.params.panelW} W panels. *Payback uses a simple avoided-energy-value model at ₹${NUM(r.tariff,2)}/unit; actual TANGEDCO billing, export credit/net-metering, demand pattern, subsidy, approvals and taxes may change savings. Final quote requires site survey.`}
runBtn.addEventListener('click',async()=>{runBtn.disabled=true;statusMsg.textContent='Fetching solar resource and preparing three quotation options…';try{const la=+lat.value,lo=+lon.value;state.climatology=await climate(la,lo);state.results=calculate(state.footprintAreaM2,state.climatology.monthly,inputs());render(state.results);statusMsg.textContent='Quotation ready. Review the three options and export the PDF.'}catch(e){statusMsg.textContent='Error: '+e.message}finally{runBtn.disabled=false}});
downloadCsv.addEventListener('click',()=>{const r=state.results;if(!r)return;let csv='Customer,Site,Latitude,Longitude,Roof area m2,Usable area m2,Roof max kWp,Recommended kWp,Panels,Annual generation kWh\n';csv+=`"${customerName.value}","${customerAddress.value.replaceAll('"','""')}",${lat.value},${lon.value},${state.footprintAreaM2.toFixed(2)},${r.usable.toFixed(2)},${r.roofKW.toFixed(2)},${r.recommendedKW.toFixed(2)},${r.panels},${r.options[0].annualGen.toFixed(0)}\n\nOption,kWp,Battery kWh,System cost,Battery cost,Installation,Total incl GST,Subsidy,Net investment,Annual generation,Annual savings,Payback years,AMC\n`;r.options.forEach(o=>csv+=`${o.name},${o.kw.toFixed(2)},${o.batteryKWh.toFixed(2)},${o.baseCost.toFixed(0)},${o.batteryCost.toFixed(0)},${o.installation.toFixed(0)},${o.grand.toFixed(0)},${o.subsidy.toFixed(0)},${o.netInvestment.toFixed(0)},${o.annualGen.toFixed(0)},${o.annualSavings.toFixed(0)},${o.payback?o.payback.toFixed(2):''},${o.amc.toFixed(0)}\n`);csv+='\nMonth,Solar resource kWh/m2/day,Temperature C,PR,Generation kWh\n';r.rows.forEach(x=>csv+=`${x.month},${x.ghi.toFixed(3)},${x.temp.toFixed(2)},${x.pr.toFixed(3)},${x.monthlyKWh.toFixed(1)}\n`);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='solar_quotation_data.csv';a.click()});
downloadPdf.addEventListener('click',()=>{
 const r=state.results;if(!r)return;
 const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4'});
 const company=document.getElementById('companyName').value||'Solar Energy';
 const proposal=document.getElementById('proposalNo').value||`MSR-SOLAR-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
 document.getElementById('proposalNo').value=proposal;
 const customer=customerName.value||'Customer';
 const phone=customerPhone.value||'—';
 const site=customerAddress.value||'Musiri, Trichy, Tamil Nadu';
 const companyPhone=document.getElementById('companyPhone').value||'—';
 const companyEmail=document.getElementById('companyEmail').value||'—';
 const companyAddress=document.getElementById('companyAddress').value||'Musiri, Trichy, Tamil Nadu';
 const payment=document.getElementById('paymentTerms').value||'—';
 const warranty=document.getElementById('warrantyTerms').value||'—';
 const terms=document.getElementById('termsConditions').value||'—';
 let y=18;
 const margin=14;
 const pageW=210;
 function header(title){doc.setFillColor(17,26,40);doc.rect(0,0,pageW,25,'F');doc.setTextColor(255,255,255);doc.setFontSize(16);doc.setFont(undefined,'bold');doc.text(company,margin,11);doc.setFontSize(8);doc.setFont(undefined,'normal');doc.text(companyAddress,margin,17);doc.text(`${companyPhone} | ${companyEmail}`,margin,21);doc.setTextColor(20,30,40);y=32;doc.setFontSize(15);doc.setFont(undefined,'bold');doc.text(title,margin,y);y+=7;doc.setFont(undefined,'normal');}
 function footer(){const n=doc.internal.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor(110,120,130);doc.text(`Preliminary quotation • ${proposal} • Page ${i} of ${n}`,margin,290);}}
 function ensure(h=8){if(y+h>282){doc.addPage();header('SOLAR ENERGY PROPOSAL');}}
 function line(label,value){ensure(7);doc.setFontSize(8);doc.setTextColor(95,105,115);doc.text(label,margin,y);doc.setTextColor(25,35,45);doc.setFont(undefined,'bold');doc.text(String(value),75,y);doc.setFont(undefined,'normal');y+=6;}
 function section(t){ensure(12);doc.setFillColor(232,163,61);doc.rect(margin,y-4,182,7,'F');doc.setTextColor(20,20,20);doc.setFontSize(9);doc.setFont(undefined,'bold');doc.text(t,margin+3,y+1);doc.setFont(undefined,'normal');y+=9;}
 function wrapped(text,x,w,size=8){ensure(12);doc.setFontSize(size);doc.setTextColor(40,50,60);const lines=doc.splitTextToSize(String(text),w);for(const l of lines){ensure(5);doc.text(l,x,y);y+=4.3;}return lines.length;}
 header('SOLAR ENERGY PROPOSAL');
 line('Proposal No.',proposal);line('Proposal Date',new Date().toLocaleDateString('en-IN'));const validity=new Date(Date.now()+r.params.validityDays*86400000).toLocaleDateString('en-IN');line('Validity',`${r.params.validityDays} days · valid until ${validity}`);
 section('CLIENT DETAILS');line('Customer',customer);line('Phone',phone);line('Site',site);line('Coordinates',`${lat.value||'—'}, ${lon.value||'—'}`);
 section('SITE & ROOF ANALYSIS');line('Roof footprint',`${NUM(state.footprintAreaM2,1)} m² (${INT(state.footprintAreaM2*10.764)} sq.ft)`);line('Usable roof estimate',`${NUM(r.usable,1)} m² (${INT(r.usable*10.764)} sq.ft)`);line('Roof maximum capacity',`${NUM(r.roofKW,2)} kWp`);line('Recommended system',`${NUM(r.recommendedKW,2)} kWp`);line('Panel configuration',`${r.panels} × ${r.params.panelW} W`);line('Monthly consumption',`${INT(r.monthlyUnits)} units`);line('Annual consumption',`${INT(r.monthlyUnits*12)} units`);
 section('SYSTEM OPTIONS & COMMERCIAL SUMMARY');
 const x0=margin, col=[x0,62,103,145];doc.setFontSize(7.5);doc.setFont(undefined,'bold');['Option','System','Battery','Total incl. GST'].forEach((t,i)=>doc.text(t,col[i],y));doc.setFont(undefined,'normal');y+=6;
 r.options.forEach(o=>{ensure(7);doc.text(o.name,col[0],y);doc.text(`${NUM(o.kw,2)} kWp`,col[1],y);doc.text(o.batteryKWh?`${NUM(o.batteryKWh,1)} kWh`:'N/A',col[2],y);doc.text(INR(o.grand),col[3],y);y+=6;});
 section('DETAILED BILL OF MATERIALS – RECOMMENDED ON-GRID SYSTEM');
 const rec=r.options[0];const items=[
 ['Solar panels',`${r.panels} Nos`,r.panels,0],
 ['Solar mounting structures','Set',1,0],
 ['On-grid inverter','Nos',1,0],
 ['DC cables','Metres','As per site',0],
 ['AC cables','Metres','As per site',0],
 ['DC distribution box','Nos',1,0],
 ['AC distribution box','Nos',1,0],
 ['Solar accessories / MC4 / lugs','Set','As per site',0],
 ['Surge protective devices','Set',2,0],
 ['Earthing system','Set',3,0],
 ['Lightning arrester','Set',1,0],
 ['Remote monitoring system','Set',1,0],
 ['Electrical accessories / PVC duct','Set','As per site',0],
 ['Project management, installation & commissioning','LS',1,rec.installation]
 ];
 doc.setFontSize(7);doc.setFont(undefined,'bold');['Description','Unit','Qty','Amount'].forEach((t,i)=>doc.text(t,[margin,90,125,160][i],y));doc.setFont(undefined,'normal');y+=6;
 items.forEach(it=>{ensure(7);doc.text(it[0],[margin][0],y);doc.text(String(it[1]),90,y);doc.text(String(it[2]),125,y);doc.text(it[3]?INR(it[3]):'Included',160,y);y+=5.5;});
 y+=2;line('Solar system package',INR(rec.baseCost));line('Installation / civil allowance',INR(rec.installation));line('Subtotal before GST',INR(rec.preGST));line(`GST (${r.params.gst}%)`,INR(rec.grand-rec.preGST));doc.setFont(undefined,'bold');line('TOTAL PROJECT VALUE',INR(rec.grand));line('Editable subsidy',rec.subsidy?INR(rec.subsidy):'Not applied');line('ACTUAL INVESTMENT AFTER SUBSIDY',INR(rec.netInvestment));doc.setFont(undefined,'normal');
 section('ENERGY GENERATION & SAVINGS');line('Estimated annual generation',`${INT(rec.annualGen)} kWh`);line('Specific yield',`${INT(r.yieldPerKW)} kWh/kWp/year`);line('Estimated annual energy value',INR(rec.annualSavings));line('Simple payback',rec.payback?`${NUM(rec.payback,1)} years`:'—');line('Annual AMC',INR(rec.amc));
 section('MONTHLY GENERATION ESTIMATE');
 doc.setFontSize(7.5);doc.setFont(undefined,'bold');['Month','Solar resource','Temperature','PR','Generation'].forEach((t,i)=>doc.text(t,[margin,48,88,125,151][i],y));doc.setFont(undefined,'normal');y+=5.5;
 r.rows.forEach(x=>{ensure(6);doc.text(x.month,margin,y);doc.text(NUM(x.ghi,2),48,y);doc.text(`${NUM(x.temp,1)} °C`,88,y);doc.text(`${NUM(x.pr*100,0)}%`,125,y);doc.text(`${INT(x.monthlyKWh)} kWh`,151,y);y+=5;});
 section('PAYMENT TERMS');wrapped(payment,margin,182,8);
 section('WARRANTY & QUALITY');wrapped(warranty,margin,182,8);wrapped('Use only the actual manufacturer warranties and approved product specifications in the final issued quotation. Final equipment brands/models should be selected from the supplier database.',margin,182,8);
 section('TERMS & CONDITIONS');wrapped(terms,margin,182,8);wrapped('Final system design, structural adequacy, electrical protection, shading, roof condition, utility approvals/net-metering, subsidy eligibility, taxes and final commercial pricing are subject to site verification and applicable requirements.',margin,182,8);
 section('CUSTOMER SCOPE / IMPORTANT NOTE');wrapped('This proposal is a preliminary quotation based on the supplied roof footprint and design assumptions. Physical site survey and electrical/structural verification are required before purchase order and final engineering.',margin,182,8);
 footer();doc.save(`${proposal}_solar_quotation.pdf`);
});
