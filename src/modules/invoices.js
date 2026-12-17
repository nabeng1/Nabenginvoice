import "../runtime.js";

async function niGenerateInvoiceNumber(){
  if(!NI.state.niSupabase||!NI.state.niSession)return;
  const year=new Date().getFullYear();
  const prefix=`INV-${year}-`;
  const {data,error}=await NI.state.niSupabase.from('invoices').select('invoice_number').eq('user_id',NI.state.niSession.id).like('invoice_number',prefix+'%').order('invoice_number',{ascending:false}).limit(1);
  if(error){console.warn('Invoice number generation failed:',error.message);return;}
  const last=String(data?.[0]?.invoice_number||'');
  const n=parseInt(last.replace(prefix,''),10)||0;
  const el=NI.$('invNumber');
  if(el && !el.value.trim())el.value=prefix+String(n+1).padStart(4,'0');
}
async function niLoadInvoiceHistory(){
  const list=NI.$('invoiceHistoryList'); if(!list||!NI.state.niSupabase||!NI.state.niSession)return;
  list.innerHTML='<div class="ni-history-empty">Loading invoices...</div>';
  const fields='id,invoice_number,client_name,invoice_date,due_date,total,amount_paid,balance_due,currency,status,payment_date,payment_method,created_at';
  let data=[],from=0,batch=1000,error=null;
  while(true){
    const page=await NI.state.niSupabase.from('invoices').select(fields).eq('user_id',NI.state.niSession.id).order('created_at',{ascending:false}).range(from,from+batch-1);
    if(page.error){error=page.error;break;}
    data=data.concat(page.data||[]);
    if(!page.data||page.data.length<batch)break;
    from+=batch;
  }
  if(error){ console.error(error); list.innerHTML=`<div class="ni-history-empty">Unable to load invoice history: ${NI.niEscape(error.message)}</div>`; return; }
  if(!data.length){ window.niAllInvoiceHistoryData=[]; window.niInvoiceHistoryData=[]; list.innerHTML='<div class="ni-history-empty">No invoices yet. Create your first invoice and it will appear here.</div>'; niPopulateInvoiceYears([]); niUpdateYearArchiveSummary([],String(new Date().getFullYear())); niRenderHomeRecentInvoices(); return; }
  window.niAllInvoiceHistoryData=data.map(inv=>({...inv,status:NI.niCalculateStatus(inv.total,inv.amount_paid,inv.due_date,inv.status)}));
  niPopulateInvoiceYears(window.niAllInvoiceHistoryData);
  NI.niRenderInvoiceHistory();
  niRenderHomeRecentInvoices();
}

function niRenderHomeRecentInvoices(){
  const tbody=NI.$('homeRecentInvoices'); if(!tbody)return;
  const data=window.niAllInvoiceHistoryData||window.niInvoiceHistoryData||[];
  const rows=data.slice(0,5);
  if(!rows.length){
    tbody.innerHTML='<tr><td colspan="5" class="ni-table-empty">No saved invoices yet. Create an invoice and it will appear here.</td></tr>';
    niUpdateHomeDashboard(data);
    return;
  }
  tbody.innerHTML=rows.map(inv=>{
    const status=(inv.status||'unpaid').toLowerCase();
    const statusLabel=status==='partial'?'Partial':status.charAt(0).toUpperCase()+status.slice(1);
    const dateStr=inv.invoice_date||inv.created_at||'—';
    const prettyDate=String(dateStr).slice(0,10);
    return `<tr data-home-open-invoice="${NI.niEscape(inv.id)}">
      <td><strong>${NI.niEscape(inv.invoice_number||'—')}</strong></td>
      <td>${NI.niEscape(prettyDate)}</td>
      <td>${NI.niEscape(inv.client_name||'No client')}</td>
      <td><strong>${NI.niEscape(inv.currency||'Ghc')} ${NI.niMoney(inv.total)}</strong></td>
      <td><span class="ni-status-pill ${NI.niEscape(status)}">${NI.niEscape(statusLabel)}</span></td>
    </tr>`;
  }).join('');
  tbody.querySelectorAll('[data-home-open-invoice]').forEach(row=>{
    row.onclick=()=>NI.niOpenSavedInvoice(row.dataset.homeOpenInvoice);
  });
  niUpdateHomeDashboard(data);
}

