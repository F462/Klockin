export type ColorEntry = {
	/** The stable lookup key of the entry (its palette name). */
	id: string;
	/** The name of the palette entry, as configured on the server. */
	name: string;
	/**
	 * The color value (e.g. `#ff0000` or a CSS color name). Falls back to
	 * the entry name for server entries, whose color is defined on the
	 * server side.
	 */
	color: string;
};

export type ColorsState = {
	colors: {[id: string]: ColorEntry};
};
