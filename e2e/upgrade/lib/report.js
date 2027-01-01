/**
 * Settings comparison and error collection for REPORT.md.
 * Comparison uses the full option value; truncation is display-only.
 */

const DISPLAY_CHARS = 60

// First index where two serialized values differ, plus a short snippet around it.
function describeValueDiff( a, b ) {
	const sa = JSON.stringify( a )
	const sb = JSON.stringify( b )
	if ( sa === sb ) {
		return ''
	}
	let i = 0
	const n = Math.min( sa.length, sb.length )
	while ( i < n && sa[ i ] === sb[ i ] ) {
		i++
	}
	const snippet = ( s, at ) => {
		const start = Math.max( 0, at - 12 )
		const end = Math.min( s.length, at + 20 )
		const body = s.slice( start, end ).replace( /\|/g, '\\|' )
		return ( start ? '…' : '' ) + body + ( end < s.length ? '…' : '' )
	}
	if ( i === n && sa.length !== sb.length ) {
		return ' (length ' + sa.length + ' vs ' + sb.length + ', first extra at char ' + i + ')'
	}
	return ' (differ at char ' + i + ': ' + snippet( sa, i ) + ' vs ' + snippet( sb, i ) + ')'
}

function fmtOption( o ) {
	if ( ! o ) {
		return '(missing)'
	}
	const raw = JSON.stringify( o.option_value )
	const shown = raw.length > DISPLAY_CHARS ? raw.slice( 0, DISPLAY_CHARS ) + '…' : raw
	return shown + ' (autoload ' + o.autoload + ')'
}

function optionEqual( x, y ) {
	if ( ! x && ! y ) {
		return true
	}
	if ( ! x || ! y ) {
		return false
	}
	return JSON.stringify( x.option_value ) === JSON.stringify( y.option_value ) && x.autoload === y.autoload
}

// Markdown table rows. Equality uses the full value; cells may be truncated.
function settingsDiff( a, b ) {
	const A = Object.fromEntries( a.map( o => [ o.option_name, o ] ) )
	const B = Object.fromEntries( b.map( o => [ o.option_name, o ] ) )
	const out = []
	new Set( [ ...Object.keys( A ), ...Object.keys( B ) ] ).forEach( k => {
		const x = A[ k ]
		const y = B[ k ]
		if ( optionEqual( x, y ) ) {
			return
		}
		const longDiff = x && y &&
			JSON.stringify( x.option_value ) !== JSON.stringify( y.option_value ) &&
			( JSON.stringify( x.option_value ).length > DISPLAY_CHARS || JSON.stringify( y.option_value ).length > DISPLAY_CHARS )
		const where = longDiff ? describeValueDiff( x.option_value, y.option_value ) : ''
		out.push( '| ' + k + ' | ' + fmtOption( x ) + where + ' | ' + fmtOption( y ) + ' |' )
	} )
	return out
}

function pushIssue( out, path, text ) {
	out.push( path ? path + ': ' + text : text )
}

// Walk seed-report.json / capture-report.json and list failures, missing shots, and console errors.
function collectIssues( data, prefix = '', out = [] ) {
	if ( data == null || typeof data !== 'object' ) {
		return out
	}
	if ( Array.isArray( data ) ) {
		const isErrorList = /errors$/i.test( prefix ) || /notFound$/.test( prefix )
		if ( isErrorList ) {
			data.forEach( item => {
				if ( item ) {
					pushIssue( out, prefix, String( item ) )
				}
			} )
		}
		return out
	}
	for ( const [ k, v ] of Object.entries( data ) ) {
		if ( k === 'partSeconds' ) {
			continue
		}
		const path = prefix ? prefix + '.' + k : k
		if ( k === 'error' || k.endsWith( 'Error' ) || k.endsWith( ':error' ) ) {
			if ( typeof v === 'string' && v ) {
				pushIssue( out, path, v )
			} else if ( v && typeof v === 'object' ) {
				collectIssues( v, path, out )
			}
			continue
		}
		if ( ( /errors$/i.test( k ) || k === 'notFound' ) && Array.isArray( v ) ) {
			v.forEach( item => {
				if ( item ) {
					pushIssue( out, path, String( item ) )
				}
			} )
			continue
		}
		if ( k === 'health' && v && typeof v === 'object' ) {
			if ( v.invalid && v.invalid.length ) {
				pushIssue( out, path, 'invalid ' + v.invalid.join( ', ' ) )
			}
			if ( v.missing && v.missing.length ) {
				pushIssue( out, path, 'missing ' + v.missing.join( ', ' ) )
			}
			continue
		}
		if ( v && typeof v === 'object' ) {
			collectIssues( v, path, out )
		}
	}
	return out
}

module.exports = {
	DISPLAY_CHARS, describeValueDiff, settingsDiff, collectIssues, optionEqual, fmtOption,
}