function niUpdateHomeDashboard(data){
  const invs=data||window.niInvoiceHistoryData||[];
  const currency=(invs[0]&&invs[0].currency)||'Ghc';
  const totalRev=invs.reduce((s,x)=>s+(Number(x.total)||0),0);
  const paidCount=invs.filter(x=>{
    const st=(x.status||'').toLowerCase();
    return st==='paid'||(Number(x.amount_paid||0)>=Number(x.total||0)&&Number(x.total)>0);
  }).length;
  const clients=new Set(invs.map(x=>(x.client_name||'').trim().toLowerCase()).filter(Boolean)).size;
  const paidRate=invs.length?Math.round((paidCount/invs.length)*100):0;

  const set=(id,val)=>{const el=NI.$(id); if(el)el.textContent=val;};
  set('kpiRevenue',currency+' '+NI.niMoney(totalRev));
  set('kpiInvoices',String(invs.length));
  set('kpiClients',String(clients));
  set('kpiLoyalty',paidRate+'%');
  set('kpiRevenueDelta',invs.length?`from ${invs.length} invoices`:'No data yet');
  set('kpiInvoicesDelta',invs.length?'all time':'—');
  set('kpiClientsDelta',clients?'unique':'—');
  set('kpiLoyaltyDelta',invs.length?`${paidCount} paid`:'—');
  ['kpiRevenueDelta','kpiInvoicesDelta','kpiClientsDelta','kpiLoyaltyDelta'].forEach(id=>{
    const el=NI.$(id); if(el){ el.classList.remove('up','down'); el.classList.add(invs.length?'up':'neutral'); }
  });

  // Monthly revenue chart (last 9 months, including current)
  // Default selection = current month. Bars are clickable to switch months.
  const chart=NI.$('monthlyRevenueChart');
  if(chart){
    const months=[];
    const now=new Date();
    const currentKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    for(let i=8;i>=0;i--){
      const d=new Date(now.getFullYear(),now.getMonth()-i,1);
      const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
      const label=d.toLocaleString('en',{month:'short'});
      const fullLabel=d.toLocaleString('en',{month:'long',year:'numeric'});
      months.push({key,label,fullLabel,total:0});
    }
    invs.forEach(inv=>{
      const raw=inv.invoice_date||inv.created_at||'';
      if(!raw)return;
      const d=new Date(raw);
      if(isNaN(d.getTime()))return;
      const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
      const m=months.find(x=>x.key===key);
      if(m)m.total+=Number(inv.total)||0;
    });

    // Keep previous selection if still in range; otherwise use current month
    const prevKey=NI.state.niSelectedRevenueMonth;
    const selectedKey=(prevKey&&months.some(m=>m.key===prevKey))?prevKey:currentKey;
    NI.state.niSelectedRevenueMonth=selectedKey;
    NI.state.niRevenueMonths=months;
    NI.state.niRevenueCurrency=currency;

    const max=Math.max(...months.map(m=>m.total),1);
    chart.innerHTML=months.map((m)=>{
      const isSelected=m.key===selectedKey;
      const h=m.total>0?Math.max(10,Math.round((m.total/max)*140)):6;
      return `<div class="ni-bar-col" data-month-key="${NI.niEscape(m.key)}" role="button" tabindex="0" title="${NI.niEscape(m.fullLabel)}: ${NI.niEscape(currency)} ${NI.niMoney(m.total)}" style="cursor:pointer">
        <div class="ni-bar ${isSelected?'is-peak is-selected':''}" style="height:${h}px"></div>
        <span class="ni-bar-label ${isSelected?'is-selected-label':''}">${NI.niEscape(m.label)}</span>
      </div>`;
    }).join('');

    const selected=months.find(m=>m.key===selectedKey)||months[months.length-1];
    const monthName=selected
      ? selected.fullLabel.split(' ')[0]
      : now.toLocaleString('en',{month:'long'});
    set('monthlyRevenueTitle', monthName + ' Revenue');
    set('monthlyRevenueTotal',currency+' '+NI.niMoney(selected?selected.total:0));
    set('monthlyRevenueBadge',selected?selected.fullLabel:now.getFullYear().toString());

    // Click / keyboard: move blue selection + update that month's total
    chart.querySelectorAll('.ni-bar-col').forEach(col=>{
      const activate=()=>{
        const key=col.getAttribute('data-month-key');
        if(!key||key===NI.state.niSelectedRevenueMonth)return;
        NI.state.niSelectedRevenueMonth=key;
        NI.niUpdateHomeDashboard(invs);
      };
      col.addEventListener('click',activate);
      col.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){ e.preventDefault(); activate(); }
      });
    });
  }

  // Activities from recent invoices
  const act=NI.$('homeActivities');
  if(act){
    const recent=invs.slice(0,4);
    if(!recent.length){
      act.innerHTML='<li class="ni-activity-empty">Recent activity will appear here after you create invoices.</li>';
    }else{
      act.innerHTML=recent.map((inv,i)=>{
        const status=(inv.status||'unpaid').toLowerCase();
        const isPaid=status==='paid';
        const cls=isPaid?'green':(status==='overdue'?'orange':'blue');
        const icon=isPaid?'fa-check':'fa-file-invoice';
        const title=isPaid
          ? `Payment received for ${NI.niEscape(inv.invoice_number||'invoice')}`
          : `${NI.niEscape(inv.client_name||'Client')} · ${NI.niEscape(inv.invoice_number||'New invoice')}`;
        const desc=isPaid
          ? `Invoice marked as paid`
          : `Invoice created · ${NI.niEscape(inv.currency||'Ghc')} ${NI.niMoney(inv.total)}`;
        const when=inv.created_at?String(inv.created_at).slice(0,16).replace('T',' '):(inv.invoice_date||'');
        return `<li class="ni-activity-item">
          <span class="ni-activity-dot ${cls}"><i class="fas ${icon}"></i></span>
          <div class="ni-activity-body">
            <strong>${title}</strong>
            <span>${desc}</span>
            <small>${NI.niEscape(when)}</small>
          </div>
        </li>`;
      }).join('');
    }
  }

  // Sync user pill
  const nameEl=NI.$('dashUserName');
  const homeName=NI.$('dashUserNameHome');
  if(nameEl&&homeName)homeName.textContent=nameEl.textContent||'User';
}

