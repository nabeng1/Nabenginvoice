import "../runtime.js";

function niWire(){
  const onClick=(id,fn)=>{const el=NI.$(id);if(el)el.onclick=fn;};
  const onInput=(id,fn)=>{const el=NI.$(id);if(el)el.addEventListener('input',fn);};
  const onChange=(id,fn)=>{const el=NI.$(id);if(el)el.addEventListener('change',fn);};
  const onSubmit=(id,fn)=>{const el=NI.$(id);if(el)el.addEventListener('submit',fn);};

  onClick('landingSignIn',()=>NI.niOpenAuth('signin'));
  onClick('landingSignUp',()=>NI.niOpenAuth('signup'));
  onClick('heroGetStarted',()=>NI.niOpenAuth('signup'));
  onClick('heroSignIn',()=>NI.niOpenAuth('signin'));
  onClick('tabSignIn',()=>NI.niOpenAuth('signin'));
  onClick('tabSignUp',()=>NI.niOpenAuth('signup'));
  onClick('backToLanding',NI.niOpenLanding);
  onSubmit('authForm',NI.niAuthSubmit);

  onClick('dashLogout',NI.niSignOut);
  const showDashboardSection=(id)=>{
    NI.niSetPhase4Panel(id);
    if(id==='invoiceHistoryPanel') NI.niLoadInvoiceHistory();
    if(id==='customerPanel') NI.niLoadCustomers();
    if(id==='analyticsPanel') NI.niLoadAnalytics();
    if(id==='recurringPanel') NI.niOpenRecurring();
    if(id==='expensesPanel') NI.niOpenExpenses();
    if(id==='reportsPanel') NI.niOpenReports();
  };
  onClick('dashboardHomeBtn',()=>{showDashboardSection('dashboardHome');NI.niLoadInvoiceHistory();});
  onClick('homeViewAllInvoices',()=>showDashboardSection('invoiceHistoryPanel'));
  onClick('homeEditProfile',()=>showDashboardSection('profilePanel'));
  onClick('promoDownloadBtn',()=>showDashboardSection('niDesignControls'));
  onClick('invoiceTemplatesBtn',()=>showDashboardSection('niDesignControls'));
  onClick('invoiceHistoryBtn',()=>showDashboardSection('invoiceHistoryPanel'));

  onClick('customersBtn',()=>{
    showDashboardSection('customerPanel');
  });
  onClick('refreshCustomersBtn',NI.niLoadCustomers);
  onClick('saveCustomerBtn',NI.niSaveCustomer);
  onClick('cancelCustomerBtn',NI.niClearCustomerForm);
  onInput('customerSearch',NI.niRenderCustomers);
  onChange('invoiceCustomer',NI.niApplySelectedCustomer);
  onInput('invoiceHistorySearch',NI.niRenderInvoiceHistory);
  onChange('invoiceHistoryStatus',NI.niRenderInvoiceHistory);
  onChange('invoiceHistoryYear',NI.niRenderInvoiceHistory);

  onClick('editorSignOut',NI.niSignOut);
  onClick('backDashboardBtn',()=>{NI.niLoadInvoiceHistory();NI.niOpenDashboard();});
  onClick('refreshInvoicesBtn',NI.niLoadInvoiceHistory);
  onClick('saveInvoiceBtn',async()=>{
    const button=NI.$('saveInvoiceBtn');
    if(!NI.state.niSupabase||!NI.state.niSession){alert('Please sign in before saving an invoice.');return;}
    const originalText=button?.innerHTML||'Save Invoice';
    if(button){button.disabled=true;button.innerHTML='<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Saving...';}
    try{
      const saved=await NI.niSaveInvoiceRecord();
      if(!saved)throw new Error('The invoice could not be saved. Please sign in and try again.');
      if(button)button.innerHTML='<i class="fas fa-check" aria-hidden="true"></i> Saved';
      setTimeout(()=>{if(button){button.innerHTML=originalText;button.disabled=false;}},1400);
    }catch(error){
      console.error('Invoice save failed:',error);
      alert('Unable to save invoice: '+(error.message||'Please try again.'));
      if(button){button.innerHTML=originalText;button.disabled=false;}
    }
  });

  onClick('editProfileBtn',()=>{
    showDashboardSection('profilePanel');
  });
  onClick('analyticsBtn',()=>{
    showDashboardSection('analyticsPanel');
  });
  onClick('refreshAnalyticsBtn',NI.niLoadAnalytics);
  onClick('recurringBtn',NI.niOpenRecurring);
  onClick('refreshRecurringBtn',NI.niLoadRecurring);
  onClick('saveRecurringBtn',NI.niSaveRecurring);
  onClick('clearRecurringBtn',()=>{if(NI.$('recurringName'))NI.$('recurringName').value='';if(NI.$('recurringNextDate'))NI.$('recurringNextDate').value=NI.niToday();});
  onClick('expensesBtn',NI.niOpenExpenses);
  onClick('refreshExpensesBtn',NI.niLoadExpenses);
  onClick('saveExpenseBtn',NI.niSaveExpense);
  onClick('clearExpenseBtn',NI.niClearExpenseForm);
  onClick('reportsBtn',NI.niOpenReports);
  onClick('refreshReportsBtn',NI.niRunReport);
  onClick('runReportBtn',NI.niRunReport);
  onClick('closePaymentModal',NI.niClosePaymentModal);
  onClick('cancelPaymentBtn',NI.niClosePaymentModal);
  onClick('savePaymentBtn',NI.niSavePayment);
  onClick('closeReceiptModal',NI.niCloseReceipt);
  onClick('closeReceiptBtn',NI.niCloseReceipt);
  onClick('whatsappBtn',NI.niShareWhatsApp);
  onClick('receiptBtn',async()=>{
    if(!NI.state.niEditingInvoiceId){alert('Save the invoice first.');return;}
    await NI.niShowReceiptForInvoice(NI.state.niEditingInvoiceId);
  });

  onClick('saveProfileBtn',NI.niSaveProfile);

  const avatarInput=NI.$('profileAvatarInput');
  if(avatarInput)avatarInput.addEventListener('change',e=>{
    const file=e.target.files?.[0];
    if(!file)return;
    if(!['image/png','image/jpeg','image/jpg'].includes(file.type)){
      alert('Please upload a PNG or JPG photo.');
      e.target.value='';
      return;
    }
    if(file.size>2*1024*1024){
      alert('Photo must be 2MB or smaller.');
      e.target.value='';
      return;
    }
    NI.state.niProfileAvatarFile=file;
    NI.state.niRemoveAvatar=false;
    const reader=new FileReader();
    reader.onload=()=>{
      NI.state.niProfileAvatarDataUrl=reader.result;
      NI.niSetAvatarPreview(reader.result);
      NI.niApplyAvatar(reader.result); // live preview on sidebar + home
    };
    reader.readAsDataURL(file);
  });

  const logoInput=NI.$('profileLogoInput');
  if(logoInput)logoInput.addEventListener('change',e=>{
    const file=e.target.files?.[0];
    if(!file)return;
    if(!['image/png','image/jpeg','image/jpg'].includes(file.type)){
      alert('Please upload a PNG or JPG logo.');
      e.target.value='';
      return;
    }
    if(file.size>2*1024*1024){
      alert('Logo must be 2MB or smaller.');
      e.target.value='';
      return;
    }
    NI.state.niProfileLogoFile=file;
    NI.state.niRemoveLogo=false;
    const reader=new FileReader();
    reader.onload=()=>{
      NI.state.niProfileLogoDataUrl=reader.result;
      NI.niSetLogoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  });

  const profileSignatureInput=NI.$('profileSignatureInput');
  if(profileSignatureInput)profileSignatureInput.addEventListener('change',e=>{
    const file=e.target.files?.[0];
    if(!file)return;
    if(!['image/png','image/jpeg','image/jpg'].includes(file.type)){
      alert('Please upload a PNG or JPG signature.');
      e.target.value='';
      return;
    }
    if(file.size>2*1024*1024){
      alert('Signature must be 2MB or smaller.');
      e.target.value='';
      return;
    }
    NI.state.niProfileSignatureFile=file;
    NI.state.niRemoveSignature=false;
    const reader=new FileReader();
    reader.onload=()=>{
      NI.state.niProfileSignatureDataUrl=reader.result;
      NI.niSetSignaturePreview(reader.result);
      NI.niApplySignatureToEditor(reader.result);
    };
    reader.readAsDataURL(file);
  });

  onClick('removeAvatarBtn',()=>{
    NI.state.niProfileAvatarFile=null;
    NI.state.niProfileAvatarDataUrl='';
    NI.state.niRemoveAvatar=true;
    NI.niSetAvatarPreview('');
    NI.niApplyAvatar('');
  });
  onClick('removeLogoBtn',()=>{
    NI.state.niProfileLogoFile=null;
    NI.state.niProfileLogoDataUrl='';
    NI.state.niRemoveLogo=true;
    NI.niSetLogoPreview('');
  });
  onClick('removeSignatureBtn',()=>{
    NI.state.niProfileSignatureFile=null;
    NI.state.niProfileSignatureDataUrl='';
    NI.state.niRemoveSignature=true;
    NI.niSetSignaturePreview('');
    NI.niApplySignatureToEditor('');
  });

  
  onClick("newInvoiceBtn", async () => {
  const ok = await NI.niCheckAccessAndRoute();
  if (!ok) return;
  NI.niNewInvoice();
  NI.niOpenEditor();
});


  // --- Mobile sidebar drawer ---
  const menuBtn = NI.$('dashMenuBtn');
  const backdrop = NI.$('sidebarBackdrop');
  const dashScreen = NI.$('dashboardScreen');
  function closeSidebar(){
    if(dashScreen) dashScreen.classList.remove('ni-sidebar-open');
  }
  function openSidebar(){
    if(dashScreen) dashScreen.classList.add('ni-sidebar-open');
  }
  if(menuBtn) menuBtn.addEventListener('click', ()=>{
    if(dashScreen?.classList.contains('ni-sidebar-open')) closeSidebar();
    else openSidebar();
  });
  if(backdrop) backdrop.addEventListener('click', closeSidebar);
  // Close drawer when a nav action is chosen (mobile)
  document.querySelectorAll('#dashboardScreen .ni-action').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      if(window.innerWidth <= 900) closeSidebar();
    });
  });

  // --- Light / Dark theme ---
  const themeBtn = NI.$('themeToggleBtn');
  const themeIcon = NI.$('themeIcon');
  function applyTheme(mode){
    const m = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', m);
    try{ localStorage.setItem('ni-theme', m); }catch(_){}
    if(themeIcon){
      themeIcon.className = m === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
  }
  // Init from storage or system preference
  (function initTheme(){
    let saved = null;
    try{ saved = localStorage.getItem('ni-theme'); }catch(_){}
    if(saved === 'dark' || saved === 'light') applyTheme(saved);
    else if(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) applyTheme('dark');
    else applyTheme('light');
  })();
  if(themeBtn) themeBtn.addEventListener('click', ()=>{
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

onClick('forgotPasswordLink', NI.niOpenForgotPassword);
onClick('resetBackToSignIn', () => NI.niOpenAuth('signin'));
onSubmit('resetPasswordForm', NI.niUpdatePassword);

onClick("payMonthlyBtn", () => NI.niStartPaystackPayment("monthly"));
onClick("payYearlyBtn",  () => NI.niStartPaystackPayment("yearly"));
onClick("subLockSignOut", NI.niSignOut);

// About & Contact navigation
onClick('navAbout', () => NI.niOpenAbout());
onClick('navContact', () => NI.niOpenContact());

onClick('aboutBackHome', () => NI.niOpenLanding());
onClick('contactBackHome', () => NI.niOpenLanding());

onClick('aboutSignIn', () => NI.niOpenAuth('signin'));
onClick('contactSignIn', () => NI.niOpenAuth('signin'));

onSubmit('contactForm', NI.niSubmitContactForm);

// Developer WhatsApp + post-login feedback
onClick('devWhatsAppBtn', () => NI.niOpenDevWhatsApp());
onClick('closeDevFeedbackModal', NI.niCloseDevFeedback);
onClick('devFeedbackLaterBtn', NI.niDevFeedbackLater);
onClick('devFeedbackDontAskBtn', NI.niDevFeedbackDontAsk);
onClick('devFeedbackSendBtn', NI.niDevFeedbackSend);
}
Object.assign(NI, {
  niWire
});