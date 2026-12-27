// The code stays in the fragment, out of the public preview URL.
const invite=location.hash.slice(1)
if(/^[A-Za-z0-9_-]{22}$/.test(invite))location.replace('/#invite/'+invite)