function niInvoiceYear(inv){
  const raw=inv.invoice_date||inv.created_at||'';
  const match=String(raw).match(/^(\d{4})/);
  return match?Number(match[1]):new Date().getFullYear();
}

function niPopulateInvoiceYears(invoices){
  const select=NI.$('invoiceHistoryYear'); if(!select)return;
  const currentYear=new Date().getFullYear();
  const previous=window.niArchiveYearInitialized?select.value:String(currentYear);
  const years=new Set([currentYear, ...((invoices||[]).map(niInvoiceYear))]);
  const sorted=[...years].filter(Number.isFinite).sort((a,b)=>b-a);
  select.innerHTML='<option value="all">All years</option>'+sorted.map(y=>`<option value="${y}">${y}</option>`).join('');
  select.value=(previous==='all'||sorted.includes(Number(previous)))?previous:String(currentYear);
  window.niArchiveYearInitialized=true;
}

function niUpdateYearArchiveSummary(rows,year){
  const total=(rows||[]).reduce((sum,x)=>sum+(Number(x.total)||0),0);
  const collected=(rows||[]).reduce((sum,x)=>sum+(Number(x.amount_paid)||0),0);
  const balance=(rows||[]).reduce((sum,x)=>sum+NI.niBalance(x.total,x.amount_paid),0);
  const set=(id,value)=>{const el=NI.$(id);if(el)el.textContent=value;};
  const currency=rows?.[0]?.currency||'Ghc';
  set('invoiceArchiveTitle',year==='all'?'All Years':`Year ${year}`);
  set('invoiceArchiveCount',String(rows?.length||0));
  set('invoiceArchiveTotal',`${currency} ${NI.niMoney(total)}`);
  set('invoiceArchiveCollected',`${currency} ${NI.niMoney(collected)}`);
  set('invoiceArchiveBalance',`${currency} ${NI.niMoney(balance)}`);
}

