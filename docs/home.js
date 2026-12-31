const selector = document.querySelector('#lang')
const lang = localStorage.getItem('language') || 'en'
const ix = ['hi', 'ta', 'ml'].indexOf(lang)
selector.value = ix < 0 ? 'en' : lang
document.documentElement.lang = selector.value
selector.onchange = () => {
  localStorage.setItem('language', selector.value)
  location.reload()
}
const trips = {
  Wet: ['गीला', 'ஈரம்'],
  'Fruit peels and leftover food': [
    'फलों के छिलके और बचा खाना',
    'பழத்தோல்கள் மற்றும் மீதமான உணவு',
  ],
  'Use home composting where available. For this example, a separate collection takes food scraps for composting.':
    [
      'जहाँ संभव हो घर पर खाद बनाएँ। इस उदाहरण में बचे खाने को अलग इकट्ठा किया जाता है।',
      'முடிந்தால் வீட்டிலேயே உரமாக்குங்கள். இங்கு உணவுக் கழிவு தனியாகச் சேகரிக்கப்படுகிறது.',
    ],
  'Compost yard': ['खाद केंद्र', 'உர மையம்'],
  'Microbes break the food scraps down into compost.': [
    'सूक्ष्मजीव जैविक कचरे को खाद में बदलते हैं।',
    'நுண்ணுயிர்கள் உணவுக் கழிவை உரமாக மாற்றுகின்றன.',
  ],
  Dry: ['सूखा', 'உலர்'],
  'Clean paper and empty plastic bottles': [
    'साफ़ कागज़ और खाली प्लास्टिक बोतलें',
    'சுத்தமான காகிதமும் காலி பிளாஸ்டிக் பாட்டில்களும்',
  ],
  'Hand clean, dry items to the collection team. They travel separately from food scraps.':
    [
      'साफ़ और सूखा कचरा अलग दें। इसे खाने के कचरे से अलग रखा जाता है।',
      'உலர் கழிவுகளைத் தனியே கொடுங்கள். உணவுக் கழிவுடன் கலக்க வேண்டாம்.',
    ],
  'Sorting centre': ['छँटाई केंद्र', 'பிரிப்பு மையம்'],
  'Workers separate paper, metal and plastic. Recyclable material goes to a recycler.':
    [
      'कर्मचारी कागज़, धातु और प्लास्टिक अलग करते हैं। पुनर्चक्रण योग्य सामान आगे भेजा जाता है।',
      'காகிதம், உலோகம், பிளாஸ்டிக் பிரிக்கப்பட்டு மறுசுழற்சிக்கு அனுப்பப்படுகின்றன.',
    ],
  Sanitary: ['स्वच्छता', 'சுகாதாரம்'],
  'Used diapers and sanitary pads': [
    'इस्तेमाल किए हुए डायपर और पैड',
    'பயன்படுத்திய டயப்பர்கள் மற்றும் நாப்கின்கள்',
  ],
  'Wrap securely and keep separate. Follow the collection instructions from your local body.':
    [
      'अच्छी तरह लपेटकर अलग रखें। स्थानीय निकाय के निर्देश मानें।',
      'நன்கு சுற்றித் தனியாக வைக்கவும். உள்ளாட்சி அறிவுறுத்தல்களைப் பின்பற்றவும்.',
    ],
  Treatment: ['उपचार केंद्र', 'சிகிச்சை'],
  'The designated service takes wrapped waste for appropriate treatment.': [
    'निर्धारित सेवा इसे उपचार के लिए ले जाती है।',
    'உரிய சேவை இதைச் சிகிச்சைக்கு எடுத்துச் செல்கிறது.',
  ],
  'Special care': ['विशेष', 'சிறப்பு'],
  'Old bulbs and paint cans': [
    'पुराने बल्ब और पेंट के डिब्बे',
    'பழைய விளக்குகள் மற்றும் பெயிண்ட் டின்கள்',
  ],
  'Keep separate for a designated drop-off point or an authorised agency. This is a separate route.':
    [
      'अधिकृत केंद्र या एजेंसी के लिए अलग रखें।',
      'அங்கீகரிக்கப்பட்ட மையத்தில் ஒப்படைக்கத் தனியே வைக்கவும்.',
    ],
  'Specialist facility': ['विशेष केंद्र', 'சிறப்பு மையம்'],
  'An authorised agency arranges the right treatment for each material.': [
    'अधिकृत एजेंसी उचित उपचार की व्यवस्था करती है।',
    'அங்கீகரிக்கப்பட்ட நிறுவனம் முறையாகக் கையாளும்.',
  ],
  'INDIA • ROUTE DEMO': ['भारत • उदाहरण यात्रा', 'இந்தியா • மாதிரி பயணம்'],
  'Where does <br>our waste <em>go?</em>': [
    'हमारा कचरा<br><em>कहाँ जाता है?</em>',
    'நம் கழிவு<br><em>எங்கே செல்கிறது?</em>',
  ],
  'Follow the truck': ['ट्रक की यात्रा', 'லாரி பயணம்'],
  'Sort waste': ['कचरा छाँटें', 'பிரிக்கவும்'],
  'At home': ['घर पर', 'வீட்டில்'],
  Collection: ['संग्रह', 'சேகரிப்பு'],
  'On the road': ['रास्ते में', 'வழியில்'],
  'Which bin?': ['कौन सा डिब्बा?', 'எந்தத் தொட்டி?'],
  'Pick a bin to explore its route.': [
    'यात्रा जानने के लिए एक डिब्बा चुनें।',
    'பயணத்தை அறிய ஒரு தொட்டியைத் தேர்ந்தெடுக்கவும்.',
  ],
  'See the journey': ['यात्रा देखें', 'பயணம் காண்க'],
  'Illustrative colours. Check local collection rules.': [
    'रंग उदाहरण हैं। स्थानीय नियम देखें।',
    'நிறங்கள் மாதிரி மட்டுமே. உள்ளூர் விதிகளைச் சரிபார்க்கவும்.',
  ],
  'The vehicle carries this stream to the designated destination without mixing it with other waste.':
    [
      'वाहन यह कचरा बिना मिलाए निर्धारित केंद्र ले जाता है।',
      'வாகனம் பிற கழிவுகளுடன் கலக்காமல் மையத்துக்கு எடுத்துச் செல்கிறது.',
    ],
  'Example route · No live GPS': [
    'उदाहरण • लाइव GPS नहीं',
    'மாதிரி • நேரடி GPS இல்லை',
  ],
  'Missed pickup?': ['कचरा नहीं उठा?', 'சேகரிக்கவில்லையா?'],
}
window.journeyText = (en) => trips[en]?.[ix] || en
const nav = {
  'Ward trial': ['वार्ड परीक्षण', 'வார்டு சோதனை', 'വാർഡ് പരീക്ഷണം'],
  'Field guide': ['मार्गदर्शिका', 'வழிகாட்டி', 'മാർഗരേഖ'],
  'My pickups': ['मेरे संग्रह', 'எனது சேகரிப்புகள்', 'എന്റെ ശേഖരണങ്ങൾ'],
  'Unable to collect': ['संग्रह नहीं हुआ', 'சேகரிக்க முடியவில்லை', 'ശേഖരിക്കാനായില്ല'],
  'Explore India ↗': ['भारत का नक्शा ↗', 'இந்தியா வரைபடம் ↗', 'ഇന്ത്യ ഭൂപടം ↗'],
  'Dashboard preview': ['डैशबोर्ड नमूना', 'முன்னோட்டம்', 'മാതൃക'],
  'My ward ↓': ['मेरा वार्ड ↓', 'என் வார்டு ↓', 'എന്റെ വാർഡ് ↓'],
  'Install app': ['ऐप इंस्टॉल करें', 'நிறுவவும்', 'ഇൻസ്റ്റാൾ ചെയ്യുക'],
  Feed: ['समुदाय', 'சமூகம்', 'സമൂഹം'],
  Issues: ['समस्याएँ', 'சிக்கல்கள்', 'പ്രശ്നങ്ങൾ'],
  'Live map': ['लाइव नक्शा', 'நேரடி வரைபடம்', 'തത്സമയ ഭൂപടം'],
  Rankings: ['रैंकिंग', 'தரவரிசை', 'റാങ്കിങ്'],
  'My posts': ['मेरी पोस्ट', 'என் பதிவுகள்', 'എന്റെ പോസ്റ്റുകൾ'],
  Saved: ['सहेजे गए', 'சேமித்தவை', 'സൂക്ഷിച്ചവ'],
  Following: ['फ़ॉलो किए', 'பின்தொடர்வு', 'പിന്തുടരുന്നവർ'],
  'New post': ['नई पोस्ट', 'புதிய பதிவு', 'പുതിയ പോസ്റ്റ്'],
  'My ward': ['मेरा वार्ड', 'என் வார்டு', 'എന്റെ വാർഡ്'],
  Refresh: ['ताज़ा करें', 'புதுப்பி', 'പുതുക്കുക'],
  'Sign out': ['साइन आउट', 'வெளியேறு', 'പുറത്തുകടക്കുക'],
  Report: ['रिपोर्ट करें', 'புகாரளி', 'പരാതി'],
  Comment: ['टिप्पणी', 'கருத்து', 'അഭിപ്രായം'],
  Like: ['पसंद', 'விருப்பம்', 'ഇഷ്ടം'],
  Save: ['सहेजें', 'சேமி', 'സൂക്ഷിക്കുക'],
  'Sign in with passkey': [
    'पासकी से साइन इन करें',
    'பாஸ்கீ மூலம் நுழையவும்',
    'പാസ്കീ ഉപയോഗിക്കുക',
  ],
  'Create account': ['खाता बनाएँ', 'கணக்கு உருவாக்கு', 'അക്കൗണ്ട് തുടങ്ങുക'],
  'Account recovery': ['खाता पुनर्प्राप्ति', 'கணக்கு மீட்பு', 'അക്കൗണ്ട് വീണ്ടെടുക്കൽ'],
  'Your ward account': ['आपका वार्ड खाता', 'வார்டு கணக்கு', 'വാർഡ് അക്കൗണ്ട്'],
  'Explore your ward': ['वार्ड देखें', 'வார்டை ஆராய்க', 'വാർഡ് കാണുക'],
  'Preview the dashboard': ['डैशबोर्ड देखें', 'முன்னோட்டம்', 'മാതൃക കാണുക'],
  'Recover account': ['खाता वापस पाएँ', 'கணக்கை மீட்க', 'അക്കൗണ്ട് വീണ്ടെടുക്കുക'],
  Alerts: ['सूचनाएँ', 'அறிவிப்புகள்', 'അറിയിപ്പുകൾ'],
}
function translate() {
  for (const el of document.querySelectorAll(
    '.modeBar a,.modeBar button,#workspace button,#workspace h2,#workspace h3,#out',
  )) {
    const key = el.textContent.trim()
    const t = nav[key]?.[ix]
    if (t && key !== t) el.textContent = t
    else if (key.startsWith('Alerts '))
      el.textContent = key.replace('Alerts', nav.Alerts[ix])
  }
}
if (ix >= 0) {
  translate()
  new MutationObserver(translate).observe(
    document.querySelector('#workspace'),
    { childList: true, subtree: true },
  )
}
let promptEvent
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('sw.js').catch(() => {})
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  promptEvent = e
})
document.querySelector('#install').onclick = async () => {
  if (promptEvent) {
    await promptEvent.prompt()
    promptEvent = null
    return
  }
  const old = document.querySelector('#installNote')
  if (old) return old.remove()
  const note = document.createElement('div')
  note.id = 'installNote'
  note.textContent = matchMedia('(display-mode: standalone)').matches
    ? 'Already running as an app.'
    : 'Android or desktop: open the browser menu and choose Install app or Add to Home screen. On iPhone, use Safari → Share → Add to Home Screen.'
  document.querySelector('.modeBar').after(note)
}
document.querySelector('#journey').addEventListener('click', (e) => {
  if (!e.target.closest('[data-missed]')) return
  const btn = document.querySelector('[data-action=publish]')
  if (!btn) {
    ;(
      document.querySelector('#joinWard') ||
      document.querySelector('#workspace')
    ).scrollIntoView()
    return
  }
  btn.click()
  const input = document.querySelector('#editor [name=message]')
  if (input) input.value = 'Missed waste pickup near '
})
await import('./journey.js')
window.lucide?.createIcons()

const workspace = document.querySelector('#workspace')
for (const link of document.querySelectorAll('a[href="#workspace"]')) {
  link.addEventListener('click', () =>
    workspace.querySelector('[data-tab="Feed"]')?.click(),
  )
}
function addSections() {
  const row = workspace.querySelector('.navRow')
  if (!row || row.parentElement.classList.contains('sections')) return
  const sections = document.createElement('div')
  sections.className = 'sections'
  row.replaceWith(sections)
  const expand = document.createElement('button')
  expand.type = 'button'
  expand.className = 'expandNav'
  expand.title = 'Show all ward sections'
  expand.setAttribute('aria-label', expand.title)
  expand.setAttribute('aria-expanded', 'false')
  expand.innerHTML = '<i data-lucide="chevron-down"></i>'
  expand.onclick = () => {
    const open = sections.classList.toggle('allSections')
    expand.setAttribute('aria-expanded', String(open))
    expand.title = open ? 'Collapse ward sections' : 'Show all ward sections'
    expand.setAttribute('aria-label', expand.title)
  }
  sections.append(row, expand)
  window.lucide?.createIcons({ root: expand })
}
new MutationObserver(addSections).observe(workspace, { childList: true })
addSections()
