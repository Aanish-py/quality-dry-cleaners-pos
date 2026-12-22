import type { Lang } from '@/types/pos';

export interface Translations {
  dashboard: string;
  newBill: string;
  labels: string;
  orders: string;
  settings: string;
  todaySales: string;
  totalOrders: string;
  pendingTags: string;
  searchPh: string;
  custNamePh: string;
  custPhonePh: string;
  customItem: string;
  clear: string;
  viewBill: string;
  items: string;
  tapHint: string;
  total: string;
  readyBy: string;
  days: string;
  generateBill: string;
  postpaidNote: string;
  billCreated: string;
  whatsapp: string;
  sendBillPhoto: string;
  savePhoto: string;
  waText: string;
  photoCopiedPaste: string;
  photoSavedAttach: string;
  photoSaved: string;
  email: string;
  startNew: string;
  untagged: string;
  tagged: string;
  noLabels: string;
  markTagged: string;
  markUntagged: string;
  labelItems: string;
  activeOrders: string;
  history: string;
  noOrders: string;
  moveToHistory: string;
  moveToActive: string;
  notifyWa: string;
  ready: string;
  delivered: string;
  prev: string;
  next: string;
  pageOf: string;
  save: string;
  remove: string;
  qty: string;
  rate: string;
  addCustom: string;
  itemName: string;
  add: string;
  customAdded: string;
  pricingTab: string;
  shopTab: string;
  shopNameLbl: string;
  shopPhoneLbl: string;
  nextBillNoLbl: string;
  defaultDaysLbl: string;
  languageLbl: string;
  saveSettings: string;
  resetPrices: string;
  settingsSaved: string;
  pricesReset: string;
  emptyBill: string;
  walkIn: string;
  billNo: string;
  subtotal: string;
  express: string;
  discount: string;
  gst: string;
  paid: string;
  unpaid: string;
  partial: string;
  markPaid: string;
  markUnpaid: string;
  cash: string;
  upi: string;
  card: string;
  unpaidAmt: string;
  overdue: string;
  inProgress: string;
  paymentLbl: string;
  billingTab: string;
  dataTab: string;
  shopAddrLbl: string;
  gstinLbl: string;
  footerLbl: string;
  billPrefixLbl: string;
  expressPctLbl: string;
  gstOnLbl: string;
  gstRateLbl: string;
  labelSvcsLbl: string;
  waTplLbl: string;
  waTplHint: string;
  exportBackup: string;
  importBackup: string;
  copy: string;
  download: string;
  loadData: string;
  pasteBackup: string;
  copied: string;
  dataNote: string;
  on: string;
  off: string;
  backupTitle: string;
  switchPin: string;
  enterPin: string;
  signOut: string;
  staffRoleRestricted: string;
  online: string;
  offline: string;
  syncing: string;
  customersBtn: string;
  duesOnly: string;
  balanceDue: string;
  advancePay: string;
  payAmtLbl: string;
  editBill: string;
  cancelBill: string;
  cancelReasonPh: string;
  cancelled: string;
  editReasonPh: string;
  auditLogBtn: string;
  manageCatalogBtn: string;
  addService: string;
  addCategory: string;
  addGarment: string;
  hideItem: string;
  showItem: string;
  notesLbl: string;
  ordersCountLbl: string;
  printBtn: string;
  printNow: string;
  print58mm: string;
  print80mm: string;
  printA4: string;
  printStickers: string;
  syncPending: string;
  reportsBtn: string;
  dailyLbl: string;
  weeklyLbl: string;
  monthlyLbl: string;
  collectedLbl: string;
  exportCsv: string;
  exportPdf: string;
  byServiceLbl: string;
  topCustomersLbl: string;
  unclaimedDaysLbl: string;
  sendReminder: string;
  exportCsvBackup: string;
  restoreSuccess: string;
  searchOrdersPh: string;
  phoneRequired: string;
  todayLbl: string;
  yesterdayLbl: string;
  olderDatesLbl: string;
  autoCollectLbl: string;
}