function niRenderInvoiceHistory(){
  const list=NI.$('invoiceHistoryList'); if(!list)return;
  const q=(NI.$('invoiceHistorySearch')?.value||'').trim().toLowerCase();
  const filter=NI.$('invoiceHistoryStatus')?.value||'all';
  const year=NI.$('invoiceHistoryYear')?.value||String(new Date().getFullYear());
  const all=window.niAllInvoiceHistoryData||[];
  const yearRows=all.filter(inv=>year==='all'||niInvoiceYear(inv)===Number(year));
  window.niInvoiceHistoryData=yearRows;
  niUpdateYearArchiveSummary(yearRows,year);
  const rows=yearRows.filter(inv=>{
    const matchesSearch=!q || String(inv.invoice_number||'').toLowerCase().includes(q) || String(inv.client_name||'').toLowerCase().includes(q);
    return matchesSearch && (filter==='all'||inv.status===filter);
  });
  if(!rows.length){ list.innerHTML='<div class="ni-history-empty">No invoices match your filter.</div>'; return; }
  list.innerHTML=rows.map(inv=>{
    const paid=Number(inv.amount_paid)||0, balance=NI.niBalance(inv.total,paid), status=inv.status;
    const due=inv.due_date?`Due ${NI.niEscape(inv.due_date)}`:'No due date';
    return `<div class="ni-history-item">
      <div class="ni-history-main"><strong>${NI.niEscape(inv.invoice_number||'Untitled invoice')}</strong><span>${NI.niEscape(inv.client_name||'No client')} • ${NI.niEscape(inv.invoice_date||'No date')}</span></div>
      <div class="ni-history-status"><span class="ni-status ni-status-${status}">${status==='partial'?'Partially Paid':status.charAt(0).toUpperCase()+status.slice(1)}</span><small>${due}</small></div>
      <div class="ni-history-total"><strong>${NI.niEscape(inv.currency||'Ghc')} ${NI.niMoney(inv.total)}</strong><small>Paid ${NI.niMoney(paid)} • Balance ${NI.niMoney(balance)}</small></div>
      <div class="ni-history-actions"><button class="ni-history-action primary" data-open-invoice="${inv.id}">Open</button><button class="ni-history-action" data-record-payment="${inv.id}">Payment</button><button class="ni-history-action" data-receipt-invoice="${inv.id}">Receipt</button>${status==='overdue'?`<button class="ni-history-action" data-reminder-invoice="${inv.id}">Reminder</button>`:''}<button class="ni-history-action danger" data-delete-invoice="${inv.id}">Delete</button></div>
    </div>`;
  }).join('');
  list.querySelectorAll('[data-open-invoice]').forEach(btn=>btn.onclick=()=>NI.niOpenSavedInvoice(btn.dataset.openInvoice));
  list.querySelectorAll('[data-delete-invoice]').forEach(btn=>btn.onclick=()=>NI.niDeleteInvoice(btn.dataset.deleteInvoice));
  list.querySelectorAll('[data-record-payment]').forEach(btn=>btn.onclick=()=>NI.niOpenPaymentModal(btn.dataset.recordPayment));
  list.querySelectorAll('[data-receipt-invoice]').forEach(btn=>btn.onclick=()=>NI.niShowReceiptForInvoice(btn.dataset.receiptInvoice));
  list.querySelectorAll('[data-reminder-invoice]').forEach(btn=>btn.onclick=()=>NI.niSendOverdueReminder(btn.dataset.reminderInvoice));
}

