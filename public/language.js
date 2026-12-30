// Translate fixed navigation labels only. Keep resident content and locality names intact.
const labels = {
  'Load more': 'കൂടുതൽ കാണുക',
  Explore: 'കണ്ടെത്തുക',
  Personal: 'വ്യക്തിഗതം',
  Preferences: 'ക്രമീകരണങ്ങൾ',
  'Show sample posts': 'മാതൃകാ പോസ്റ്റുകൾ കാണിക്കുക',
  'Autoplay muted videos': 'ശബ്ദമില്ലാതെ വീഡിയോ സ്വയം പ്ലേ ചെയ്യുക',
  'Save preferences': 'ക്രമീകരണങ്ങൾ സൂക്ഷിക്കുക',
  'Edit post': 'പോസ്റ്റ് തിരുത്തുക',
  'Change password': 'പാസ്‌വേഡ് മാറ്റുക',
  'Current password': 'നിലവിലെ പാസ്‌വേഡ്',
  'New password': 'പുതിയ പാസ്‌വേഡ്',
  'Sign out other sessions': 'മറ്റു സെഷനുകളിൽ നിന്ന് ലോഗൗട്ട് ചെയ്യുക',
  'Explore India': 'ഇന്ത്യയിലെ റിപ്പോർട്ടുകൾ',
  'State / UT': 'സംസ്ഥാനം / കേന്ദ്രഭരണ പ്രദേശം',
  District: 'ജില്ല',
  'Local body': 'തദ്ദേശ സ്ഥാപനം',
  'Before & after': 'മുമ്പും ശേഷവും',
  Following: 'പിന്തുടരുന്നവർ',
  Notifications: 'അറിയിപ്പുകൾ',
  'District (optional)': 'ജില്ല (നിർബന്ധമില്ല)',
  Menu: 'മെനു',
  'Log in to comment': 'അഭിപ്രായം എഴുതാൻ ലോഗിൻ ചെയ്യുക',
  Community: 'കൂട്ടായ്മ',
  'My ward': 'എന്റെ വാർഡ്',
  'Issue tracker': 'പരാതികൾ',
  Saved: 'സൂക്ഷിച്ചവ',
  'My posts': 'എന്റെ പോസ്റ്റുകൾ',
  Hidden: 'മറച്ചവ',
  'Report an issue': 'പരാതി നൽകുക',
  'About the pilot': 'പദ്ധതി വിവരങ്ങൾ',
  'About this pilot': 'പദ്ധതിയെക്കുറിച്ച്',
  'Log in': 'ലോഗിൻ',
  'Join community': 'അംഗമാകുക',
  'Create post': 'പോസ്റ്റ് എഴുതുക',
  'All posts': 'എല്ലാം',
  Videos: 'വീഡിയോകൾ',
  Cleanups: 'ശുചീകരണം',
  Issues: 'പരാതികൾ',
  Ideas: 'ആശയങ്ങൾ',
  Discussions: 'ചർച്ചകൾ',
  Cleanup: 'ശുചീകരണം',
  Issue: 'പരാതി',
  Idea: 'ആശയം',
  Discussion: 'ചർച്ച',
  Comments: 'അഭിപ്രായങ്ങൾ',
  Share: 'പങ്കിടുക',
  Save: 'സൂക്ഷിക്കുക',
  Send: 'അയയ്ക്കുക',
  Reported: 'റിപ്പോർട്ട് ചെയ്തു',
  'In progress': 'നടപടിയിൽ',
  Resolved: 'പരിഹരിച്ചു',
  'Update status': 'നില മാറ്റുക',
  'Issue history': 'പരാതിയുടെ ചരിത്രം',
  'Community pulse': 'ഒറ്റനോട്ടത്തിൽ',
  Posts: 'പോസ്റ്റുകൾ',
  'Open issues': 'തുറന്ന പരാതികൾ',
  'Explore topics': 'വിഷയങ്ങൾ',
  'Local preview · Includes sample posts':
    'പ്രാദേശിക പതിപ്പ് · മാതൃകാ പോസ്റ്റുകൾ ഉൾപ്പെടുന്നു',
  'KERALA COMMUNITY': 'കേരള കൂട്ടായ്മ',
  'Cleaner wards': 'വൃത്തിയുള്ള വാർഡുകൾ',
  'start with us.': 'നമ്മിൽ നിന്ന് തുടങ്ങാം.',
  'Spot waste in your area?': 'മാലിന്യം കണ്ടോ?',
  'Let your neighbours know.': 'അയൽക്കാരെ അറിയിക്കൂ.',
  'No posts here yet': 'ഇവിടെ പോസ്റ്റുകളില്ല',
  'Show all posts': 'എല്ലാം കാണുക',
  'Save changes': 'മാറ്റങ്ങൾ സൂക്ഷിക്കുക',
  'Log out': 'ലോഗൗട്ട്',
  Publish: 'പ്രസിദ്ധീകരിക്കുക',
  'Create account': 'അക്കൗണ്ട് തുടങ്ങുക',
  'Review queue': 'പരിശോധനയ്ക്ക്',
  'Post type': 'പോസ്റ്റ് തരം',
  'Issue category': 'പരാതിയുടെ ഇനം',
  Message: 'സന്ദേശം',
  'Ward or locality': 'വാർഡ് അല്ലെങ്കിൽ സ്ഥലം',
  Email: 'ഇമെയിൽ',
  'Display name': 'പേര്',
  'Photo or video · up to 30 MB': 'ഫോട്ടോ അല്ലെങ്കിൽ വീഡിയോ · 30 MB വരെ',
  'Illegal dumping': 'മാലിന്യം തള്ളൽ',
  'Overflowing bin': 'നിറഞ്ഞുകവിഞ്ഞ ബിൻ',
  'Missed collection': 'മാലിന്യം ശേഖരിച്ചില്ല',
  'Plastic litter': 'പ്ലാസ്റ്റിക് മാലിന്യം',
  'Waste burning': 'മാലിന്യം കത്തിക്കൽ',
  'Water pollution': 'ജല മലിനീകരണം',
  'Damaged bin': 'തകർന്ന ബിൻ',
  Other: 'മറ്റുള്ളവ',
  'Password · 8+ characters': 'പാസ്‌വേഡ് · കുറഞ്ഞത് 8 അക്ഷരങ്ങൾ',
  'Already registered? Log in': 'അംഗമാണോ? ലോഗിൻ ചെയ്യുക',
  'New here? Join the community': 'പുതിയ ആളാണോ? അംഗമാകുക',
  'Flag content for review': 'പരിശോധനയ്ക്ക് അയയ്ക്കുക',
  'Hide post': 'പോസ്റ്റ് മറയ്ക്കുക',
  'Unhide post': 'വീണ്ടും കാണിക്കുക',
  'Delete post': 'പോസ്റ്റ് നീക്കം ചെയ്യുക',
  Remove: 'നീക്കം ചെയ്യുക',
}
function localize() {
  const ml = localStorage.getItem('language') === 'ml'
  document.documentElement.lang = ml ? 'ml' : 'en'
  document.querySelector('#language').textContent = ml ? 'EN' : 'മലയാളം'
  document.querySelector('#search').placeholder = ml
    ? 'പോസ്റ്റുകൾ, ആളുകൾ, സ്ഥലങ്ങൾ തിരയുക'
    : 'Search posts, people or places'
  if (!ml) return
  const selectors =
    '.loadMore, .navGroup > b, nav button, .heading button, #title, #tabs button, #account button:not([data-do=profile]), aside h2, aside h3, aside p, aside small, aside button, .eyebrow, #stats .line, .badge, .actions button, .actions .word, .comments button, summary, [data-do=status], .empty h2, .empty button, dialog label, dialog button, dialog option'
  for (const el of document.querySelectorAll(selectors)) {
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue
      const key = node.data.trim()
      if (Object.hasOwn(labels, key)) {
        if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.value = key
        node.data = node.data.replace(key, labels[key])
      }
    }
  }
  for (const input of document.querySelectorAll('.comments input'))
    input.placeholder = 'അഭിപ്രായം എഴുതുക…'
}
document.querySelector('#language').onclick = () => {
  localStorage.setItem(
    'language',
    localStorage.getItem('language') === 'ml' ? 'en' : 'ml',
  )
  location.reload()
}
