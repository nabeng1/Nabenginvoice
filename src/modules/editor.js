import "../runtime.js";

  // Start with 10 blank rows, like the paper template
  NI.state.items = NI.state.items || Array.from({length: 10}, () => ({ qty: '', desc: '', rate: '' }));

  const itemsWrap = document.getElementById('itemsWrap');
  const addItemBtn = document.getElementById('addItemBtn');
  const printBtn = document.getElementById('printBtn');
  const logoInput = document.getElementById('logoInput');
  const logoPreview = document.getElementById('logoPreview');
  const pLogoCircle = document.getElementById('pLogoCircle');

  // Invoice design preferences: template and accent are applied to the real
  // invoice sheet, so the same styling is used by PDF export and printing.
  const designOptions = [
    {id:'classic',name:'Modern Classic'},
    {id:'minimal',name:'Minimal'},
    {id:'creative',name:'Creative'}
  ];
  const accentOptions = [
    {name:'Blue',value:'#2563eb'},{name:'Green',value:'#16a34a'},
    {name:'Purple',value:'#7c3aed'},{name:'Orange',value:'#f97316'},
    {name:'Red',value:'#dc2626'},{name:'Navy',value:'#172554'},
    {name:'Teal',value:'#0d9488'},{name:'Pink',value:'#db2777'},
    {name:'Gold',value:'#b8860b'},{name:'Black',value:'#171717'}
  ];
  const designStorageKey = () => 'nabengInvoiceDesign:' + (NI.state?.niSession?.id || 'guest');
  function readDesignPrefs(){
    try { return JSON.parse(localStorage.getItem(designStorageKey()) || '{}'); }
    catch { return {}; }
  }
  /** Mix accent with a base colour → solid #rrggbb (html2canvas-safe) */
  function mixHex(accent, base, amount){
    const parse=(h)=>{
      const s=String(h||'').replace('#','').trim();
      const full=s.length===3?s.split('').map(c=>c+c).join(''):s;
      if(full.length!==6) return [15,23,42];
      return [0,2,4].map(i=>parseInt(full.slice(i,i+2),16)||0);
    };
    const [ar,ag,ab]=parse(accent);
    const [br,bg,bb]=parse(base);
    const t=Math.max(0,Math.min(1,amount));
    const ch=(a,b)=>Math.round(a*t+b*(1-t));
    const hex=(n)=>n.toString(16).padStart(2,'0');
    return `#${hex(ch(ar,br))}${hex(ch(ag,bg))}${hex(ch(ab,bb))}`;
  }
  function setAccentVars(el, accent){
    if(!el) return;
    const safe=accent||'#2563eb';
    el.style.setProperty('--invoice-accent', safe);
    el.style.setProperty('--invoice-accent-dark', mixHex(safe, '#0b1220', 0.28));
    el.style.setProperty('--invoice-accent-mid', mixHex(safe, '#0b1220', 0.55));
  }
  function updateDesignPreview(template, accent){
    const preview=document.getElementById('niTemplatePreviewSheet');
    const nameEl=document.getElementById('niTemplatePreviewName');
    if(!preview)return;
    const safeTemplate=designOptions.some(x=>x.id===template)?template:'classic';
    const safeAccent=accentOptions.some(x=>x.value===accent)?accent:'#2563eb';
    const label=designOptions.find(d=>d.id===safeTemplate)?.name||'Modern Classic';
    preview.dataset.template=safeTemplate;
    setAccentVars(preview, safeAccent);
    if(nameEl) nameEl.textContent=label;
  }
  function applyInvoiceDesign(template, accent, save=true){
    const sheet=document.getElementById('sheet');
    const safeTemplate=designOptions.some(x=>x.id===template)?template:'classic';
    const safeAccent=accentOptions.some(x=>x.value===accent)?accent:'#2563eb';
    if(sheet){
      sheet.dataset.template=safeTemplate;
      setAccentVars(sheet, safeAccent);
    }
    document.querySelectorAll('input[name="niTemplate"]').forEach(input=>{input.checked=input.value===safeTemplate;});
    const t=document.getElementById('niTemplateSelect');
    const c=document.getElementById('niAccentSelect');
    if(t)t.value=safeTemplate;
    if(c)c.value=safeAccent;
    document.querySelectorAll('.ni-design-swatch').forEach(btn=>{
      btn.classList.toggle('is-selected',btn.dataset.colour===safeAccent);
      btn.setAttribute('aria-pressed',String(btn.dataset.colour===safeAccent));
    });
    updateDesignPreview(safeTemplate,safeAccent);
    if(save){
      try{localStorage.setItem(designStorageKey(),JSON.stringify({template:safeTemplate,accent:safeAccent}));}
      catch(e){console.warn('Could not save invoice design preference',e);}
    }
  }
  function installDesignControls(){
    const dashboard=document.getElementById('dashboardScreen');
    if(!dashboard||document.getElementById('niDesignControls'))return;
    const controls=document.createElement('section');
    controls.id='niDesignControls'; controls.className='ni-design-controls ni-dashboard-design ni-hidden';
    controls.innerHTML=`
      <div class="ni-design-heading"><div><strong>Invoice appearance</strong><span>Set the default design for new invoices</span></div><span class="ni-design-tag">YOUR BRAND</span></div>
      <div class="ni-design-layout">
        <div class="ni-design-picker">
          <label class="ni-design-label">Choose a template</label>
          <div class="ni-template-options">${designOptions.map(d=>`<label class="ni-template-option"><input type="radio" name="niTemplate" value="${d.id}"><span class="ni-template-mini" data-mini="${d.id}"><i></i><b></b><em></em></span><span>${d.name}</span></label>`).join('')}</div>
          <label class="ni-design-label">Choose an accent colour</label>
          <div class="ni-design-colours">${accentOptions.map(c=>`<button type="button" class="ni-design-swatch" data-colour="${c.value}" aria-label="${c.name}" title="${c.name}"><i></i><span>${c.name}</span></button>`).join('')}</div>
          <div class="ni-design-note"><span>ⓘ</span> Saved as your default for new invoices. The editor and PDF output will use this design. Your business logo is also added as a subtle watermark.</div>
        </div>
        <aside class="ni-design-preview" aria-label="Template preview">
          <div class="ni-design-preview-head">
            <strong>Live preview</strong>
            <span id="niTemplatePreviewName">Modern Classic</span>
          </div>
          <div class="ni-design-preview-frame">
            <div class="ni-tpl-preview" id="niTemplatePreviewSheet" data-template="classic">
              <div class="ni-tpl-head">
                <div class="ni-tpl-logo">LOGO</div>
                <div class="ni-tpl-biz">
                  <strong>Your Business</strong>
                  <span>Accra, Ghana</span>
                  <span>Tel: 055 000 0000</span>
                </div>
              </div>
              <div class="ni-tpl-band">INVOICE</div>
              <div class="ni-tpl-meta">
                <div><small>Client</small><b>Sample Client</b></div>
                <div><small>Invoice #</small><b>INV-00124</b></div>
                <div><small>Date</small><b>17 Dec 2026</b></div>
                <div><small>Due</small><b>24 Dec 2026</b></div>
              </div>
              <div class="ni-tpl-table">
                <div class="ni-tpl-tr head"><span>Qty</span><span>Description</span><span>Amount</span></div>
                <div class="ni-tpl-tr"><span>2</span><span>Design package</span><span>800.00</span></div>
                <div class="ni-tpl-tr"><span>1</span><span>Printing service</span><span>350.00</span></div>
                <div class="ni-tpl-tr"><span>3</span><span>Delivery</span><span>120.00</span></div>
              </div>
              <div class="ni-tpl-total">
                <span>TOTAL</span>
                <strong>1,270.00</strong>
              </div>
            </div>
          </div>
        </aside>
      </div>`;
    const actions=dashboard.querySelector('.ni-actions');
    if(actions) actions.insertAdjacentElement('afterend',controls); else dashboard.querySelector('.ni-dash-main')?.appendChild(controls);
    controls.querySelectorAll('input[name="niTemplate"]').forEach(input=>input.addEventListener('change',()=>{const prefs=readDesignPrefs();applyInvoiceDesign(input.value,prefs.accent||'#2563eb');}));
    controls.querySelectorAll('.ni-design-swatch').forEach(btn=>btn.addEventListener('click',()=>{const prefs=readDesignPrefs();applyInvoiceDesign(prefs.template||'classic',btn.dataset.colour);}));
    const prefs=readDesignPrefs();
    controls.querySelectorAll('input[name="niTemplate"]').forEach(input=>input.checked=input.value===(prefs.template||'classic'));
    applyInvoiceDesign(prefs.template||'classic',prefs.accent||'#2563eb',false);
  }
  function applySavedInvoiceDesign(){const prefs=readDesignPrefs();applyInvoiceDesign(prefs.template||'classic',prefs.accent||'#2563eb',false);}
  installDesignControls();
  const sheetForWatermark=document.getElementById('sheet');
  if(sheetForWatermark&&!sheetForWatermark.querySelector('.sheet-watermark')){const wm=document.createElement('img');wm.className='sheet-watermark';wm.alt='';wm.setAttribute('aria-hidden','true');sheetForWatermark.prepend(wm);}



  function fmt(n){
    const val = isNaN(n) ? 0 : n;
    return val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function escapeAttr(str){
    return String(str).replace(/"/g, '&quot;');
  }

  function escapeHtml(str){
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function renderItemRows(){
    if (!itemsWrap) return;
    itemsWrap.innerHTML = '';
    NI.state.items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div>
          ${idx === 0 ? '<label>Qty</label>' : ''}
          <input type="text" class="i-qty" value="${NI.escapeAttr(item.qty)}">
        </div>
        <div>
          ${idx === 0 ? '<label>Description</label>' : ''}
          <input type="text" class="i-desc" value="${NI.escapeAttr(item.desc)}" placeholder="Item description">
        </div>
        <div>
          ${idx === 0 ? '<label>Unit cost</label>' : ''}
          <input type="number" class="i-rate" value="${item.rate}" min="0" step="0.01">
        </div>
        <div>
          ${idx === 0 ? '<label>&nbsp;</label>' : ''}
          <button type="button" class="remove-item" ${NI.state.items.length <= 1 ? 'disabled' : ''} title="Remove row">&times;</button>
        </div>
      `;
      row.querySelector('.i-qty').addEventListener('input', e => { item.qty = e.target.value; NI.renderPreview(); });
      row.querySelector('.i-desc').addEventListener('input', e => { item.desc = e.target.value; NI.renderPreview(); });
      row.querySelector('.i-rate').addEventListener('input', e => { item.rate = e.target.value; NI.renderPreview(); });
      row.querySelector('.remove-item').addEventListener('click', () => {
        NI.state.items.splice(idx, 1);
        NI.renderItemRows();
        NI.renderPreview();
      });
      itemsWrap.appendChild(row);
    });
  }

  function formatDate(value){
    if (!value) return '';
    const d = new Date(value + 'T00:00:00');
    if (isNaN(d)) return '';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function renderPreview(){
    installDesignControls();
    document.getElementById('pBizName').textContent = document.getElementById('bizName').value || 'Business Name';
    document.getElementById('pBizAddress').textContent = document.getElementById('bizAddress').value;
    document.getElementById('pBizTel').textContent = document.getElementById('bizTel').value ? ('Tel: ' + document.getElementById('bizTel').value) : '';

    document.getElementById('pClientName').textContent = document.getElementById('clientName').value || '\u00A0';
    document.getElementById('pClientAddress').textContent = document.getElementById('clientAddress').value || '\u00A0';
    document.getElementById('pClientNumber').textContent = document.getElementById('clientNumber').value || '\u00A0';
    document.getElementById('pInvDate').textContent = NI.formatDate(document.getElementById('invDate').value) || '\u00A0';
    document.getElementById('pInvNumber').textContent = document.getElementById('invNumber').value || '\u00A0';
    const dueDate=document.getElementById('invDueDate')?.value || '';
    const pricingPreview=NI.niPricingSummary(NI.state.items||[]);
    const paidPreview=Math.min(pricingPreview.total,Math.max(0,Number(document.getElementById('invAmountPaid')?.value)||0));
    document.getElementById('pInvDueDate').textContent = NI.formatDate(dueDate) || '\u00A0';
    document.getElementById('pInvBalance').textContent = (document.getElementById('currency').value || 'Ghc')+' '+NI.niMoney(NI.niBalance(pricingPreview.total,paidPreview));

    const cur = document.getElementById('currency').value || 'Ghc';
    document.getElementById('pRateHeader').innerHTML = 'Unit Cost<br>' + NI.escapeHtml(cur);
    document.getElementById('pAmountHeader').innerHTML = 'Sub Total<br>' + NI.escapeHtml(cur);

    const body = document.getElementById('pItemsBody');
    body.innerHTML = '';
    const materialItems=(NI.state.items||[]).filter(item=>item && item.category!=='workmanship');
    materialItems.forEach(item => {
      const qtyNum = parseFloat(item.qty) || 0;
      const rateNum = parseFloat(item.rate) || 0;
      const hasContent = item.qty || item.desc || item.rate;
      const amount = qtyNum * rateNum;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="qty-cell">${item.qty ? NI.escapeHtml(item.qty) : '&nbsp;'}</td>
        <td class="desc-cell">${item.desc ? NI.escapeHtml(item.desc) : '&nbsp;'}</td>
        <td class="num">${item.rate ? NI.fmt(rateNum) : '&nbsp;'}</td>
        <td class="num">${hasContent ? NI.fmt(amount) : '&nbsp;'}</td>
      `;
      body.appendChild(tr);
    });

    // Workmanship as its own line on the invoice when amount > 0
    const workAmt = NI.niWorkmanshipAmount();
    const workDesc = (document.getElementById('workmanshipDesc')?.value || '').trim() || 'Workmanship';
    if (workAmt > 0) {
      const tr = document.createElement('tr');
      tr.className = 'ni-workmanship-row';
      tr.innerHTML = `
        <td class="qty-cell">1</td>
        <td class="desc-cell">${NI.escapeHtml(workDesc)}</td>
        <td class="num">${NI.fmt(workAmt)}</td>
        <td class="num">${NI.fmt(workAmt)}</td>
      `;
      body.appendChild(tr);
    }

    const pricing=NI.niPricingSummary(NI.state.items||[]);
    document.getElementById('pTotal').textContent = NI.fmt(pricing.total);
    if(NI.$('pSubtotal'))NI.$('pSubtotal').textContent=cur+' '+NI.niMoney(pricing.subtotal);
    if(NI.$('pDiscount'))NI.$('pDiscount').textContent=cur+' '+NI.niMoney(pricing.discountAmount);
    if(NI.$('pTax'))NI.$('pTax').textContent=cur+' '+NI.niMoney(pricing.taxAmount);
    if(NI.$('pWorkmanship'))NI.$('pWorkmanship').textContent=cur+' '+NI.niMoney(pricing.workmanship);
    const optionalRows = { discount: pricing.discountAmount > 0, tax: pricing.taxAmount > 0, workmanship: pricing.workmanship > 0 };
    Object.entries(optionalRows).forEach(([name, show]) => {
      const row = document.querySelector(`[data-optional-charge="${name}"]`);
      if (row) row.style.display = show ? '' : 'none';
    });
    if(NI.$('invMaterialsPreview'))NI.$('invMaterialsPreview').textContent=cur+' '+NI.niMoney(pricing.materials);
    if(NI.$('invWorkmanshipPreview'))NI.$('invWorkmanshipPreview').textContent=cur+' '+NI.niMoney(pricing.workmanship);
  }

  // Expose editor helpers through the shared NI namespace because other modules
  // (invoice history, new invoice, Phase 4, etc.) call them through NI.*.
  Object.assign(NI, {
    fmt,
    escapeAttr,
    escapeHtml,
    formatDate,
    renderItemRows,
    renderPreview,
    applyInvoiceDesign,
    applySavedInvoiceDesign
  });

  if (addItemBtn) addItemBtn.addEventListener('click', () => {
    NI.state.items.push({ qty: '', desc: '', rate: '' });
    NI.renderItemRows();
    NI.renderPreview();
  });

  if (printBtn) printBtn.addEventListener('click', async () => {
    const button = printBtn;
    const sheet = document.getElementById('sheet');

    if (!sheet || !NI.html2canvas || !NI.jsPDF) {
      alert('PDF tools could not be loaded. Please check your internet connection and try again.');
      return;
    }

    const originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = 'Creating PDF...';

    try {
      if(NI.state.niSupabase && NI.state.niSession && !NI.$('invNumber').value.trim()){
        await NI.niGenerateInvoiceNumber();
        NI.renderPreview();
      }
      // Capture the invoice exactly as it is rendered in the preview.
      const canvas = await NI.html2canvas(sheet, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false
      });

      const jsPDF = NI.jsPDF;
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      // Keep the invoice proportions while fitting it cleanly on A4.
      const margin = 8;
      const maxWidth = pageWidth - margin * 2;
      const maxHeight = pageHeight - margin * 2;

      const ratio = Math.min(
        maxWidth / canvas.width,
        maxHeight / canvas.height
      );

      const imgWidth = canvas.width * ratio;
      const imgHeight = canvas.height * ratio;
      const x = (pageWidth - imgWidth) / 2;
      const y = (pageHeight - imgHeight) / 2;

      const imageData = canvas.toDataURL('image/jpeg', 0.96);
      pdf.addImage(imageData, 'JPEG', x, y, imgWidth, imgHeight, undefined, 'FAST');

      const invoiceNo = document.getElementById('invNumber').value.trim();
      const clientName = document.getElementById('clientName').value.trim();

      let fileName = invoiceNo
        ? `Invoice-${invoiceNo}`
        : clientName
          ? `Invoice-${clientName}`
          : 'Nabeng-Invoice';

      fileName = fileName
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '-');

      pdf.save(`${fileName}.pdf`);
      if(NI.state.niSupabase && NI.state.niSession){
        try{ await NI.niSaveInvoiceRecord(); }catch(saveError){ console.error('Invoice history save failed:',saveError); alert('PDF downloaded, but the invoice could not be saved to invoice history: '+(saveError.message||'Unknown error')); }
      }
    } catch (error) {
      console.error('PDF generation error:', error);
      alert('Unable to create the PDF. Please try again.');
    } finally {
      button.disabled = false;
      button.innerHTML = originalText;
    }
  });

  // Logo is managed in Business Profile only — keep listener only if input exists
  if (logoInput) {
    logoInput.addEventListener('change', () => {
      const file = logoInput.files[0];
      if (!file) return;
      if (!['image/png','image/jpeg','image/jpg'].includes(file.type)) { alert('Please upload a PNG or JPG logo.'); logoInput.value=''; return; }
      if (file.size > 2 * 1024 * 1024) { alert('Logo must be 2MB or smaller.'); logoInput.value=''; return; }
      const reader = new FileReader();
      reader.onload = () => {
        NI.state.niProfileLogoFile=file;
        NI.state.niProfileLogoDataUrl=reader.result;
        NI.niApplyLogoToEditor(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }


  // Digital signature is managed in Profile and applied via NI.niApplySignatureToEditor

  ['bizName','bizAddress','bizTel','clientName','clientAddress','clientNumber','invDate','invNumber','invDueDate','invPaymentDate','currency','workmanshipDesc','workmanshipAmount']
    .forEach(id => {
      const el=document.getElementById(id);
      if(el)el.addEventListener('input',()=>{ NI.renderPreview(); NI.niUpdatePaymentPreview(); });
    });
  ['invAmountPaid','invPaymentStatus','invPaymentMethod','invDiscountType','invDiscountValue','invTaxRate','workmanshipAmount'].forEach(id=>{ const el=document.getElementById(id); if(el)el.addEventListener('input',()=>{ NI.renderPreview(); NI.niUpdatePaymentPreview(); }); if(el)el.addEventListener('change',()=>{ NI.renderPreview(); NI.niUpdatePaymentPreview(); }); });

  document.getElementById('invDate').value = NI.niToday();
  document.getElementById('invDueDate').value = NI.niToday();

  NI.renderItemRows();
  NI.renderPreview();