async function niOpenSavedInvoice(id){
  const {data,error}=await NI.state.niSupabase.from('invoices').select('*').eq('id',id).eq('user_id',NI.state.niSession.id).single();
  if(error){alert(error.message);return;}
  NI.state.niEditingInvoiceId=data.id; NI.state.niCurrentInvoice=data;
  const allItems=Array.isArray(data.items)?data.items:[];
  const workItem=allItems.find(x=>x && x.category==='workmanship');
  const materialItems=allItems.filter(x=>x && x.category!=='workmanship').map(x=>({qty:x.qty||'',desc:x.desc||'',rate:x.rate??''}));
  NI.state.items=materialItems.length?materialItems:[{qty:'',desc:'',rate:''}];
  const set=(id,val)=>{const el=NI.$(id);if(el)el.value=val??'';};
  NI.niApplySignatureToEditor(data.signature_url||NI.state.niProfile?.signature_url||'');set('invoiceCustomer',data.customer_id||'');set('clientName',data.client_name);set('clientAddress',data.client_address);set('clientNumber',data.client_number);set('invDate',data.invoice_date);set('invNumber',data.invoice_number);set('currency',data.currency||'Ghc');set('invDueDate',data.due_date);set('invAmountPaid',data.amount_paid??0);set('invPaymentDate',data.payment_date);set('invPaymentMethod',data.payment_method);set('invPaymentStatus',NI.niNormalStatus(data.status));set('invDiscountType',data.discount_type||'none');set('invDiscountValue',data.discount_value??0);set('invTaxRate',data.tax_rate??0);
  set('workmanshipDesc', workItem?.desc || '');
  set('workmanshipAmount', workItem?.rate ?? 0);
  NI.niOpenEditor(); NI.renderItemRows(); NI.renderPreview(); NI.niUpdatePaymentPreview();
}

async function niDeleteInvoice(id){
  if(!confirm('Delete this saved invoice from your history?'))return;
  const {error}=await NI.state.niSupabase.from('invoices').delete().eq('id',id).eq('user_id',NI.state.niSession.id);
  if(error){alert(error.message);return;}
  if(NI.state.niEditingInvoiceId===id)NI.state.niEditingInvoiceId=null;
  await NI.niLoadInvoiceHistory();
}

function niNewInvoice(){
  NI.state.niEditingInvoiceId=null; NI.state.niCurrentInvoice=null;
  NI.state.items=Array.from({length:10},()=>({qty:'',desc:'',rate:''}));
  ['invoiceCustomer','clientName','clientAddress','clientNumber','invNumber','invDueDate','invPaymentDate','workmanshipDesc'].forEach(id=>{const el=NI.$(id);if(el)el.value='';});
  NI.$('invDate').value=NI.niToday();
  NI.$('invDueDate').value=NI.niToday();
  NI.$('currency').value='Ghc';
  NI.$('invAmountPaid').value='0';
  NI.$('invPaymentStatus').value='unpaid';
  NI.$('invPaymentMethod').value='';
  NI.$('invDiscountType').value='none';NI.$('invDiscountValue').value='';NI.$('invTaxRate').value='';
  if(NI.$('workmanshipAmount'))NI.$('workmanshipAmount').value='';
  NI.renderItemRows(); NI.renderPreview(); NI.niUpdatePaymentPreview();
  NI.niGenerateInvoiceNumber();
}

