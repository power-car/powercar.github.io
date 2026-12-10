/* Dataset-specific charts, extracted from the active paper table rows. */
(() => {
  const data = window.POWERCAR_QUANTITATIVE;
  const root = document.getElementById('quantitative-charts');
  if (!data || !root) return;
  const dataset = document.getElementById('quantitative-dataset');
  const ns = 'http://www.w3.org/2000/svg';
  const color = method => method === 'PowerCAR' ? '#9163b9' : method === 'PowerACD' ? '#d65b91' : '#a5b0c3';
  function element(name, attrs, text) {
    const e = document.createElementNS(ns, name);
    Object.entries(attrs || {}).forEach(([k,v]) => e.setAttribute(k,v));
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function niceMax(value) {
    const power = 10 ** Math.floor(Math.log10(value));
    return [1,2,2.5,5,10].find(x => x * power >= value) * power;
  }
  function tick(value) {
    if (value >= 1000) return `${value / 1000}k`;
    return String(Number(value.toPrecision(3)));
  }
  function draw(card, table, metricIndex) {
    const index = Number(dataset.value);
    const metric = table.metrics[metricIndex];
    const log = metric.id === 'runtime';
    const values = table.rows.map(row => row.values[index][metricIndex]);
    const max = metric.id === 'coverage' ? 100 : niceMax(Math.max(...values));
    const left=132, right=435, top=27, rowHeight=32, axis=top+table.rows.length*rowHeight+2;
    const svg=element('svg',{viewBox:`0 0 550 ${axis+48}`,role:'img','aria-label':`${table.title}: ${metric.label}, ${data.datasets[index]}. ${metric.direction==='up'?'Higher':'Lower'} is better.`});
    svg.append(element('title',{},svg.getAttribute('aria-label')));
    const x=v => log ? left+(Math.log10(v)+2)/4*(right-left) : left+v/max*(right-left);
    const ticks=log ? [.01,.1,1,10,100] : [0,max/4,max/2,3*max/4,max];
    ticks.forEach(value => {
      const pos=x(value);
      svg.append(element('line',{x1:pos,x2:pos,y1:top-13,y2:axis,stroke:'#e8e9ed','stroke-width':1}));
      svg.append(element('text',{x:pos,y:axis+23,'text-anchor':'middle',class:'quant-tick'},tick(value)));
    });
    table.rows.forEach((row,i)=> {
      const value=values[i], y=top+i*rowHeight+9, ours=row.method.startsWith('Power');
      const group=element('g',{'aria-label':`${row.method}: ${row.display[index][metricIndex]}`});
      group.append(element('title',{},`${row.method} · ${data.datasets[index]} · ${metric.label}: ${row.display[index][metricIndex]}`));
      group.append(element('text',{x:left-12,y:y+5,'text-anchor':'end',class:ours?'quant-method quant-ours':'quant-method',fill:ours?color(row.method):'#505665'},row.method));
      if (log) {
        group.append(element('circle',{cx:x(value),cy:y,r:ours?5.5:4.5,fill:color(row.method)}));
      } else if (value === 0) {
        group.append(element('circle',{cx:left,cy:y,r:4,fill:color(row.method),stroke:'white','stroke-width':1}));
      } else {
        group.append(element('rect',{x:left,y:y-7,width:Math.max(1,x(value)-left),height:14,rx:3,fill:color(row.method)}));
      }
      group.append(element('text',{x:532,y:y+5,'text-anchor':'end',class:ours?'quant-value quant-ours':'quant-value'},row.display[index][metricIndex]));
      svg.append(group);
    });
    const direction=metric.direction==='up'?'Higher is better ↑':'Lower is better ↓';
    card.querySelector('.quant-chart-meta').textContent=`${metric.label} · ${metric.id==='coverage'?'τ = 0.01 · ':''}${direction}${log?' · log scale':''}`;
    card.querySelector('.quant-chart-plot').replaceChildren(svg);

  }
  data.tables.forEach((table,i)=> {
    const card=document.createElement('article');card.className='quant-card';
    const heading=document.createElement('h3');heading.textContent=table.title;heading.className='quant-card-title';
    const kicker=document.createElement('p');kicker.className='quant-table-label';kicker.textContent=`Table ${i+1}`;
    const header=document.createElement('div');header.className='quant-card-header';const text=document.createElement('div');text.append(kicker,heading);header.append(text);
    const select=document.createElement('select');select.className='quant-metric';select.setAttribute('aria-label',`${table.title} metric`);
    table.metrics.forEach((m,j)=>{const option=document.createElement('option');option.value=j;option.textContent=m.label;select.append(option);});select.value=table.defaultMetric;
    if(table.metrics.length>1) header.append(select);
    const meta=document.createElement('p');meta.className='quant-chart-meta';
    const plot=document.createElement('div');plot.className='quant-chart-plot';
    card.append(header,meta,plot);root.append(card);
    const update=()=>draw(card,table,Number(select.value));select.addEventListener('change',update);dataset.addEventListener('change',update);update();
  });
})();
