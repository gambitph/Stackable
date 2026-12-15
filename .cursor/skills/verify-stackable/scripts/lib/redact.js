/**
 * Strip license-like secrets before anything is printed or written.
 * The replacement is a fixed token. The matched value is never returned.
 */

const SECRET_PATTERNS = [
	/sk_[A-Za-z0-9_-]+/g,
	/(secret[_-]?key|license[_-]?key|api[_-]?key)(["'\s:=]+)[^\s"',}]+/gi,
]

const redact = value => {
	let text = String( value )
	for ( const pattern of SECRET_PATTERNS ) {
		text = text.replace( pattern, ( match, name, separator ) => {
			if ( name && separator ) {
				return `${ name }${ separator }[redacted]`
			}
			return '[redacted]'
		} )
	}
	return text
}

module.exports = { redact }