async function niSaveInvoiceRecord(){
  if(!NI.state.niSupabase||!NI.state.niSession)return null;
  const cleanItems=NI.state.items.filter(x=>x.qty||x.desc||x.rate).map(x=>({qty:x.qty||'',desc:x.desc||'',rate:x.rate||'',category:'material'}));
  const workAmt=Math.max(0,Number(NI.$('workmanshipAmount')?.value)||0);
  const workDesc=(NI.$('workmanshipDesc')?.value||'').trim()||'Workmanship';
  if(workAmt>0){
    cleanItems.push({qty:'1',desc:workDesc,rate:String(workAmt),category:'workmanship'});
  }
  const pricing=NI.niPricingSummary(cleanItems);
  const total=pricing.total;
  const amountPaid=Math.min(total,Math.max(0,Number(NI.$('invAmountPaid')?.value)||0));
  const dueDate=NI.$('invDueDate')?.value||null;
  const status=NI.niCalculateStatus(total,amountPaid,dueDate,NI.$('invPaymentStatus')?.value||'unpaid');
  if(NI.$('invPaymentStatus'))NI.$('invPaymentStatus').value=status==='overdue'?'unpaid':status;
  const customerId=await NI.niFindOrCreateCustomer();
  const payload={user_id:NI.state.niSession.id,customer_id:customerId||null,business_name:NI.$('bizName').value.trim(),business_address:NI.$('bizAddress').value.trim(),business_phone:NI.$('bizTel').value.trim(),logo_url:NI.state.niProfile?.logo_url||NI.state.niProfileLogoDataUrl||'',signature_url:NI.state.niProfile?.signature_url||NI.state.niProfileSignatureDataUrl||'',client_name:NI.$('clientName').value.trim(),client_address:NI.$('clientAddress').value.trim(),client_number:NI.$('clientNumber').value.trim(),invoice_date:NI.$('invDate').value||null,due_date:dueDate,invoice_number:NI.$('invNumber').value.trim()||null,currency:NI.$('currency').value.trim()||'Ghc',items:cleanItems,subtotal:pricing.subtotal,discount_type:pricing.discountType,discount_value:pricing.discountValue,discount_amount:pricing.discountAmount,tax_rate:pricing.taxRate,tax_amount:pricing.taxAmount,total,amount_paid:amountPaid,balance_due:NI.niBalance(total,amountPaid),status,payment_date:NI.$('invPaymentDate')?.value||null,payment_method:NI.$('invPaymentMethod')?.value||null,updated_at:new Date().toISOString()};
  let result;
  if(NI.state.niEditingInvoiceId){ result=await NI.state.niSupabase.from('invoices').update(payload).eq('id',NI.state.niEditingInvoiceId).eq('user_id',NI.state.niSession.id).select().single(); }
  else { result=await NI.state.niSupabase.from('invoices').insert(payload).select().single(); }
  if(result.error)throw result.error;
  NI.state.niEditingInvoiceId=result.data.id; NI.state.niCurrentInvoice=result.data; await NI.niLoadInvoiceHistory(); await NI.niLoadAnalytics(); return result.data;
}
function niOpenEditor(){
  NI.niHide('landingScreen');NI.niHide('authScreen');NI.niHide('dashboardScreen');NI.niShow('invoiceApp');NI.niShow('editorBar');document.body.classList.remove('ni-auth-mode');document.body.classList.add('ni-editor-mode');NI.applySavedInvoiceDesign?.();
  // Load the signed-in business profile into the existing invoice form.
  if(NI.state.niProfile){
    const set=(id,val)=>{const el=document.getElementById(id);if(el)el.value=val||'';};
    set('bizName',NI.state.niProfile.business_name);set('bizAddress',NI.state.niProfile.business_address);set('bizTel',NI.state.niProfile.business_phone);if(NI.state.niProfile.logo_url)NI.niApplyLogoToEditor(NI.state.niProfile.logo_url);NI.niApplySignatureToEditor(NI.state.niProfile.signature_url||'');NI.renderPreview();
  }
}

Object.assign(NI, {
  niGenerateInvoiceNumber,
  niLoadInvoiceHistory,
  niRenderInvoiceHistory,
  niRenderHomeRecentInvoices,
  niUpdateHomeDashboard,
  niOpenSavedInvoice,
  niDeleteInvoice,
  niNewInvoice,
  niSaveInvoiceRecord,
  niOpenEditor
});