export const TT: Record<Lang, Translations> = {
  en: {
    dashboard: 'Dashboard',
    newBill: 'New bill',
    labels: 'Labels',
    orders: 'Orders',
    settings: 'Settings',
    todaySales: 'Today',
    totalOrders: 'Bills',
    pendingTags: 'To tag',
    searchPh: 'Search bill no. or name...',
    custNamePh: 'Customer name',
    custPhonePh: 'Phone no.',
    customItem: '+ Custom item',
    clear: 'Clear',
    viewBill: 'View bill',
    items: 'items',
    tapHint: 'Tap to add · Hold for qty/rate',
    total: 'Total',
    readyBy: 'Ready by',
    days: 'days',
    generateBill: 'Generate bill',
    postpaidNote: 'Payment on delivery (Postpaid)',
    billCreated: 'Bill created!',
    whatsapp: 'WhatsApp',
    sendBillPhoto: 'Send bill photo',
    savePhoto: 'Save photo',
    waText: 'WA text',
    photoCopiedPaste: 'Bill photo copied! Paste (Ctrl+V) in WhatsApp',
    photoSavedAttach: 'Bill photo saved! Attach it in WhatsApp',
    photoSaved: 'Bill photo saved!',
    email: 'Email',
    startNew: 'New bill',
    untagged: 'Untagged',
    tagged: 'Tagged',
    noLabels: 'No bills here',
    markTagged: 'Mark tagged',
    markUntagged: 'Move to untagged',
    labelItems: 'Label checklist',
    activeOrders: 'Active orders',
    history: 'History',
    noOrders: 'No orders here',
    moveToHistory: 'Paid · Move to History',
    moveToActive: 'Restore to Active',
    notifyWa: 'Notify on WhatsApp',
    ready: 'Ready',
    delivered: 'Paid',
    prev: 'Prev',
    next: 'Next',
    pageOf: 'of',
    save: 'Save',
    remove: 'Remove',
    qty: 'Qty',
    rate: 'Rate (₹)',
    addCustom: 'Add custom item',
    itemName: 'Item name',
    add: 'Add',
    customAdded: 'Custom item added',
    pricingTab: 'Pricing',
    shopTab: 'Shop',
    shopNameLbl: 'Shop name',
    shopPhoneLbl: 'Shop phone no.',
    nextBillNoLbl: 'Next bill number',
    defaultDaysLbl: 'Default ready-by days',
    languageLbl: 'Language',
    saveSettings: 'Save settings',
    resetPrices: 'Reset defaults',
    settingsSaved: 'Settings saved!',
    pricesReset: 'Default prices restored',
    emptyBill: 'No items in bill yet',
    walkIn: 'Walk-in customer',
    billNo: 'Bill no.',
    subtotal: 'Subtotal',
    express: 'Express',
    discount: 'Discount (₹)',
    gst: 'GST',
    paid: 'Paid',
    unpaid: 'Unpaid',
    partial: 'Partial',
    markPaid: 'Mark as paid',
    markUnpaid: 'Mark unpaid',
    cash: 'Cash',
    upi: 'UPI',
    card: 'Card',
    unpaidAmt: 'Unpaid',
    overdue: 'Overdue',
    inProgress: 'In progress',
    paymentLbl: 'Payment',
    billingTab: 'Billing',
    dataTab: 'Data',
    shopAddrLbl: 'Shop address',
    gstinLbl: 'GSTIN (optional)',
    footerLbl: 'Receipt footer / terms',
    billPrefixLbl: 'Bill number prefix (optional)',
    expressPctLbl: 'Express surcharge (%)',
    gstOnLbl: 'Charge GST on bills',
    gstRateLbl: 'GST rate (%)',
    labelSvcsLbl: 'Services that need a tag',
    waTplLbl: 'WhatsApp "ready" message',
    waTplHint: 'Use {name} {token} {amt} {shop}',
    exportBackup: 'Export backup',
    importBackup: 'Import backup',
    copy: 'Copy',
    download: 'Download',
    loadData: 'Load backup',
    pasteBackup: 'Paste backup text here',
    copied: 'Copied!',
    dataNote: 'Synced securely with your shop database. Export backups anytime.',
    on: 'On',
    off: 'Off',
    backupTitle: 'Backup',
    switchPin: 'Switch staff',
    enterPin: 'Enter 4-6 digit PIN',
    signOut: 'Sign out',
    staffRoleRestricted: 'Owner or Manager access required',
    online: 'Online',
    offline: 'Offline',
    syncing: 'Syncing...',
    customersBtn: 'Customers & Dues',
    duesOnly: 'Dues only',
    balanceDue: 'Balance due',
    advancePay: 'Advance (₹)',
    payAmtLbl: 'Collect amount (₹)',
    editBill: 'Edit bill',
    cancelBill: 'Cancel bill',
    cancelReasonPh: 'Reason for cancelling bill (required)',
    cancelled: 'Cancelled',
    editReasonPh: 'Reason for edit (optional)',
    auditLogBtn: 'Audit log',
    manageCatalogBtn: 'Manage garments, categories & services',
    addService: '+ Service',
    addCategory: '+ Category',
    addGarment: '+ Garment',
    hideItem: 'Hide',
    showItem: 'Show',
    notesLbl: 'Notes',
    ordersCountLbl: 'orders',
    printBtn: 'Print',
    printNow: 'Print now',
    print58mm: '58mm',
    print80mm: '80mm',
    printA4: 'A4 Invoice',
    printStickers: 'Stickers',
    syncPending: 'Sync',
    reportsBtn: 'Reports',
    dailyLbl: 'Daily',
    weeklyLbl: 'Weekly',
    monthlyLbl: 'Monthly',
    collectedLbl: 'Collected',
    exportCsv: 'Export CSV',
    exportPdf: 'Export PDF',
    byServiceLbl: 'By service',
    topCustomersLbl: 'Top customers',
    unclaimedDaysLbl: 'Unclaimed reminder after (days)',
    sendReminder: 'Send reminder',
    exportCsvBackup: 'Export CSV',
    restoreSuccess: 'Backup restored!',
    searchOrdersPh: 'Search bill no., name or phone...',
    phoneRequired: 'Enter customer 10-digit mobile number',
    todayLbl: 'Today',
    yesterdayLbl: 'Yesterday',
    olderDatesLbl: 'Older dates',
    autoCollectLbl: 'Collect full balance (Auto)'
  },
  mr: {
    dashboard: 'डॅशबोर्ड',
    newBill: 'नवीन बिल',
    labels: 'लेबल्स',
    orders: 'ऑर्डर्स',
    settings: 'सेटिंग्ज',
    todaySales: 'आजचे काम',
    totalOrders: 'बिले',
    pendingTags: 'टॅग बाकी',
    searchPh: 'बिल क्र. किंवा नाव शोधा...',
    custNamePh: 'ग्राहकाचे नाव',
    custPhonePh: 'फोन नंबर',
    customItem: '+ इतर कपडा',
    clear: 'काढा',
    viewBill: 'बिल पहा',
    items: 'कपडे',
    tapHint: 'जोडायला टॅप · संख्या/दर साठी दाबून ठेवा',
    total: 'एकूण',
    readyBy: 'तयार तारीख',
    days: 'दिवस',
    generateBill: 'बिल बनवा',
    postpaidNote: 'डिलिव्हरीवर पैसे (पोस्टपेड)',
    billCreated: 'बिल तयार!',
    whatsapp: 'WhatsApp',
    sendBillPhoto: 'बिलाचा फोटो पाठवा',
    savePhoto: 'फोटो सेव',
    waText: 'WA मेसेज',
    photoCopiedPaste: 'बिलाचा फोटो कॉपी झाला! WhatsApp मध्ये पेस्ट (Ctrl+V) करा',
    photoSavedAttach: 'बिलाचा फोटो सेव झाला! WhatsApp मध्ये जोडून पाठवा',
    photoSaved: 'बिलाचा फोटो सेव झाला!',
    email: 'Email',
    startNew: 'नवीन बिल',
    untagged: 'बाकी',
    tagged: 'टॅग झाले',
    noLabels: 'येथे बिले नाहीत',
    markTagged: 'टॅग झाले म्हणून मार्क करा',
    markUntagged: 'बाकी मध्ये ठेवा',
    labelItems: 'लेबल यादी',
    activeOrders: 'चालू ऑर्डर्स',
    history: 'जुनी बिले',
    noOrders: 'येथे ऑर्डर नाही',
    moveToHistory: 'पैसे जमा · हिस्ट्रीमध्ये न्या',
    moveToActive: 'चालू मध्ये आणा',
    notifyWa: 'WhatsApp वर कळवा',
    ready: 'तयार',
    delivered: 'पैसे जमा',
    prev: 'मागे',
    next: 'पुढे',
    pageOf: '/',
    save: 'सेव्ह',
    remove: 'काढा',
    qty: 'संख्या',
    rate: 'दर (₹)',
    addCustom: 'इतर कपडा जोडा',
    itemName: 'कपड्याचे नाव',
    add: 'जोडा',
    customAdded: 'इतर कपडा जोडला',
    pricingTab: 'दर',
    shopTab: 'दुकान',
    shopNameLbl: 'दुकानाचे नाव',
    shopPhoneLbl: 'दुकान फोन नंबर',
    nextBillNoLbl: 'पुढील बिल क्रमांक',
    defaultDaysLbl: 'नेहमीची तयार तारीख (दिवस)',
    languageLbl: 'भाषा',
    saveSettings: 'सेव्ह करा',
    resetPrices: 'मूळ दर आणा',
    settingsSaved: 'सेटिंग्ज सेव्ह झाल्या!',
    pricesReset: 'मूळ दर पुन्हा आले',
    emptyBill: 'बिलात अजून काही नाही',
    walkIn: 'ग्राहक',
    billNo: 'बिल क्र.',
    subtotal: 'उप-एकूण',
    express: 'तातडीचे',
    discount: 'सूट (₹)',
    gst: 'GST',
    paid: 'पैसे मिळाले',
    unpaid: 'बाकी',
    partial: 'अर्धवट जमा',
    markPaid: 'पैसे मिळाले म्हणून नोंदवा',
    markUnpaid: 'बाकी म्हणून ठेवा',
    cash: 'रोख',
    upi: 'UPI',
    card: 'कार्ड',
    unpaidAmt: 'येणे बाकी',
    overdue: 'उशीर',
    inProgress: 'चालू',
    paymentLbl: 'पेमेंट',
    billingTab: 'बिलिंग',
    dataTab: 'डेटा',
    shopAddrLbl: 'दुकानाचा पत्ता',
    gstinLbl: 'GSTIN (ऐच्छिक)',
    footerLbl: 'बिलाखालील अटी / संदेश',
    billPrefixLbl: 'बिल क्रमांक प्रीफिक्स (ऐच्छिक)',
    expressPctLbl: 'तातडीचा अतिरिक्त चार्ज (%)',
    gstOnLbl: 'बिलावर GST लावा',
    gstRateLbl: 'GST दर (%)',
    labelSvcsLbl: 'टॅग लागणाऱ्या सेवा',
    waTplLbl: 'WhatsApp "तयार" संदेश',
    waTplHint: '{name} {token} {amt} {shop} वापरा',
    exportBackup: 'बॅकअप काढा',
    importBackup: 'बॅकअप आणा',
    copy: 'कॉपी',
    download: 'डाउनलोड',
    loadData: 'बॅकअप लोड करा',
    pasteBackup: 'बॅकअप येथे पेस्ट करा',
    copied: 'कॉपी झाले!',
    dataNote: 'तुमचा डेटा सुरक्षित सर्व्हरवर सेव्ह होतो. कधीही बॅकअप काढा.',
    on: 'चालू',
    off: 'बंद',
    backupTitle: 'बॅकअप',
    switchPin: 'स्टाफ बदला',
    enterPin: '4-6 अंकी PIN टाका',
    signOut: 'बाहेर पडा',
    staffRoleRestricted: 'मालक किंवा मॅनेजर परवानगी आवश्यक आहे',
    online: 'ऑनलाइन',
    offline: 'ऑफलाइन',
    syncing: 'सिंक होत आहे...',
    customersBtn: 'ग्राहक व येणे बाकी',
    duesOnly: 'फक्त बाकी',
    balanceDue: 'बाकी रक्कम',
    advancePay: 'अॅडव्हान्स (₹)',
    payAmtLbl: 'रक्कम (₹)',
    editBill: 'बिल बदला',
    cancelBill: 'बिल रद्द करा',
    cancelReasonPh: 'बिल रद्द करण्याचे कारण (आवश्यक)',
    cancelled: 'रद्द',
    editReasonPh: 'बदलाचे कारण (ऐच्छिक)',
    auditLogBtn: 'ऑडिट लॉग',
    manageCatalogBtn: 'कपडे, प्रकार आणि सेवा व्यवस्थापित करा',
    addService: '+ सेवा',
    addCategory: '+ प्रकार',
    addGarment: '+ कपडा',
    hideItem: 'लपवा',
    showItem: 'दाखवा',
    notesLbl: 'नोंदी',
    ordersCountLbl: 'ऑर्डर्स',
    printBtn: 'प्रिंट',
    printNow: 'आता प्रिंट करा',
    print58mm: '58mm',
    print80mm: '80mm',
    printA4: 'A4 बिल',
    printStickers: 'स्टिकर्स',
    syncPending: 'सिंक',
    reportsBtn: 'रिपोर्ट्स',
    dailyLbl: 'आज',
    weeklyLbl: 'आठवडा',
    monthlyLbl: 'महिना',
    collectedLbl: 'जमा रक्कम',
    exportCsv: 'CSV काढा',
    exportPdf: 'PDF काढा',
    byServiceLbl: 'सेवेनुसार काम',
    topCustomersLbl: 'प्रमुख ग्राहक',
    unclaimedDaysLbl: 'न नेलेल्या ऑर्डर स्मरणपत्र (दिवस)',
    sendReminder: 'स्मरणपत्र पाठवा',
    exportCsvBackup: 'CSV बॅकअप',
    restoreSuccess: 'बॅकअप पुन्हा आला!',
    searchOrdersPh: 'बिल क्र., नाव किंवा फोन शोधा...',
    phoneRequired: 'ग्राहकाचा १० अंकी मोबाईल नंबर टाका',
    todayLbl: 'आज',
    yesterdayLbl: 'काल',
    olderDatesLbl: 'मागील तारखा',
    autoCollectLbl: 'पूर्ण बाकी रक्कम (स्वयंचलित)'
  },
  hi: {
    dashboard: 'डैशबोर्ड',
    newBill: 'नया बिल',
    labels: 'लेबल्स',
    orders: 'ऑर्डर',
    settings: 'सेटिंग्स',
    todaySales: 'आज',
    totalOrders: 'बिल',
    pendingTags: 'टैग बाकी',
    searchPh: 'बिल नं. या नाम खोजें...',
    custNamePh: 'ग्राहक का नाम',
    custPhonePh: 'फ़ोन नंबर',
    customItem: '+ नया आइटम',
    clear: 'साफ़ करें',
    viewBill: 'बिल देखें',
    items: 'कपड़े',
    tapHint: 'जोड़ने को टैप · मात्रा/रेट को दबाए रखें',
    total: 'कुल',
    readyBy: 'तैयार तारीख',
    days: 'दिन',
    generateBill: 'बिल बनाएं',
    postpaidNote: 'डिलीवरी पर भुगतान (पोस्टपेड)',
    billCreated: 'बिल बन गया!',
    whatsapp: 'WhatsApp',
    sendBillPhoto: 'बिल की फ़ोटो भेजें',
    savePhoto: 'फ़ोटो सेव',
    waText: 'WA संदेश',
    photoCopiedPaste: 'बिल फ़ोटो कॉपी हो गई! WhatsApp में पेस्ट (Ctrl+V) करें',
    photoSavedAttach: 'बिल फ़ोटो सेव हो गई! WhatsApp में जोड़कर भेजें',
    photoSaved: 'बिल फ़ोटो सेव हो गई!',
    email: 'Email',
    startNew: 'नया बिल',
    untagged: 'बाकी',
    tagged: 'टैग हो गए',
    noLabels: 'यहाँ कोई बिल नहीं',
    markTagged: 'टैग हो गया मार्क करें',
    markUntagged: 'बाकी में रखें',
    labelItems: 'लेबल लिस्ट',
    activeOrders: 'चालू ऑर्डर',
    history: 'पुराने बिल',
    noOrders: 'यहाँ कोई ऑर्डर नहीं',
    moveToHistory: 'भुगतान हुआ · हिस्ट्री में भेजें',
    moveToActive: 'चालू में वापस लाएं',
    notifyWa: 'WhatsApp भेजें',
    ready: 'तैयार',
    delivered: 'भुगतान हुआ',
    prev: 'पीछे',
    next: 'आगे',
    pageOf: '/',
    save: 'सेव',
    remove: 'हटाएं',
    qty: 'मात्रा',
    rate: 'रेट (₹)',
    addCustom: 'कस्टम आइटम जोड़ें',
    itemName: 'आइटम का नाम',
    add: 'जोड़ें',
    customAdded: 'कस्टम आइटम जोड़ा गया',
    pricingTab: 'रेट',
    shopTab: 'दुकान',
    shopNameLbl: 'दुकान का नाम',
    shopPhoneLbl: 'दुकान फ़ोन नंबर',
    nextBillNoLbl: 'अगला बिल नंबर',
    defaultDaysLbl: 'डिफ़ॉल्ट तैयार दिन',
    languageLbl: 'भाषा',
    saveSettings: 'सेव करें',
    resetPrices: 'डिफ़ॉल्ट रेट',
    settingsSaved: 'सेटिंग्स सेव हुईं!',
    pricesReset: 'डिफ़ॉल्ट रेट आ गए',
    emptyBill: 'बिल में अभी कुछ नहीं',
    walkIn: 'ग्राहक',
    billNo: 'बिल नं.',
    subtotal: 'उप-कुल',
    express: 'जल्दी वाला',
    discount: 'छूट (₹)',
    gst: 'GST',
    paid: 'भुगतान हुआ',
    unpaid: 'बाकी',
    partial: 'आंशिक भुगतान',
    markPaid: 'भुगतान हुआ मार्क करें',
    markUnpaid: 'बाकी मार्क करें',
    cash: 'नकद',
    upi: 'UPI',
    card: 'कार्ड',
    unpaidAmt: 'बकाया',
    overdue: 'देरी',
    inProgress: 'चालू',
    paymentLbl: 'भुगतान',
    billingTab: 'बिलिंग',
    dataTab: 'डेटा',
    shopAddrLbl: 'दुकान का पता',
    gstinLbl: 'GSTIN (वैकल्पिक)',
    footerLbl: 'बिल के नीचे शर्तें / संदेश',
    billPrefixLbl: 'बिल नंबर प्रीफ़िक्स (वैकल्पिक)',
    expressPctLbl: 'जल्दी का अतिरिक्त चार्ज (%)',
    gstOnLbl: 'बिल पर GST लगाएं',
    gstRateLbl: 'GST दर (%)',
    labelSvcsLbl: 'जिन सेवाओं में टैग लगता है',
    waTplLbl: 'WhatsApp "तैयार" संदेश',
    waTplHint: '{name} {token} {amt} {shop} इस्तेमाल करें',
    exportBackup: 'बैकअप निकालें',
    importBackup: 'बैकअप लाएं',
    copy: 'कॉपी',
    download: 'डाउनलोड',
    loadData: 'बैकअप लोड करें',
    pasteBackup: 'बैकअप यहाँ पेस्ट करें',
    copied: 'कॉपी हो गया!',
    dataNote: 'आपका डेटा सुरक्षित सर्वर पर सेव होता है। कभी भी बैकअप निकालें।',
    on: 'चालू',
    off: 'बंद',
    backupTitle: 'बैकअप',
    switchPin: 'स्टाफ़ बदलें',
    enterPin: '4-6 अंकों का PIN डालें',
    signOut: 'लॉग आउट',
    staffRoleRestricted: 'मालिक या मैनेजर की अनुमति आवश्यक है',
    online: 'ऑनलाइन',
    offline: 'ऑफ़लाइन',
    syncing: 'सिंक हो रहा है...',
    customersBtn: 'ग्राहक व बकाया',
    duesOnly: 'सिर्फ़ बकाया',
    balanceDue: 'बाक़ी राशि',
    advancePay: 'एडवांस (₹)',
    payAmtLbl: 'राशि (₹)',
    editBill: 'बिल बदलें',
    cancelBill: 'बिल रद्द करें',
    cancelReasonPh: 'बिल रद्द करने का कारण (अनिवार्य)',
    cancelled: 'रद्द',
    editReasonPh: 'बदलाव का कारण (वैकल्पिक)',
    auditLogBtn: 'ऑडिट लॉग',
    manageCatalogBtn: 'कपड़े, श्रेणी और सेवाएं प्रबंधित करें',
    addService: '+ सेवा',
    addCategory: '+ श्रेणी',
    addGarment: '+ कपड़ा',
    hideItem: 'छिपाएं',
    showItem: 'दिखाएं',
    notesLbl: 'नोट्स',
    ordersCountLbl: 'ऑर्डर',
    printBtn: 'प्रिंट',
    printNow: 'अभी प्रिंट करें',
    print58mm: '58mm',
    print80mm: '80mm',
    printA4: 'A4 बिल',
    printStickers: 'स्टिकर',
    syncPending: 'सिंक',
    reportsBtn: 'रिपोर्ट्स',
    dailyLbl: 'आज',
    weeklyLbl: 'सप्ताह',
    monthlyLbl: 'महीना',
    collectedLbl: 'संग्रह',
    exportCsv: 'CSV निर्यात',
    exportPdf: 'PDF निर्यात',
    byServiceLbl: 'सेवा के अनुसार',
    topCustomersLbl: 'शीर्ष ग्राहक',
    unclaimedDaysLbl: 'बिना लिए गए ऑर्डर रिमाइंडर (दिन)',
    sendReminder: 'रिमाइंडर भेजें',
    exportCsvBackup: 'CSV बैकअप',
    restoreSuccess: 'बैकअप रीस्टोर हुआ!',
    searchOrdersPh: 'बिल नं., नाम या फ़ोन खोजें...',
    phoneRequired: 'ग्राहक का 10 अंकों का मोबाइल नंबर डालें',
    todayLbl: 'आज',
    yesterdayLbl: 'कल',
    olderDatesLbl: 'पुरानी तारीखें',
    autoCollectLbl: 'कुल शेष राशि (स्वचालित)'
  }
};

export function localizedName(
  item: { nameEn: string; nameMr: string; nameHi: string },
  lang: Lang
): string {
  if (lang === 'mr') return item.nameMr || item.nameEn;
  if (lang === 'hi') return item.nameHi || item.nameEn;
  return item.nameEn;
}
